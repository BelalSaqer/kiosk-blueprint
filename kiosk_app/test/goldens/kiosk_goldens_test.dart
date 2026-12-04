// The kiosk at 1080×1920, screen by screen, compared pixel for pixel with the
// images beside this file. They pin how the portrait kiosk looks, so a change
// meant for other window sizes can show it left the kiosk as it was.
//
//   flutter test --tags golden                   compare
//   flutter test --tags golden --update-goldens  redraw after a deliberate change
//
// Anything that reads the wall clock is held still: the design's "shown since"
// time is fixed, the log is hidden, the receipt (it prints the time) is closed,
// and the carousels wait 30 seconds, longer than any test runs.
@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';

import '../support/flow_harness.dart';
import 'golden_fonts.dart';

/// The kiosk showing [preset] with nothing on it that moves or tells the time.
Future<KioskFlow> stillKiosk(WidgetTester tester, String preset) async {
  final flow = await showKiosk(tester, preset, {
    'userScreens.welcome.slideSeconds': 30,
    'userScreens.menu.bandSeconds': 30,
    'kioskBehavior.idleSeconds': 600,
    'supervisorScreens.sections.log': false,
  });
  final d = flow.design;
  flow.applyDesign(
    KioskDesign(
      name: d.name,
      description: d.description,
      basePreset: d.basePreset,
      config: d.config,
      origin: d.origin,
      serverId: d.serverId,
      media: d.media,
      loadedAt: DateTime(2026, 1, 1, 9),
    ),
  );
  await settle(tester);
  return flow;
}

/// Lets a change draw (and any short animation finish) without moving the carousels on.
Future<void> settle(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 500));
}

Future<void> expectScreen(String name) => expectLater(find.byType(KioskShell), matchesGoldenFile('$name.png'));

void main() {
  setUpAll(loadGoldenFonts);

  group('restaurant', () {
    testWidgets('welcome, English', (tester) async {
      await stillKiosk(tester, Preset.restaurant);
      await expectScreen('restaurant_welcome_en');
    });

    testWidgets('welcome, Arabic', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant);
      flow.setLanguage(false);
      await settle(tester);
      await expectScreen('restaurant_welcome_ar');
    });

    testWidgets('menu, English', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant);
      flow.start(OrderType.dineIn);
      await settle(tester);
      await expectScreen('restaurant_menu_en');
    });

    testWidgets('menu, Arabic', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant);
      flow.setLanguage(false);
      flow.start(OrderType.dineIn);
      await settle(tester);
      await expectScreen('restaurant_menu_ar');
    });

    testWidgets('add-ons, cart, payment and confirmation', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant);
      flow.start(OrderType.dineIn);
      await settle(tester);
      flow.addProduct(productById('classic'));
      await settle(tester);
      await expectScreen('restaurant_addons_en');

      flow.skipAddOns();
      flow.openCart();
      await settle(tester);
      await expectScreen('restaurant_cart_en');

      flow.checkout();
      await settle(tester);
      await expectScreen('restaurant_payment_en');

      flow.payAtCashier();
      await settle(tester);
      flow.closeReceipt();
      await settle(tester);
      await expectScreen('restaurant_confirmation_en');
    });

    testWidgets('staff: kiosk status', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant);
      flow.openStaff(KScreen.status);
      await settle(tester);
      await expectScreen('staff_status_en');
    });
  });

  group('café', () {
    testWidgets('menu, English', (tester) async {
      final flow = await stillKiosk(tester, Preset.cafe);
      flow.setLanguage(true);
      flow.start(OrderType.dineIn);
      await settle(tester);
      await expectScreen('cafe_menu_en');
    });

    testWidgets('drink size step, English', (tester) async {
      final flow = await stillKiosk(tester, Preset.cafe);
      flow.setLanguage(true);
      flow.start(OrderType.dineIn);
      await settle(tester);
      flow.openDrink(cafeDrinks.first);
      await settle(tester);
      await expectScreen('cafe_size_en');
    });
  });
}
