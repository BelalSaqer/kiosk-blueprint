// The staff screens' own steps, through their buttons: changing the PIN; what the status says.

import 'dart:convert';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/design_source.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';

import 'support/flow_harness.dart';

/// A device store whose settings file cannot be written (a full or read-only disk).
class _NoSettingsStore extends MemoryStore {
  bool failing = false;
  @override
  Future<void> write(String name, String content) async {
    if (failing && name == KioskSettings.fileName) throw const FileSystemException('disk full');
    return super.write(name, content);
  }
}

/// A design file as the designer server sends it.
Map<String, Object?> _designFile(String name) => {
  'format': 'kiosk-design',
  'version': 1,
  'name': name,
  'basePreset': 'demo',
  'config': {
    'schemaVersion': 1,
    'branding': {
      'colors': {'primary': '#1E88E5'},
    },
  },
  'media': <String, Object?>{},
};

/// A pretend designer server: [designs] is its list; a file it has no answer for gives [fileStatus].
MockClient _server(List<Map<String, Object?>> designs, {int listStatus = 200, int fileStatus = 200}) => MockClient((req) async {
  if (req.url.path == '/api/designs') {
    return listStatus == 200 ? http.Response(jsonEncode(designs), 200) : http.Response('', listStatus);
  }
  for (final d in designs) {
    if (req.url.path == '/api/designs/${d['id']}/file') {
      return fileStatus == 200 ? http.Response(jsonEncode(_designFile(d['name']! as String)), 200) : http.Response('', fileStatus);
    }
  }
  return http.Response('', 404);
});

/// Opens "Load a design" in English, with [client] as the server, and asks [address] for its list.
Future<KioskFlow> _listDesigns(WidgetTester tester, http.Client client, {String address = 'designer.test:5080'}) async {
  final flow = await showKiosk(tester, Preset.restaurant);
  flow.library.newClient = () => client;
  flow.setLanguage(true);
  flow.openStaff(KScreen.loadDesign);
  await tester.pump();
  await tester.enterText(find.byKey(const ValueKey('server-url')), address);
  await tester.tap(find.text('Show designs'));
  for (var i = 0; i < 5; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
  return flow;
}

/// Types [digits] on the PIN pad, then ✓.
Future<void> typePin(WidgetTester tester, String digits) async {
  for (final d in digits.split('')) {
    await tester.tap(find.byKey(ValueKey('pin-$d')));
    await tester.pump();
  }
  await tester.tap(find.byKey(const ValueKey('pin-✓')));
  await tester.pump();
}

void main() {
  group('Load a design', () {
    const rows = [
      {
        'id': 'abc',
        'name': 'Blue burger',
        'description': 'For the mall',
        'basePreset': 'demo',
        'colors': ['#1E88E5'],
      },
      {'id': 'def', 'name': 'Night menu', 'basePreset': 'demo'},
    ];

    testWidgets('lists the server\'s designs; a tap downloads one, shows it and keeps the address', (tester) async {
      final flow = await _listDesigns(tester, _server(rows));
      expect(find.text('Blue burger'), findsOneWidget);
      expect(find.text('For the mall'), findsOneWidget);
      expect(find.text('Night menu'), findsOneWidget);
      expect(flow.settings.serverUrl, 'http://designer.test:5080');

      await tester.tap(find.text('Night menu'));
      for (var i = 0; i < 5; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      expect(flow.design.name, 'Night menu');
      expect(flow.design.serverId, 'def');
      expect(flow.screen, KScreen.welcome);
      expect(flow.settings.design, 'cache');
      expect(logText(flow), contains('Design "Night menu" shown (server)'));
    });

    testWidgets('a server with no designs says so', (tester) async {
      await _listDesigns(tester, _server(const []));
      expect(find.text('The server has no designs'), findsOneWidget);
    });

    testWidgets('a server error is shown, and no list', (tester) async {
      final flow = await _listDesigns(tester, _server(rows, listStatus: 500));
      expect(find.text('⚠ The server answered 500.'), findsOneWidget);
      expect(find.text('Blue burger'), findsNothing);
      expect(flow.screen, KScreen.loadDesign);
    });

    testWidgets('an address that is not one is refused before anything is asked', (tester) async {
      var asked = 0;
      await _listDesigns(
        tester,
        MockClient((_) async {
          asked++;
          return http.Response('[]', 200);
        }),
        address: 'http://',
      );
      expect(find.text('⚠ The server address is not valid.'), findsOneWidget);
      expect(asked, 0);
    });

    testWidgets('a download that fails leaves the design shown as it was, and says why', (tester) async {
      final flow = await _listDesigns(tester, _server(rows, fileStatus: 503));
      final before = flow.design;
      await tester.tap(find.text('Blue burger'));
      for (var i = 0; i < 5; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      expect(find.text('⚠ The server answered 503.'), findsOneWidget);
      expect(flow.design, same(before));
      expect(flow.screen, KScreen.loadDesign);
      expect(find.text('Blue burger'), findsOneWidget, reason: 'the list stays, to try again');
    });
  });

  group('the kiosk status', () {
    testWidgets('shows the sections the design shows, and says how customers pay', (tester) async {
      var flow = await showKiosk(tester, Preset.restaurant);
      flow.openStaff(KScreen.status);
      await tester.pump();
      expect(find.text('Card reader'), findsOneWidget);
      expect(find.text('Card terminal A · demo payment'), findsOneWidget);

      flow = await showKiosk(tester, Preset.restaurant, {'hardware.payment.enabled': false, 'supervisorScreens.sections.camera': false});
      flow.openStaff(KScreen.status);
      await tester.pump();
      expect(find.text('Off · customers pay at the cashier'), findsOneWidget);
      expect(find.text('Camera'), findsNothing);
      expect(find.text('Scanner'), findsOneWidget);
    });
  });

  group('change PIN', () {
    testWidgets('the new PIN typed twice is kept, and only then "changed" shows', (tester) async {
      final store = _NoSettingsStore();
      final flow = await showKiosk(tester, Preset.restaurant, const {}, store);
      flow.openStaff(KScreen.changePin);
      await tester.pump();
      await typePin(tester, '12');
      expect(find.text('Use 4 to 8 digits'), findsOneWidget);
      await typePin(tester, '4321');
      expect(find.text('Type the new PIN again'), findsOneWidget);
      await typePin(tester, '4320');
      expect(find.text('The two PINs differ: start again'), findsOneWidget);
      await typePin(tester, '4321');
      await typePin(tester, '4321');
      expect(find.text('✓ The PIN is changed'), findsOneWidget);
      expect(flow.settings.pin, '4321');
      expect(store.files[KioskSettings.fileName], contains('"pin":"4321"'));
      expect(find.text('Done'), findsOneWidget);
    });

    testWidgets('a PIN that cannot be saved is not changed, and the screen says so', (tester) async {
      final store = _NoSettingsStore();
      final flow = await showKiosk(tester, Preset.restaurant, const {}, store);
      final old = flow.settings.pin;
      store.failing = true;
      flow.openStaff(KScreen.changePin);
      await tester.pump();
      await typePin(tester, '4321');
      await typePin(tester, '4321');
      expect(find.text('✓ The PIN is changed'), findsNothing);
      expect(find.text('The PIN could not be saved: the old PIN still works'), findsOneWidget);
      expect(flow.settings.pin, old);
      expect(logText(flow).first, startsWith('Staff PIN not changed: the settings could not be saved'));
      expect(find.text('New PIN'), findsOneWidget); // ready to try again
    });
  });
}
