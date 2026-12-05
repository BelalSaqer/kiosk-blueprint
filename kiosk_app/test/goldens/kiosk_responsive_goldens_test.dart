// The kiosk's screens on windows other than the 1080×1920 kiosk: a phone
// (390×844, the compact layout) and landscape screens (the wide layout), compared
// pixel for pixel with the images beside this file. Run and redraw them as
// kiosk_goldens_test.dart says.
@Tags(['golden'])
library;

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';

import '../support/flow_harness.dart';
import 'golden_fonts.dart';
import 'golden_support.dart';

const phone = Size(390, 844);
const landscape = Size(1440, 900);

/// A burger (add-ons skipped) and fries in the cart.
Future<void> twoItems(WidgetTester tester, KioskFlow flow) async {
  flow.addProduct(productById('classic'));
  flow.skipAddOns();
  flow.addProduct(productById('fries'));
  await settle(tester);
}

/// The restaurant's payment page with a card reader, two items in the cart.
Future<KioskFlow> restaurantPayment(WidgetTester tester, Size window) async {
  final flow = await stillKiosk(tester, Preset.restaurant, window: window);
  setSetting(flow, 'hardware.payment.enabled', true);
  flow.applyDesign(flow.design);
  flow.start(OrderType.dineIn);
  await twoItems(tester, flow);
  flow.openCart();
  flow.checkout();
  await settle(tester);
  return flow;
}

/// The restaurant's confirmation after an approved card, the receipt closed.
Future<void> restaurantConfirmation(WidgetTester tester, Size window) async {
  final flow = await restaurantPayment(tester, window);
  flow.payNow();
  flow.presentCard();
  await tester.pump(const Duration(seconds: 2));
  await settle(tester);
  expect(flow.screen, KScreen.confirmation);
  flow.closeReceipt();
  await settle(tester);
}

/// The café's first drink at its size step, in English, the second size picked.
Future<void> cafeSizeStep(WidgetTester tester, Size window) async {
  final flow = await stillKiosk(tester, Preset.cafe, window: window);
  flow.setLanguage(true);
  flow.start(OrderType.dineIn);
  flow.openDrink(cafeDrinks.first);
  flow.pickChoice(1);
  await settle(tester);
  expect(flow.customise!.current, 'size');
}

