// A phone held sideways: the phone screens on a landscape canvas (kFrameFor),
// walked end to end the way a guest would, by touch only: every target is
// reached by dragging its list and tapped where it is drawn, and every sheet's
// main button is on the screen without scrolling.
//
// KIOSK_SHOTS=<folder> with --update-goldens saves a numbered picture of each
// step of the 844×390 walks there (not compared, not committed).

import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/payment/payment_device.dart';
import 'package:kiosk_app/screens/kiosk_layout.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';

import 'goldens/golden_fonts.dart';
import 'goldens/golden_support.dart';
import 'support/visible.dart';

const windows = [Size(844, 390), Size(740, 360), Size(932, 430)];

/// A reader that answers at once: declined while [decline], else approved.
class _Reader implements PaymentDevice {
  bool decline = false;
  @override
  String get provider => 'terminal-a';
  @override
  Future<PaymentResult> pay(int amount) async => decline ? PaymentResult.declined : PaymentResult.approved;
  @override
  void cancel() {}
}

Finder key(String k) => find.byKey(ValueKey(k));

/// The scrolling list [target] is in (the nearest one).
Finder listOf(Finder target) => find.ancestor(of: target, matching: find.byType(Scrollable)).first;

/// Drags the list [target] is in (finger up: the list moves on) until [target] is touchable.
Future<void> scrollTo(WidgetTester tester, String target, {Finder? list}) async {
  final f = key(target);
  await dragUntilVisible(tester, list ?? listOf(f), f, const Offset(0, -120));
}

/// The menu list's end: its last item comes up from below.
Future<void> scrollMenuTo(WidgetTester tester, String target) =>
    dragUntilVisible(tester, key('phone-menu-list'), key(target), const Offset(0, -150), maxDrags: 60);

/// The highest choice index built in the drink steps' list (-1: none).
int builtOptions() {
  var hi = -1;
  for (final e
      in find.byWidgetPredicate((w) => w.key is ValueKey<String> && (w.key! as ValueKey<String>).value.startsWith('opt-')).evaluate()) {
    final i = int.parse((e.widget.key! as ValueKey<String>).value.substring(4));
    if (i > hi) hi = i;
  }
  return hi;
}

