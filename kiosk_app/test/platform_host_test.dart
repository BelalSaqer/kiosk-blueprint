// The platform host: on a device (the VM here) it keeps files and reaches the
// design server; a host without the server (the web demo's) makes the staff's
// "Load a design" page say so and offer the built-in designs, and a host that
// can't close the app leaves "Close the app" out of the staff menu.

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/design_source.dart';
import 'package:kiosk_app/design/file_store.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/platform/host.dart';
import 'package:kiosk_app/platform/host_io.dart';

import 'support/flow_harness.dart';

/// A browser-like host: no design server, no app to close.
class _NoServerHost implements KioskHost {
  _NoServerHost({this.askedLanguage});
  @override
  final String? askedLanguage;
  final _io = IoHost();
  @override
  bool get isAndroid => false;
  @override
  bool get canCloseApp => false;
  @override
  void closeApp() {}
  @override
  bool get serverDesigns => false;
  @override
  LocalStore createStore() => MemoryStore();
  @override
  Future<HostVideo> video(DesignMedia m) => _io.video(m);
}

void useHost(KioskHost h) {
  final saved = host;
  addTearDown(() => host = saved);
  host = h;
}

void main() {
  test('a device keeps its files in the app folder and can reach the design server', () {
    expect(host, isA<IoHost>());
    expect(host.serverDesigns, isTrue);
    expect(host.isAndroid, isFalse);
    expect(host.createStore(), isA<FileStore>());
    expect(host.askedLanguage, isNull);
  });

  test('?lang= in the address: ar or en, beside other parameters; anything else is ignored', () {
    String? asked(String url) => languageAsked(Uri.parse(url));
    expect(asked('https://kiosk.test/?lang=ar'), 'ar');
    expect(asked('https://kiosk.test/?from=portfolio&lang=en#/'), 'en');
    for (final url in ['/', '/?lang=', '/?lang=fr', '/?lang=english', '/?slang=en', '/?x=%E9', '/#/?lang=en']) {
      expect(asked('https://kiosk.test$url'), isNull, reason: url);
    }
  });

  testWidgets('?lang= starts the kiosk in that language, over the device and the design, for each customer', (tester) async {
    deviceLanguage(tester, const Locale('en'));
    useHost(_NoServerHost(askedLanguage: 'ar'));
    for (final setting in ['device', 'en']) {
      final flow = await startFlow(edits: {'localization.defaultLanguage': setting});
      expect(flow.isEnglish, isFalse, reason: setting);
      flow.setLanguage(true);
      expect(flow.isEnglish, isTrue, reason: 'the customer can still switch');
      await seconds(tester, 45);
      expect(flow.isEnglish, isFalse, reason: 'back to the language asked for');
    }
  });

  testWidgets('?lang= does not bring a language the design does not offer', (tester) async {
    useHost(_NoServerHost(askedLanguage: 'en'));
    final flow = await startFlow(
      edits: {
        'localization.languages': ['ar'],
      },
    );
    expect(flow.isEnglish, isFalse);
  });

  testWidgets('no design server: "Load a design" says so and leads to the built-in designs', (tester) async {
    useHost(_NoServerHost());
    final flow = await showKiosk(tester, Preset.restaurant);
    flow.setLanguage(true);
    flow.openStaff(KScreen.loadDesign);
    await tester.pump();
    expect(find.textContaining("isn't available in the web demo"), findsOneWidget);
    expect(find.byKey(const ValueKey('server-url')), findsNothing);

    await tester.tap(find.byKey(const ValueKey('load-builtins')));
    await tester.pump();
    expect(flow.screen, KScreen.builtIns);
  });

  testWidgets('no app to close and no design server: the staff menu leaves "Close the app" and "Load a design" out', (tester) async {
    useHost(_NoServerHost());
    final flow = await showKiosk(tester, Preset.restaurant);
    flow.openStaff(KScreen.staffMenu);
    await tester.pump();
    expect(find.byKey(const ValueKey('menu-close')), findsNothing);
    expect(find.byKey(const ValueKey('menu-load')), findsNothing);
    expect(find.text('Load a design from the server'), findsNothing);
    expect(find.byKey(const ValueKey('menu-builtin')), findsOneWidget);
  });

  testWidgets('a device (with the design server) keeps "Load a design" in the staff menu', (tester) async {
    final flow = await showKiosk(tester, Preset.restaurant);
    flow.setLanguage(true);
    flow.openStaff(KScreen.staffMenu);
    await tester.pump();
    expect(host.serverDesigns, isTrue);
    expect(find.byKey(const ValueKey('menu-load')), findsOneWidget);
  });

  testWidgets('the web demo says its PIN while it is the default; a device never does', (tester) async {
    var flow = await showKiosk(tester, Preset.restaurant);
    flow.setLanguage(true);
    flow.openStaffPin();
    await tester.pump();
    expect(find.byKey(const ValueKey('pin-demo-hint')), findsNothing, reason: 'a device');

    useHost(_NoServerHost());
    flow = await showKiosk(tester, Preset.restaurant);
    flow.setLanguage(true);
    flow.openStaffPin();
    await tester.pump();
    expect(find.text('Demo PIN: 1234'), findsOneWidget);
    flow.setLanguage(false);
    await tester.pump();
    expect(find.text('للعرض التجريبي: ١٢٣٤'), findsOneWidget);

    flow.settings.pin = '5678';
    flow.closeStaff();
    flow.openStaffPin();
    await tester.pump();
    expect(find.byKey(const ValueKey('pin-demo-hint')), findsNothing, reason: 'a changed PIN is never shown');
  });

  testWidgets('the web demo staff menu switches between the café and the restaurant; a device has no such button', (tester) async {
    var flow = await showKiosk(tester, Preset.restaurant);
    flow.openStaff(KScreen.staffMenu);
    await tester.pump();
    expect(find.byKey(const ValueKey('menu-switch-design')), findsNothing, reason: 'a device');

    useHost(_NoServerHost());
    flow = await showKiosk(tester, Preset.restaurant);
    flow.setLanguage(true);
    flow.openStaff(KScreen.staffMenu);
    await tester.pump();
    expect(find.text('Switch to café'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('menu-switch-design')));
    await tester.pump();
    await tester.pump();
    expect(flow.design.isCafe, isTrue);
    expect(flow.screen, KScreen.welcome);
    flow.openStaff(KScreen.staffMenu);
    flow.setLanguage(true);
    await tester.pump();
    expect(find.text('Switch to restaurant'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('menu-switch-design')));
    await tester.pump();
    await tester.pump();
    expect(flow.design.isCafe, isFalse);
  });
}
