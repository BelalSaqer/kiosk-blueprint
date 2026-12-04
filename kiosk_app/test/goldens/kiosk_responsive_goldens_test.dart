// The menu and its pop-ups on windows other than the 1080×1920 kiosk: a phone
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

import 'golden_fonts.dart';
import 'golden_support.dart';

const phone = Size(390, 844);

/// A burger (add-ons skipped) and fries in the cart.
Future<void> twoItems(WidgetTester tester, KioskFlow flow) async {
  flow.addProduct(productById('classic'));
  flow.skipAddOns();
  flow.addProduct(productById('fries'));
  await settle(tester);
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
  });
}
