// The phone is table ordering (KioskFlow.tableOrdering): nothing runs out on
// its own, the back button closes or steps back and never empties the cart
// without asking, and the menu is one list with a pinned category row.

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/json_path.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/payment/payment_device.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';
import 'package:kiosk_app/screens/phone/phone_cafe_menu.dart';
import 'package:kiosk_app/screens/phone/phone_menu.dart';
import 'package:kiosk_app/screens/phone/phone_parts.dart';

import 'goldens/golden_fonts.dart';
import 'support/flow_harness.dart';
import 'support/visible.dart';

const phone = Size(390, 844);

Future<KioskFlow> phoneKiosk(WidgetTester tester, {String preset = Preset.restaurant, Map<String, Object?> edits = const {}}) async {
  final flow = await showKiosk(tester, preset, {'kioskBehavior.idleSeconds': 30, ...edits});
  tester.view.physicalSize = phone;
  flow.setLanguage(true);
  await tester.pump();
  return flow;
}

Future<void> tapKey(WidgetTester tester, String key) async {
  final f = find.byKey(ValueKey(key));
  expect(f, findsOneWidget, reason: 'tap target $key');
  await tester.tap(f);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
  expect(tester.takeException(), isNull, reason: 'after tapping $key');
}

Future<void> back(WidgetTester tester) async {
  await tester.binding.handlePopRoute();
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
}

/// Which category the row shows as active (the filled one).
int activeCategory(WidgetTester tester) {
  for (var i = 0; i < restaurantCategories.length; i++) {
    final boxes = tester.widgetList<Container>(find.descendant(of: find.byKey(ValueKey('cat-$i')), matching: find.byType(Container)));
    if (boxes.any((c) => c.decoration is BoxDecoration && (c.decoration as BoxDecoration).color != null)) return i;
  }
  return -1;
}

/// A reader that declines every card.
class _Declining implements PaymentDevice {
  @override
  String get provider => 'terminal-a';
  @override
  Future<PaymentResult> pay(int amount) async => PaymentResult.declined;
  @override
  void cancel() {}
}

