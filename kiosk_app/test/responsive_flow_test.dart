// A whole order by real taps on a phone (390×844) and a landscape screen
// (1440×900), for both built-in designs: welcome → menu → an item → cart →
// payment by card (approved) → confirmation → welcome, with no exception.
// Then a tablet turned in the middle of an order (768×1024 ↔ 1024×768): the
// cart, the screen and the language stay as they were.

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/screens/kiosk_layout.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';

import 'goldens/golden_fonts.dart';
import 'support/flow_harness.dart';

/// Taps the one widget with [key], then lets the change and the screen's fade draw.
Future<void> tapKey(WidgetTester tester, String key) async {
  final f = find.byKey(ValueKey(key));
  expect(f, findsOneWidget, reason: 'tap target $key');
  await tester.tap(f);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
  await tester.pump();
  expect(tester.takeException(), isNull, reason: 'after tapping $key');
}

/// The frame the shell draws the screens in.
KFrame frameOf(WidgetTester tester) =>
    tester.widget<KFrameScope>(find.descendant(of: find.byType(KioskShell), matching: find.byType(KFrameScope)).first).frame;

void main() {
  setUpAll(loadGoldenFonts);

  for (final preset in const [Preset.restaurant, Preset.cafe]) {
    for (final (window, layout, english) in const [
      (Size(390, 844), KLayout.compact, true),
      (Size(360, 780), KLayout.compact, false),
      (Size(1440, 900), KLayout.wide, true),
    ]) {
      final lang = english ? 'English' : 'Arabic';
      testWidgets('$preset, ${window.width.toInt()}×${window.height.toInt()}, $lang: a whole order by taps', (tester) async {
        final flow = await showKiosk(tester, preset, {'kioskBehavior.idleSeconds': 600, 'hardware.payment.enabled': true});
        tester.view.physicalSize = window;
        flow.setLanguage(english);
        await tester.pump();
        // On the small phone, the + buttons rather than the cards.
        final pick = english ? 'tile' : 'add';
        expect(frameOf(tester).layout, layout);
        expect(flow.screen, KScreen.welcome);

        await tapKey(tester, 'type-dineIn');
        expect(flow.screen, KScreen.menu);
        if (preset == Preset.restaurant) {
          await tapKey(tester, '$pick-classic');
          expect(flow.addOnsOpen, isTrue);
          await tapKey(tester, 'addons-skip');
        } else {
          await tapKey(tester, '$pick-${cafeDrinks.first.id}');
          expect(flow.screen, KScreen.customise);
          await tapKey(tester, 'opt-1');
          for (var i = 0; i < 6 && flow.screen == KScreen.customise; i++) {
            await tapKey(tester, 'customise-continue');
          }
          expect(flow.screen, KScreen.menu);
        }
        expect(flow.cart.count, 1);

        await tapKey(tester, 'review-order');
        expect(flow.screen, KScreen.cart);
        await tapKey(tester, 'checkout');
        expect(flow.screen, KScreen.payment);
        await tapKey(tester, 'pay-now');
        await tapKey(tester, 'demo-card');
        await tester.pump(const Duration(seconds: 2));
        await tester.pump(const Duration(milliseconds: 400));
        expect(flow.screen, KScreen.confirmation);
        // On a phone the receipt opens only when asked.
        expect(flow.receiptOpen, layout != KLayout.compact);
        if (layout == KLayout.compact) await tapKey(tester, 'show-receipt');
        expect(flow.receiptOpen, isTrue);
        await tapKey(tester, 'receipt-close');
        await tapKey(tester, 'finish');
        expect(flow.screen, KScreen.welcome);
        expect(flow.cart.isEmpty, isTrue);
      });
    }
  }

  group('a tablet turned in the middle of an order', () {
    const portrait = Size(768, 1024), landscape = Size(1024, 768);

    /// Turns the tablet to [window] and checks the frame's layout and that nothing broke.
    Future<void> turn(WidgetTester tester, Size window, KLayout layout) async {
      tester.view.physicalSize = window;
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      expect(tester.takeException(), isNull);
      expect(frameOf(tester).layout, layout);
    }

    testWidgets('restaurant: the cart stays open, in Arabic, with its items', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant, {'kioskBehavior.idleSeconds': 600});
      tester.view.physicalSize = portrait;
      flow.setLanguage(false);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('classic'));
      flow.skipAddOns();
      flow.addProduct(productById('fries'));
      flow.openCart();
      await turn(tester, portrait, KLayout.medium);
      final count = flow.cart.count;
      expect(count, 2);

      for (final (window, layout) in const [(landscape, KLayout.wide), (portrait, KLayout.medium)]) {
        await turn(tester, window, layout);
        expect(flow.screen, KScreen.cart);
        expect(flow.cart.count, count);
        expect(flow.isEnglish, isFalse);
      }
    });

    testWidgets('café: the drink step stays where it was, in Arabic, with the cart', (tester) async {
      final flow = await showKiosk(tester, Preset.cafe, {'kioskBehavior.idleSeconds': 600});
      tester.view.physicalSize = portrait;
      flow.setLanguage(false);
      flow.start(OrderType.dineIn);
      flow.openDrink(cafeDrinks.first);
      for (var i = 0; i < 6 && flow.screen == KScreen.customise; i++) {
        flow.pickChoice(0);
        flow.customiseNext();
      }
      expect(flow.cart.count, 1);
      flow.openDrink(cafeDrinks.first);
      flow.pickChoice(1);
      flow.customiseNext();
      await turn(tester, portrait, KLayout.medium);
      final step = flow.customise!.step;
      expect(step, 1);

      for (final (window, layout) in const [(landscape, KLayout.wide), (portrait, KLayout.medium)]) {
        await turn(tester, window, layout);
        expect(flow.screen, KScreen.customise);
        expect(flow.customise!.step, step);
        expect(flow.customise!.size, 1);
        expect(flow.cart.count, 1);
        expect(flow.isEnglish, isFalse);
      }
    });
  });
}
