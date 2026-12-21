// The staff screens' own steps, through their buttons: changing the PIN; what the status says.

import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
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