void main() {
  setUpAll(loadGoldenFonts);

  group('phone, 390×844', () {
    testWidgets('restaurant menu, English', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: phone);
      flow.start(OrderType.dineIn);
      await settle(tester);
      await expectScreen('phone_restaurant_menu_en');
    });

    testWidgets('restaurant menu, Arabic', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: phone);
      flow.setLanguage(false);
      flow.start(OrderType.dineIn);
      await settle(tester);
      await expectScreen('phone_restaurant_menu_ar');
    });

    testWidgets('café menu, English', (tester) async {
      final flow = await stillKiosk(tester, Preset.cafe, window: phone);
      flow.setLanguage(true);
      flow.start(OrderType.dineIn);
      await settle(tester);
      await expectScreen('phone_cafe_menu_en');
    });

    testWidgets('restaurant cart sheet', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: phone);
      flow.start(OrderType.dineIn);
      await twoItems(tester, flow);
      flow.openCart();
      await settle(tester);
      await expectScreen('phone_restaurant_cart_en');
    });

    testWidgets('restaurant welcome, English', (tester) async {
      await stillKiosk(tester, Preset.restaurant, window: phone);
      await expectScreen('phone_restaurant_welcome_en');
    });

    testWidgets('restaurant welcome, Arabic', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: phone);
      flow.setLanguage(false);
      await settle(tester);
      await expectScreen('phone_restaurant_welcome_ar');
    });

    testWidgets('restaurant payment', (tester) async {
      await restaurantPayment(tester, phone);
      await expectScreen('phone_restaurant_payment_en');
    });

    testWidgets('restaurant confirmation', (tester) async {
      await restaurantConfirmation(tester, phone);
      await expectScreen('phone_restaurant_confirmation_en');
    });

    testWidgets('café welcome, no media (the brand fills the space)', (tester) async {
      final flow = await stillKiosk(tester, Preset.cafe, window: phone);
      flow.setLanguage(true);
      await settle(tester);
      await expectScreen('phone_cafe_welcome_en');
    });

    testWidgets('café drink size step', (tester) async {
      await cafeSizeStep(tester, phone);
      await expectScreen('phone_cafe_size_en');
    });

    testWidgets('restaurant add-ons sheet', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: phone);
      flow.start(OrderType.dineIn);
      await settle(tester);
      flow.addProduct(productById('classic'));
      await settle(tester);
      expect(flow.addOnsFor, isNotNull);
      await expectScreen('phone_restaurant_addons_en');
    });

    testWidgets('restaurant menu scrolled: the header shrunk, the categories pinned', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: phone);
      flow.start(OrderType.dineIn);
      await twoItems(tester, flow);
      await tester.drag(find.byKey(const ValueKey('phone-menu-list')), const Offset(0, -900));
      await settle(tester);
      await expectScreen('phone_restaurant_menu_scrolled_en');
    });

    testWidgets('restaurant cancel-order sheet', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: phone);
      flow.start(OrderType.dineIn);
      await twoItems(tester, flow);
      await tester.tap(find.byKey(const ValueKey('cancel-order')));
      await settle(tester);
      expect(find.byKey(const ValueKey('cancel-confirm')), findsOneWidget);
      await expectScreen('phone_restaurant_cancel_en');
    });

    testWidgets('café cart', (tester) async {
      final flow = await stillKiosk(tester, Preset.cafe, window: phone);
      flow.setLanguage(true);
      flow.start(OrderType.dineIn);
      for (final d in [cafeDrinks[0], cafeDrinks[6]]) {
        flow.openDrink(d);
        flow.pickChoice(1);
        for (var i = 0; i < 6 && flow.screen == KScreen.customise; i++) {
          flow.customiseNext();
        }
      }
      flow.openCart();
      await settle(tester);
      expect(flow.cart.count, 2);
      await expectScreen('phone_cafe_cart_en');
    });

    testWidgets('staff status', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: phone);
      flow.openStatusByGesture();
      await settle(tester);
      await expectScreen('phone_staff_status_en');
    });
  });

  group('landscape', () {
    for (final (window, name) in const [(Size(1440, 900), '1440x900'), (Size(1920, 1080), '1920x1080')]) {
      testWidgets('restaurant menu with the cart panel, $name', (tester) async {
        final flow = await stillKiosk(tester, Preset.restaurant, window: window);
        flow.start(OrderType.dineIn);
        await twoItems(tester, flow);
        await expectScreen('wide_${name}_restaurant_menu_cart_en');
      });
    }

    testWidgets('restaurant add-ons dialog, 1440×900', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: const Size(1440, 900));
      flow.start(OrderType.dineIn);
      await settle(tester);
      flow.addProduct(productById('classic'));
      await settle(tester);
      await expectScreen('wide_1440x900_restaurant_addons_en');
    });

    testWidgets('restaurant welcome, 1440×900', (tester) async {
      await stillKiosk(tester, Preset.restaurant, window: landscape);
      await expectScreen('wide_1440x900_restaurant_welcome_en');
    });

    testWidgets('restaurant payment, 1440×900', (tester) async {
      await restaurantPayment(tester, landscape);
      await expectScreen('wide_1440x900_restaurant_payment_en');
    });

    testWidgets('restaurant confirmation, 1440×900', (tester) async {
      await restaurantConfirmation(tester, landscape);
      await expectScreen('wide_1440x900_restaurant_confirmation_en');
    });

    testWidgets('café drink size step, 1440×900', (tester) async {
      await cafeSizeStep(tester, landscape);
      await expectScreen('wide_1440x900_cafe_size_en');
    });

    testWidgets('staff status, 1440×900', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: landscape);
      flow.openStaff(KScreen.status);
      await settle(tester);
      await expectScreen('wide_1440x900_staff_status_en');
    });
  });

  group('phone on its side, 844×390', () {
    const side = Size(844, 390);

    testWidgets('restaurant menu, English', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: side);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('fries'));
      await settle(tester);
      await expectScreen('phone_restaurant_menu_landscape_en');
    });

    testWidgets('restaurant cart, English', (tester) async {
      final flow = await stillKiosk(tester, Preset.restaurant, window: side);
      flow.start(OrderType.dineIn);
      await twoItems(tester, flow);
      flow.openCart();
      await settle(tester);
      await expectScreen('phone_restaurant_cart_landscape_en');
    });
  });
}