void main() {
  setUpAll(loadGoldenFonts);

  group('the welcome', () {
    for (final window in const [Size(390, 844), Size(360, 780)]) {
      for (final english in const [true, false]) {
        testWidgets('${window.width.toInt()}, ${english ? 'EN' : 'AR'}: the language switch is centred, "Staff (demo)" beside it', (
          tester,
        ) async {
          final flow = await showKiosk(tester, Preset.restaurant);
          tester.view.physicalSize = window;
          flow.setLanguage(english);
          await tester.pump();
          final ar = tester.getRect(find.byKey(const ValueKey('lang-ar')));
          final en = tester.getRect(find.byKey(const ValueKey('lang-en')));
          final centre = (ar.expandToInclude(en)).center.dx;
          expect((centre - window.width / 2).abs(), lessThan(1.5), reason: 'switch centre $centre');
          final staff = tester.getRect(find.byKey(const ValueKey('staff-button')));
          expect(staff.overlaps(ar.expandToInclude(en)), isFalse);
          // Its words may shrink to fit; its touch area never does (it was 46 px tall in Arabic at 360).
          expect(staff.height, greaterThanOrEqualTo(48 - 1e-6), reason: 'staff link height ${staff.height}');
          expect(staff.width, greaterThanOrEqualTo(48 - 1e-6));
          expect(tester.takeException(), isNull);
        });
      }
    }
  });

  group('timers', () {
    testWidgets('on a phone nothing runs out: no "Still there?", the confirmation stays', (tester) async {
      final flow = await phoneKiosk(tester);
      expect(flow.tableOrdering, isTrue);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('fries'));
      await seconds(tester, 600);
      expect(flow.idleWarning, isFalse);
      expect(flow.screen, KScreen.menu);
      expect(flow.cart.count, 1);

      flow.openCart();
      flow.checkout();
      flow.payAtCashier();
      expect(flow.screen, KScreen.confirmation);
      expect(flow.receiptOpen, isFalse, reason: 'the receipt opens only when asked');
      await seconds(tester, 600);
      expect(flow.screen, KScreen.confirmation);
    });

    testWidgets('table ordering follows the window: a phone turns it on, a kiosk again off', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant);
      expect(flow.tableOrdering, isFalse);
      tester.view.physicalSize = const Size(390, 844);
      await tester.pump();
      expect(flow.tableOrdering, isTrue);
      tester.view.physicalSize = const Size(1080, 1920);
      await tester.pump();
      expect(flow.tableOrdering, isFalse);
    });

    testWidgets('the kiosk keeps its timers', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant, {'kioskBehavior.idleSeconds': 30});
      await tester.pump();
      expect(flow.tableOrdering, isFalse);
      flow.start(OrderType.dineIn);
      await seconds(tester, 31);
      expect(flow.idleWarning, isTrue);
    });

    testWidgets('the staff screens still time out on a phone', (tester) async {
      final flow = await phoneKiosk(tester);
      flow.openStaffPin();
      await seconds(tester, KioskFlow.staffTimeoutSeconds + 1);
      expect(flow.screen, KScreen.welcome);
    });
  });

  group('"show language switch"', () {
    for (final preset in [Preset.restaurant, Preset.cafe]) {
      testWidgets('$preset: the welcome and the menu follow it, as on the kiosk', (tester) async {
        var flow = await phoneKiosk(tester, preset: preset);
        expect(find.byType(PhoneLangSwitch), findsWidgets, reason: 'the welcome');
        flow.start(OrderType.dineIn);
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.byType(PhoneLangSwitch), findsWidgets, reason: 'the menu');

        flow = await phoneKiosk(tester, preset: preset, edits: {'userScreens.welcome.showLanguageSwitch': false});
        expect(find.byType(PhoneLangSwitch), findsNothing, reason: 'the welcome');
        flow.start(OrderType.dineIn);
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.byType(PhoneLangSwitch), findsNothing, reason: 'the menu');
      });
    }
  });

  group('switching design', () {
    testWidgets('on a phone the guest keeps their language; the kiosk goes back to the design default', (tester) async {
      var flow = await phoneKiosk(tester);
      expect(flow.isEnglish, isTrue);
      final cafe = await flow.library.useBuiltIn(Preset.cafe);
      setPath(cafe.config, 'localization.defaultLanguage', 'ar');
      flow.applyDesign(cafe);
      await tester.pump();
      expect(flow.defaultEn, isFalse, reason: 'this café starts in Arabic');
      expect((flow.isCafe, flow.isEnglish), (true, true), reason: 'a phone keeps English');

      flow = await showKiosk(tester, Preset.restaurant);
      flow.setLanguage(true);
      flow.applyDesign(cafe);
      await tester.pump();
      expect((flow.isCafe, flow.isEnglish), (true, false), reason: 'the kiosk: the café default');
    });
  });

  group('the back button', () {
    testWidgets('from the welcome it stays', (tester) async {
      final flow = await phoneKiosk(tester);
      await back(tester);
      expect(flow.screen, KScreen.welcome);
    });

    testWidgets('from the menu with an empty cart it goes back to the welcome', (tester) async {
      final flow = await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      await back(tester);
      expect(flow.screen, KScreen.welcome);
    });

    testWidgets('from the menu with items it asks; back again keeps the order', (tester) async {
      final flow = await phoneKiosk(tester);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('fries'));
      await tester.pump();
      await back(tester);
      expect(flow.cancelAsked, isTrue);
      expect(find.byKey(const ValueKey('keep-ordering')), findsOneWidget);
      await back(tester);
      expect(flow.cancelAsked, isFalse);
      expect(flow.screen, KScreen.menu);
      expect(flow.cart.count, 1);

      await tapKey(tester, 'cancel-order');
      expect(flow.cancelAsked, isTrue);
      await tapKey(tester, 'cancel-confirm');
      expect(flow.screen, KScreen.welcome);
      expect(flow.cart.isEmpty, isTrue);
    });

    testWidgets('a sheet closes: add-ons, the cart, the card pop-up', (tester) async {
      final flow = await phoneKiosk(tester, edits: {'hardware.payment.enabled': true});
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('classic'));
      expect(flow.addOnsOpen, isTrue);
      await back(tester);
      expect(flow.addOnsOpen, isFalse);
      expect(flow.cart.count, 1);

      flow.openCart();
      await back(tester);
      expect(flow.screen, KScreen.menu);

      flow.openCart();
      flow.checkout();
      flow.payNow();
      expect(flow.pay, PayStage.presenting);
      await back(tester);
      expect(flow.screen, KScreen.payment);
      expect(flow.pay, PayStage.page);
      await back(tester);
      expect(flow.screen, KScreen.cart);
      expect(flow.cart.count, 1);
    });

    testWidgets('a café drink steps back, then closes', (tester) async {
      final flow = await phoneKiosk(tester, preset: Preset.cafe);
      flow.start(OrderType.dineIn);
      flow.openDrink(cafeDrinks.first);
      flow.pickChoice(0);
      flow.customiseNext();
      final step = flow.customise!.step;
      await back(tester);
      expect(flow.customise!.step, step - 1);
      await back(tester);
      expect(flow.screen, KScreen.menu);
    });
  });

  group('the menu', () {
    testWidgets('the cart bar shows once something is in the cart', (tester) async {
      final flow = await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      expect(find.byKey(const ValueKey('review-order')), findsNothing);
      await tapKey(tester, 'cat-1');
      await tester.pump(const Duration(milliseconds: 400));
      await tapKey(tester, 'add-fries');
      expect(flow.cart.count, 1);
      expect(find.byKey(const ValueKey('review-order')), findsOneWidget);
      await tapKey(tester, 'review-order');
      expect(flow.screen, KScreen.cart);
    });

    testWidgets('a category tap scrolls to its section; the active one goes straight there', (tester) async {
      await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      final bar = tester.getRect(find.byKey(const ValueKey('cat-0'))).bottom;
      await tester.tap(find.byKey(const ValueKey('cat-1')));
      final seen = <int>[];
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 20));
        if (seen.isEmpty || seen.last != activeCategory(tester)) seen.add(activeCategory(tester));
      }
      expect(seen, [1], reason: 'no flicker through the sections in between');
      final title = tester.getRect(find.byKey(const ValueKey('section-1')));
      final rowBottom = tester.getRect(find.byKey(const ValueKey('cat-1'))).bottom;
      expect(title.top, greaterThanOrEqualTo(rowBottom - 1));
      expect(title.top, lessThan(rowBottom + 40), reason: 'the section starts right under the row');
      expect(rowBottom, lessThan(bar), reason: 'the header collapsed');
    });

    testWidgets('the last category can come up under the category row', (tester) async {
      final flow = await phoneKiosk(tester);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('fries'));
      await tester.pump();
      final last = restaurantCategories.length - 1;
      await tapKey(tester, 'cat-$last');
      await tester.pump(const Duration(milliseconds: 400));
      final title = tester.getRect(find.byKey(ValueKey('section-$last')));
      final rowBottom = tester.getRect(find.byKey(ValueKey('cat-$last'))).bottom;
      expect(title.top, greaterThanOrEqualTo(rowBottom - 1));
      expect(title.top, lessThan(rowBottom + 40));
      expect(activeCategory(tester), last);
    });

    testWidgets("a card is the mockup's height (240 px at 390, within 10 px)", (tester) async {
      await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      final h = tester.getRect(find.byKey(const ValueKey('tile-classic'))).height;
      // ignore: avoid_print
      print('card height at 390: ${h.toStringAsFixed(1)} px');
      expect((h - 240).abs(), lessThan(10));
    });

    testWidgets('scrolling moves the active category and redraws the row only', (tester) async {
      await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      expect(activeCategory(tester), 0);
      final lists = PhoneMenu.listBuilds;
      for (var i = 0; i < 40; i++) {
        await tester.drag(find.byKey(const ValueKey('phone-menu-list')), const Offset(0, -30));
        await tester.pump();
      }
      expect(PhoneMenu.listBuilds, lists, reason: 'scrolling never rebuilds the list');
      expect(activeCategory(tester), greaterThan(0));
      await tester.drag(find.byKey(const ValueKey('phone-menu-list')), const Offset(0, -5000));
      await tester.pumpAndSettle();
      expect(activeCategory(tester), restaurantCategories.length - 1);
    });

    testWidgets('a second category tap while the list still scrolls wins: the list goes there, and nothing flickers', (tester) async {
      await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      await tester.tap(find.byKey(const ValueKey('cat-1')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 120));
      await tester.tap(find.byKey(const ValueKey('cat-3')));
      final seen = <int>[];
      for (var i = 0; i < 40; i++) {
        await tester.pump(const Duration(milliseconds: 16));
        seen.add(activeCategory(tester));
      }
      expect(seen.toSet(), {3}, reason: 'the latest tap, every frame');
      final title = tester.getRect(find.byKey(const ValueKey('section-3')));
      final rowBottom = tester.getRect(find.byKey(const ValueKey('cat-3'))).bottom;
      expect(title.top, greaterThanOrEqualTo(rowBottom - 1));
      expect(title.top, lessThan(rowBottom + 40), reason: 'its section just under the category row');
    });

    testWidgets("a finger on the list stops a category tap's scroll where it is", (tester) async {
      await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      await tester.tap(find.byKey(const ValueKey('cat-3')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      final list = tester.state<ScrollableState>(
        find.descendant(of: find.byKey(const ValueKey('phone-menu-list')), matching: find.byType(Scrollable)).first,
      );
      final midway = list.position.pixels;
      expect(midway, greaterThan(0), reason: 'the jump had started');
      await tester.drag(find.byKey(const ValueKey('phone-menu-list')), const Offset(0, 200));
      await tester.pumpAndSettle();
      final stopped = list.position.pixels;
      expect(stopped, lessThan(midway), reason: 'the finger, not the jump, moved the list');
      await tester.pump(const Duration(milliseconds: 400));
      expect(list.position.pixels, stopped, reason: 'and the jump does not carry on later');
      expect(activeCategory(tester), lessThan(3), reason: 'the row follows the list again');
    });

    testWidgets('the header shrinks to a bar as the list scrolls', (tester) async {
      await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      final open = tester.getRect(find.byKey(const ValueKey('cat-0'))).top;
      await tester.drag(find.byKey(const ValueKey('phone-menu-list')), const Offset(0, -600));
      await tester.pumpAndSettle();
      final shut = tester.getRect(find.byKey(const ValueKey('cat-0'))).top;
      expect(shut, lessThan(open));
      expect(find.byKey(const ValueKey('cancel-order')).hitTestable(), findsOneWidget);
      expect(find.byKey(const ValueKey('menu-lang')).hitTestable(), findsOneWidget);
    });

    testWidgets('the header language switch keeps the cart', (tester) async {
      final flow = await phoneKiosk(tester);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('fries'));
      await tester.pump();
      expect(find.descendant(of: find.byKey(const ValueKey('menu-lang')), matching: find.text('عربي')), findsOneWidget);
      await tapKey(tester, 'menu-lang');
      expect(flow.isEnglish, isFalse);
      expect(find.descendant(of: find.byKey(const ValueKey('menu-lang')), matching: find.text('EN')), findsOneWidget);
      expect(tester.getRect(find.byKey(const ValueKey('menu-lang'))).width, greaterThanOrEqualTo(48));
      expect(flow.screen, KScreen.menu);
      expect(flow.cart.count, 1);
    });

    // The language pill and "Cancel order" read as one pair: the same height
    // (a full tap), on the brand's line, open and scrolled.
    for (final (preset, design) in const [(Preset.restaurant, 'restaurant'), (Preset.cafe, 'café')]) {
      for (final window in const [Size(390, 844), Size(360, 780)]) {
        for (final english in const [true, false]) {
          testWidgets('$design, ${window.width.toInt()}, ${english ? 'EN' : 'AR'}: the header pills match and share the brand line', (
            tester,
          ) async {
            final flow = await phoneKiosk(tester, preset: preset);
            tester.view.physicalSize = window;
            flow.setLanguage(english);
            flow.start(OrderType.dineIn);
            await tester.pump();
            await tester.pump(const Duration(milliseconds: 400));
            for (final state in const ['open', 'scrolled']) {
              if (state == 'scrolled') {
                await tester.drag(find.byKey(const ValueKey('phone-menu-list')), const Offset(0, -600));
                await tester.pumpAndSettle();
              }
              // The outlined pill as drawn, not only its tap area.
              Rect outline(String key) => tester.getRect(
                find
                    .descendant(
                      of: find.byKey(ValueKey(key)),
                      matching: find.byWidgetPredicate(
                        (w) => w is Container && w.decoration is BoxDecoration && (w.decoration as BoxDecoration).border != null,
                      ),
                    )
                    .first,
              );
              final lang = outline('menu-lang');
              final cancel = outline('cancel-order');
              final brand = tester.getRect(find.byKey(const ValueKey('menu-brand')));
              expect(lang.height, moreOrLessEquals(cancel.height, epsilon: .5), reason: '$state: heights');
              expect(lang.height, greaterThanOrEqualTo(48 - 1e-6), reason: '$state: a full tap');
              expect(lang.center.dy, moreOrLessEquals(cancel.center.dy, epsilon: .5), reason: '$state: one line');
              expect(lang.center.dy, moreOrLessEquals(brand.center.dy, epsilon: 1.5), reason: '$state: the brand line');
              expect(lang.overlaps(cancel), isFalse, reason: '$state: apart');
              expect(tester.takeException(), isNull);
            }
          });
        }
      }
    }
  });

  group('the add-ons sheet', () {
    testWidgets('names what it goes with; a tap ticks, "Add to order" adds the ticked', (tester) async {
      final flow = await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      await tapKey(tester, 'add-classic');
      expect(flow.addOnsOpen, isTrue);
      expect(find.text('Classic burger is in your order. Add something with it?'), findsOneWidget);
      expect(find.byKey(const ValueKey('addons-timer')), findsNothing, reason: 'no countdown on a phone');
      await tapKey(tester, 'addon-fries');
      await tapKey(tester, 'addon-sundae');
      await tapKey(tester, 'addon-sundae');
      expect(flow.addOnsPicked, {'fries'});
      for (final k in ['addon-fries', 'addons-add', 'addons-skip']) {
        final r = tester.getRect(find.byKey(ValueKey(k)));
        expect(r.height, greaterThanOrEqualTo(48), reason: k);
      }
      await tapKey(tester, 'addons-add');
      expect(flow.addOnsOpen, isFalse);
      expect(flow.cart.lines.map((l) => l.key), ['classic', 'fries']);
    });

    testWidgets('the sheet waits for the guest: no countdown, it never closes on its own', (tester) async {
      final flow = await phoneKiosk(tester);
      flow.setLanguage(false);
      await tapKey(tester, 'type-dineIn');
      await tapKey(tester, 'add-classic');
      expect(find.text('برجر كلاسيك في طلبك. تضيف معه شيئًا؟'), findsOneWidget);
      await tester.pump(const Duration(seconds: 120));
      expect(flow.addOnsOpen, isTrue);
      expect(flow.cart.count, 1);
    });

    testWidgets('a quick second tap on + does not land on the sheet that just opened', (tester) async {
      final flow = await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      final plus = tester.getCenter(find.byKey(const ValueKey('add-classic')));
      await tester.tapAt(plus);
      await tester.pump();
      expect(flow.addOnsOpen, isTrue);
      // 100 ms later a tap right on an add-on: the sheet is still coming up and takes no taps.
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(find.byKey(const ValueKey('addon-fries')), warnIfMissed: false);
      await tester.pump();
      expect(flow.addOnsPicked, isEmpty);
      expect(flow.addOnsOpen, isTrue);
      // Once it is open, its rows take taps.
      await tester.pump(const Duration(milliseconds: 300));
      await tapKey(tester, 'addon-fries');
      expect(flow.addOnsPicked, {'fries'});
    });

    testWidgets('"No, thanks" adds nothing more', (tester) async {
      final flow = await phoneKiosk(tester);
      await tapKey(tester, 'type-dineIn');
      await tapKey(tester, 'add-classic');
      await tapKey(tester, 'addon-drink');
      await tapKey(tester, 'addons-skip');
      expect(flow.addOnsOpen, isFalse);
      expect(flow.cart.count, 1);
    });
  });

  group('the cart', () {
    Future<KioskFlow> cartWithTwo(WidgetTester tester) async {
      final flow = await phoneKiosk(tester);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('classic'));
      flow.skipAddOns();
      flow.addProduct(productById('fries'));
      await tester.pump();
      await tapKey(tester, 'review-order');
      expect(flow.screen, KScreen.cart);
      return flow;
    }

    testWidgets('− and + change the quantity; Remove takes the line out', (tester) async {
      final flow = await cartWithTwo(tester);
      expect(find.text('2 items'), findsOneWidget);
      await tapKey(tester, 'plus-0');
      expect(flow.cart.lines[0].qty, 2);
      expect(find.text('3 items'), findsOneWidget);
      await tapKey(tester, 'minus-0');
      expect(flow.cart.lines[0].qty, 1);
      await tapKey(tester, 'remove-1');
      expect(flow.cart.lines.map((l) => l.key), ['classic']);
      for (final k in ['plus-0', 'minus-0', 'remove-0', 'checkout', 'back-to-menu', 'cart-close']) {
        final r = tester.getRect(find.byKey(ValueKey(k)));
        expect(r.height, greaterThanOrEqualTo(48 - 1e-6), reason: k);
        expect(r.width, greaterThanOrEqualTo(48 - 1e-6), reason: k);
      }
    });

    testWidgets('a short cart: the rows from the top, the total band on the panel bottom, the quantity between − and +', (tester) async {
      await cartWithTwo(tester);
      final band = tester.getRect(find.byKey(const ValueKey('cart-total-band')));
      expect(band.bottom, moreOrLessEquals(phone.height, epsilon: .5));
      final first = tester.getRect(find.byKey(const ValueKey('line-0')));
      final second = tester.getRect(find.byKey(const ValueKey('line-1')));
      expect(second.top, moreOrLessEquals(first.bottom, epsilon: .5), reason: 'rows packed, not stretched');
      expect(second.bottom, lessThan(band.top));
      for (final i in [0, 1]) {
        final minus = tester.getRect(find.byKey(ValueKey('minus-$i')));
        final plus = tester.getRect(find.byKey(ValueKey('plus-$i')));
        final qty = tester.getRect(find.byKey(ValueKey('qty-$i')));
        expect(qty.center.dx, moreOrLessEquals((minus.right + plus.left) / 2, epsilon: .5), reason: 'qty $i centred');
        expect(plus.left - minus.right, lessThan(minus.width), reason: 'a compact stepper');
      }
    });

    testWidgets('the chevron and "Back to menu" close it; "Continue to payment" goes on', (tester) async {
      final flow = await cartWithTwo(tester);
      await tapKey(tester, 'cart-close');
      expect(flow.screen, KScreen.menu);
      await tapKey(tester, 'review-order');
      await tapKey(tester, 'back-to-menu');
      expect(flow.screen, KScreen.menu);
      await tapKey(tester, 'review-order');
      await tapKey(tester, 'checkout');
      expect(flow.screen, KScreen.payment);
      expect(flow.cart.count, 2);
    });

    testWidgets('payment: back goes to the cart; the card sheet cancels to the page; declined offers both ways', (tester) async {
      final choose = choosePaymentDevice;
      addTearDown(() => choosePaymentDevice = choose);
      choosePaymentDevice = (provider, {required android}) => _Declining();
      final flow = await cartWithTwo(tester);
      await tapKey(tester, 'checkout');
      expect(find.text('Order summary'), findsOneWidget);
      expect(find.byKey(const ValueKey('pay-note')), findsOneWidget);
      await tapKey(tester, 'pay-back');
      expect(flow.screen, KScreen.cart);
      await tapKey(tester, 'checkout');
      await tapKey(tester, 'pay-now');
      expect(flow.pay, PayStage.presenting);
      await tapKey(tester, 'pay-cancel');
      expect(flow.pay, PayStage.page);
      expect(flow.screen, KScreen.payment);
      await tapKey(tester, 'pay-now');
      await tapKey(tester, 'demo-card');
      await tester.pump(const Duration(milliseconds: 400));
      expect(flow.pay, PayStage.failed);
      expect(find.text('Payment not completed'), findsOneWidget);
      for (final k in ['pay-retry', 'pay-back-to-order']) {
        expect(tester.getRect(find.byKey(ValueKey(k))).height, greaterThanOrEqualTo(48), reason: k);
      }
      await tapKey(tester, 'pay-retry');
      expect(flow.pay, PayStage.presenting);
      await back(tester);
      expect(flow.pay, PayStage.page);
      await tapKey(tester, 'pay-now');
      await tapKey(tester, 'demo-card');
      await tester.pump(const Duration(milliseconds: 400));
      await tapKey(tester, 'pay-back-to-order');
      expect(flow.screen, KScreen.cart);
      expect(flow.cart.count, 2);
    });

    testWidgets('payment with the device off: the cashier, and the order goes through', (tester) async {
      final flow = await phoneKiosk(tester, edits: {'hardware.payment.enabled': false});
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('fries'));
      flow.openCart();
      flow.checkout();
      await tester.pump();
      expect(find.text('Pay at the cashier'), findsWidgets);
      await tapKey(tester, 'pay-now');
      expect(flow.screen, KScreen.confirmation);
      expect(flow.paid!.atCashier, isTrue);
    });

    for (final english in const [true, false]) {
      testWidgets('360, ${english ? 'EN' : 'AR'}: "Continue to payment" fits on one line', (tester) async {
        final flow = await showKiosk(tester, Preset.restaurant);
        tester.view.physicalSize = const Size(360, 780);
        flow.setLanguage(english);
        flow.start(OrderType.dineIn);
        flow.addProduct(productById('fries'));
        flow.openCart();
        await tester.pump();
        final label = find.descendant(of: find.byKey(const ValueKey('checkout')), matching: find.byType(Text)).first;
        final style = tester.widget<Text>(label).style!;
        expect(tester.getRect(label).height, lessThan(style.fontSize! * 0.65 * 2), reason: 'one line');
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('the confirmation', () {
    testWidgets('the number, "View receipt" opens it, back closes it, "New order" starts again', (tester) async {
      final flow = await phoneKiosk(tester);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('fries'));
      flow.openCart();
      flow.checkout();
      flow.payNow();
      flow.presentCard();
      await tester.pump(const Duration(seconds: 3));
      await tester.pump();
      expect(flow.screen, KScreen.confirmation);
      expect(find.text(flow.paid!.number), findsOneWidget);
      expect(find.textContaining('returns to the start'), findsNothing);
      expect(flow.receiptOpen, isFalse);
      for (final k in ['show-receipt', 'finish']) {
        expect(tester.getRect(find.byKey(ValueKey(k))).height, greaterThanOrEqualTo(48), reason: k);
      }
      await tapKey(tester, 'show-receipt');
      expect(flow.receiptOpen, isTrue);
      await back(tester);
      expect(flow.receiptOpen, isFalse);
      expect(flow.screen, KScreen.confirmation);
      await tapKey(tester, 'show-receipt');
      await tapKey(tester, 'receipt-close');
      expect(flow.receiptOpen, isFalse);
      await tapKey(tester, 'finish');
      expect(flow.screen, KScreen.welcome);
    });
  });

  group('the café', () {
    void addDrink(KioskFlow flow, Drink d) {
      flow.openDrink(d);
      flow.pickChoice(1);
      for (var i = 0; i < 6 && flow.screen == KScreen.customise; i++) {
        flow.customiseNext();
      }
    }

    testWidgets('a chip scrolls to its section and the list is never rebuilt by scrolling', (tester) async {
      await phoneKiosk(tester, preset: Preset.cafe);
      await tapKey(tester, 'type-dineIn');
      final lists = PhoneCafeMenu.listBuilds;
      await tapKey(tester, 'cat-3');
      await tester.pump(const Duration(milliseconds: 400));
      final title = tester.getRect(find.byKey(const ValueKey('section-3')));
      final rowBottom = tester.getRect(find.byKey(const ValueKey('cafe-chips'))).bottom;
      expect(title.top, greaterThanOrEqualTo(rowBottom - 1));
      expect(title.top, lessThan(rowBottom + 40));
      for (var i = 0; i < 20; i++) {
        await tester.drag(find.byKey(const ValueKey('phone-menu-list')), const Offset(0, 30));
        await tester.pump();
      }
      expect(PhoneCafeMenu.listBuilds, lists);
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('section-3')), findsOneWidget);
    });

    testWidgets('a second chip tap while the list still scrolls wins', (tester) async {
      await phoneKiosk(tester, preset: Preset.cafe);
      await tapKey(tester, 'type-dineIn');
      await tester.tap(find.byKey(const ValueKey('cat-1')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 120));
      await tester.tap(find.byKey(const ValueKey('cat-3')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
      final title = tester.getRect(find.byKey(const ValueKey('section-3')));
      final rowBottom = tester.getRect(find.byKey(const ValueKey('cafe-chips'))).bottom;
      expect(title.top, greaterThanOrEqualTo(rowBottom - 1));
      expect(title.top, lessThan(rowBottom + 40));
    });

    testWidgets('the bar shows with drinks; the cart edits and closes', (tester) async {
      final flow = await phoneKiosk(tester, preset: Preset.cafe);
      flow.start(OrderType.dineIn);
      await tester.pump();
      expect(find.byKey(const ValueKey('review-order')), findsNothing);
      addDrink(flow, cafeDrinks.first);
      await tester.pump();
      expect(find.text('1 drink'), findsOneWidget);
      await tapKey(tester, 'review-order');
      expect(flow.screen, KScreen.cart);
      expect(find.text('My order'), findsOneWidget);
      await tapKey(tester, 'edit-0');
      expect(flow.screen, KScreen.customise);
      while (flow.screen == KScreen.customise) {
        flow.customiseNext();
      }
      await tester.pump();
      flow.openCart();
      await tester.pump();
      await tapKey(tester, 'cart-close');
      expect(flow.screen, KScreen.menu);
      expect(flow.cart.count, 1);
    });

    testWidgets('a café order by taps, paid, and its receipt says "Table order"', (tester) async {
      final flow = await phoneKiosk(tester, preset: Preset.cafe);
      flow.start(OrderType.dineIn);
      addDrink(flow, cafeDrinks.first);
      await tester.pump();
      await tapKey(tester, 'review-order');
      await tapKey(tester, 'checkout');
      await tapKey(tester, 'pay-now');
      await tapKey(tester, 'demo-card');
      await tester.pump(const Duration(seconds: 3));
      await tester.pump();
      expect(flow.screen, KScreen.confirmation);
      await tapKey(tester, 'show-receipt');
      expect(find.text('Table order'), findsOneWidget);
      expect(find.text('Cashier: Self-order kiosk'), findsNothing);
    });

    testWidgets('the kiosk receipt still names the kiosk', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant, {'kioskBehavior.idleSeconds': 600});
      await tester.pump();
      expect(tester.widget<KioskShell>(find.byType(KioskShell)).flow.tableOrdering, isFalse);
      flow.start(OrderType.dineIn);
      flow.addProduct(productById('fries'));
      flow.openCart();
      flow.checkout();
      flow.payAtCashier();
      flow.showReceipt();
      await tester.pump();
      expect(find.text('Cashier: Self-order kiosk'), findsOneWidget);
      expect(find.text('Table order'), findsNothing);
    });
  });

  group('the café drink steps', () {
    testWidgets('a quick second tap on + picks nothing while the steps open', (tester) async {
      final flow = await phoneKiosk(tester, preset: Preset.cafe);
      await tapKey(tester, 'type-dineIn');
      await tester.tapAt(tester.getCenter(find.byKey(ValueKey('add-${cafeDrinks.first.id}'))));
      await tester.pump();
      expect(flow.screen, KScreen.customise);
      // 100 ms later a tap right on the first size: the steps are still coming in and take no taps.
      await tester.pump(const Duration(milliseconds: 100));
      final opt = find.byKey(const ValueKey('opt-0'));
      expect(screenRect(tester).contains(tester.getCenter(opt)), isTrue, reason: 'the choice is on the screen');
      await tester.tapAt(tester.getCenter(opt));
      await tester.pump();
      expect(flow.customise!.size, isNull, reason: 'no size picked');
      // Once they are in, the choices take taps.
      await tester.pump(const Duration(milliseconds: 300));
      await tapVisible(tester, opt);
      expect(flow.customise!.size, 0);
    });

    testWidgets('every step by taps; back steps back; the drink goes in with its choices', (tester) async {
      final flow = await phoneKiosk(tester, preset: Preset.cafe);
      await tapKey(tester, 'type-dineIn');
      await tapKey(tester, 'add-${cafeDrinks.first.id}');
      expect(flow.screen, KScreen.customise);
      expect(find.text('Step 1 of 4'), findsOneWidget);
      expect(find.text('Choose an option to continue'), findsOneWidget);
      await tapKey(tester, 'opt-1');
      await tapKey(tester, 'customise-continue');
      expect(find.text('Step 2 of 4'), findsOneWidget);
      expect(find.text('Large'), findsOneWidget, reason: 'the size chosen shows under the drink');
      await back(tester);
      expect(find.text('Step 1 of 4'), findsOneWidget);
      await tapKey(tester, 'customise-back');
      expect(flow.screen, KScreen.menu);

      await tapKey(tester, 'add-${cafeDrinks.first.id}');
      await tapKey(tester, 'opt-1');
      await tapKey(tester, 'customise-continue');
      await tapKey(tester, 'opt-0');
      await tapKey(tester, 'customise-continue');
      await tapKey(tester, 'customise-continue');
      await tapKey(tester, 'opt-0');
      for (var i = 0; i < 5; i++) {
        expect(tester.getRect(find.byKey(ValueKey('opt-$i'))).height, greaterThanOrEqualTo(48));
      }
      expect(find.text('Add to order'), findsOneWidget);
      await tapKey(tester, 'customise-continue');
      expect(flow.screen, KScreen.menu);
      expect(flow.cart.count, 1);
      final names = flow.cart.lines.single.options.map((o) => o.en).toList();
      expect(names, containsAll(['Large', 'None', 'Pearls']));
    });

    testWidgets('"Continue" looks inactive until a size is picked, and the card button while the payment runs', (tester) async {
      // An active button is drawn as is; an inactive one through an Opacity.
      double opacityOf(String key) {
        final o = find.descendant(of: find.byKey(ValueKey(key)), matching: find.byType(Opacity));
        return o.evaluate().isEmpty ? 1 : tester.widget<Opacity>(o.first).opacity;
      }

      final flow = await phoneKiosk(tester, preset: Preset.cafe, edits: {'hardware.payment.enabled': true});
      await tapKey(tester, 'type-dineIn');
      await tapKey(tester, 'add-${cafeDrinks.first.id}');
      expect(opacityOf('customise-continue'), lessThan(1));
      await tapKey(tester, 'opt-0');
      expect(opacityOf('customise-continue'), 1);
      for (var i = 0; i < 6 && flow.screen == KScreen.customise; i++) {
        await tapKey(tester, 'customise-continue');
      }
      await tapKey(tester, 'review-order');
      await tapKey(tester, 'checkout');
      await tapKey(tester, 'pay-now');
      expect(opacityOf('demo-card'), 1);
      await tester.tap(find.byKey(const ValueKey('demo-card')));
      await tester.pump();
      expect(flow.pay, PayStage.processing);
      expect(opacityOf('demo-card'), lessThan(1));
      await tester.pump(const Duration(seconds: 3));
    });

    testWidgets('close from any step leaves the cart as it was', (tester) async {
      final flow = await phoneKiosk(tester, preset: Preset.cafe);
      await tapKey(tester, 'type-dineIn');
      await tapKey(tester, 'cat-4');
      await tester.pump(const Duration(milliseconds: 400));
      await tapKey(tester, 'add-${cafeDrinks.last.id}');
      await tapKey(tester, 'opt-0');
      await tapKey(tester, 'customise-continue');
      await tapKey(tester, 'customise-close');
      expect(flow.screen, KScreen.menu);
      expect(flow.cart.isEmpty, isTrue);
    });
  });

  group('the kiosk status', () {
    for (final preset in const [Preset.restaurant, Preset.cafe]) {
      for (final english in const [true, false]) {
        testWidgets('360, $preset, ${english ? 'EN' : 'AR'}: fits, taps are 48, sign-in and back work', (tester) async {
          final flow = await showKiosk(tester, preset);
          tester.view.physicalSize = const Size(360, 780);
          flow.setLanguage(english);
          flow.openStatusByGesture();
          await tester.pump();
          expect(tester.takeException(), isNull);
          expect(find.byKey(const ValueKey('status-design')), findsOneWidget);
          for (final k in ['status-sign-in', 'status-back']) {
            expect(tester.getRect(find.byKey(ValueKey(k))).height, greaterThanOrEqualTo(48), reason: k);
          }
          await tapKey(tester, 'status-sign-in');
          expect(flow.screen, KScreen.staffPin);
          flow.openStatusByGesture();
          await tester.pump();
          await tapKey(tester, 'status-back');
          expect(flow.screen, KScreen.welcome);
        });
      }
    }
  });
}