void main() {
  setUpAll(loadGoldenFonts);
  final shots = Platform.environment['KIOSK_SHOTS'];

  for (final preset in const [Preset.restaurant, Preset.cafe]) {
    for (final english in const [true, false]) {
      for (final window in windows) {
        final name = '$preset, ${english ? 'EN' : 'AR'}, ${window.width.toInt()}×${window.height.toInt()}';
        testWidgets('$name: an order end to end by touch only', (tester) async {
          final reader = _Reader();
          final choose = choosePaymentDevice;
          addTearDown(() => choosePaymentDevice = choose);
          choosePaymentDevice = (provider, {required android}) => reader;

          final flow = await stillKiosk(tester, preset, window: window);
          flow.setLanguage(english);
          await settle(tester);
          expect(kFrameFor(window).phoneLandscape, isTrue);
          expect(flow.tableOrdering, isTrue);

          var step = 0;
          Future<void> shot(String what) async {
            expect(tester.takeException(), isNull, reason: '$name: $what');
            if (shots == null || window != windows.first) return;
            step++;
            final file = '$shots/${preset}_${english ? 'en' : 'ar'}/${step.toString().padLeft(2, '0')}-$what.png';
            await expectLater(find.byType(KioskShell), matchesGoldenFile(Uri.file(file)));
          }

          // The welcome, and the staff PIN card over it. The footer (the language switch and
          // "Staff (demo)") stays under the scrolling part: touchable without a drag.
          await shot('welcome');
          expectTouchable(tester, key(english ? 'lang-ar' : 'lang-en'), reason: '$name: language switch');
          if (find.byKey(const ValueKey('staff-button')).evaluate().isNotEmpty) {
            await tapVisible(tester, key('staff-button'));
            expect(flow.screen, KScreen.staffPin);
            for (final k in ['pin-1', 'pin-✓', 'pin-cancel']) {
              expectTouchable(tester, key(k), reason: '$name: PIN $k');
            }
            await shot('staff-pin');
            await tapVisible(tester, key('pin-cancel'));
            expect(flow.screen, KScreen.welcome);
          }
          await scrollTo(tester, 'type-dineIn');
          await tapVisible(tester, key('type-dineIn'));
          expect(flow.screen, KScreen.menu);
          await shot('menu');

          if (preset == Preset.restaurant) {
            // The last item on the menu: its add-ons sheet opens.
            final last = productsIn(restaurantCategories.length - 1).last;
            await scrollMenuTo(tester, 'add-${last.id}');
            await shot('menu-end');
            await tapVisible(tester, key('add-${last.id}'));
            expect(flow.addOnsOpen, isTrue);
            expectTouchable(tester, key('addons-add'), reason: '$name: add-ons main button');
            expectTouchable(tester, key('addons-skip'), reason: '$name: add-ons skip');
            await shot('addons');
            await scrollTo(tester, 'addon-${restaurantAddOnIds.last}', list: key('addons-list'));
            await tapVisible(tester, key('addon-${restaurantAddOnIds.last}'));
            expect(flow.addOnsPicked, {restaurantAddOnIds.last});
            await shot('addons-picked');
            await tapVisible(tester, key('addons-add'));
            expect((flow.addOnsOpen, flow.cart.count), (false, 2));
          } else {
            // The last drink on the menu, through its steps: the last choice of each.
            final last = cafeDrinks.where((d) => d.category == cafeCategories.length - 1).last;
            await scrollMenuTo(tester, 'add-${last.id}');
            await shot('menu-end');
            await tapVisible(tester, key('add-${last.id}'));
            expect(flow.screen, KScreen.customise);
            for (var i = 0; flow.screen == KScreen.customise; i++) {
              expect(i, lessThan(8), reason: 'the steps end');
              expectTouchable(tester, key('customise-continue'), reason: '$name: step ${i + 1} Continue');
              // The choices are built as they come into view: drag on until the last one is.
              var last = -1;
              for (var hi = builtOptions(); hi > last; hi = builtOptions()) {
                last = hi;
                await scrollTo(tester, 'opt-$hi', list: key('customise-list'));
              }
              if (last >= 0) await tapVisible(tester, key('opt-$last'));
              await shot('step-${i + 1}');
              await tapVisible(tester, key('customise-continue'));
            }
            expect((flow.screen, flow.cart.count), (KScreen.menu, 1));
          }

          // "Cancel order" on the pinned bar asks; keeping the order closes the sheet.
          await tapVisible(tester, key('cancel-order'));
          expect(flow.cancelAsked, isTrue);
          expectTouchable(tester, key('keep-ordering'), reason: '$name: cancel sheet main button');
          expectTouchable(tester, key('cancel-confirm'), reason: '$name: cancel sheet link');
          await shot('cancel');
          await tapVisible(tester, key('keep-ordering'));
          expect(flow.cancelAsked, isFalse);

          // The cart: the last line's +, then checkout.
          await tapVisible(tester, key('review-order'));
          expect(flow.screen, KScreen.cart);
          expectTouchable(tester, key('checkout'), reason: '$name: checkout');
          await shot('cart');
          final lastLine = flow.cart.lines.length - 1;
          final before = flow.cart.count;
          await scrollTo(tester, 'plus-$lastLine', list: key('cart-lines'));
          await tapVisible(tester, key('plus-$lastLine'));
          expect(flow.cart.count, before + 1);
          await tapVisible(tester, key('checkout'));
          expect(flow.screen, KScreen.payment);

          // Payment: the card sheet cancels; declined, then tried again and paid.
          expectTouchable(tester, key('pay-now'), reason: '$name: pay now');
          await shot('payment');
          await tapVisible(tester, key('pay-now'));
          expect(flow.pay, PayStage.presenting);
          expectTouchable(tester, key('demo-card'), reason: '$name: card sheet main button');
          await shot('card');
          await tapVisible(tester, key('pay-cancel'));
          expect(flow.pay, PayStage.page);
          await tapVisible(tester, key('pay-now'));
          reader.decline = true;
          await tapVisible(tester, key('demo-card'));
          expect(flow.pay, PayStage.failed);
          expectTouchable(tester, key('pay-retry'), reason: '$name: declined main button');
          expectTouchable(tester, key('pay-back-to-order'), reason: '$name: declined link');
          await shot('declined');
          await tapVisible(tester, key('pay-retry'));
          expect(flow.pay, PayStage.presenting);
          reader.decline = false;
          await tapVisible(tester, key('demo-card'));
          expect(flow.screen, KScreen.confirmation);
          await shot('confirmation');

          // The confirmation: the receipt, then its last button.
          await scrollTo(tester, 'show-receipt');
          await tapVisible(tester, key('show-receipt'));
          expect(flow.receiptOpen, isTrue);
          expectTouchable(tester, key('receipt-close'), reason: '$name: receipt close');
          await shot('receipt');
          await tapVisible(tester, key('receipt-close'));
          await scrollTo(tester, 'finish');
          await tapVisible(tester, key('finish'));
          expect(flow.screen, KScreen.welcome);
          expect(tester.takeException(), isNull);
        });
      }
    }
  }

  for (final preset in const [Preset.restaurant, Preset.cafe]) {
    for (final english in const [true, false]) {
      testWidgets('$preset, ${english ? 'EN' : 'AR'}, 740×360: the staff screens draw without overflowing', (tester) async {
        final flow = await stillKiosk(tester, preset, window: windows[1]);
        flow.setLanguage(english);
        for (final s in const [KScreen.staffMenu, KScreen.status, KScreen.loadDesign, KScreen.builtIns, KScreen.changePin]) {
          flow.openStaff(s);
          await settle(tester);
          expect(tester.takeException(), isNull, reason: '$s');
        }
      });
    }
  }
}
