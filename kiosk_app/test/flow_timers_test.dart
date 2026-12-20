// What the kiosk's countdowns do today, to the second, before the flow is split up:
// the idle watch and "Still there?", the language reset, the add-ons pop-up, the
// payment wait, the confirmation, the staff screens' time-out and the log.
// The numbers are the catalog's defaults; flow_limits_test.dart pins the limits.

import 'package:flutter/widgets.dart' show Locale;
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';

import 'support/flow_harness.dart';

/// The restaurant's way to the menu with one burger in the cart (its add-ons pop-up closed).
Future<KioskFlow> withBurger() async {
  final flow = await startFlow();
  flow.start(OrderType.takeAway);
  flow.addProduct(productById('classic'));
  flow.skipAddOns();
  return flow;
}

void main() {
  testWidgets('a flow runs on the test clock and stops with its test', (tester) async {
    final flow = await startFlow();
    expect(flow.clock.value, 0);
    await seconds(tester, 3);
    expect(flow.clock.value, 3);
  });

  group('no touch while ordering', () {
    testWidgets('"Still there?" after 30 seconds, then the order is cleared 10 seconds later', (tester) async {
      final flow = await withBurger();
      await seconds(tester, 29);
      expect(flow.idleWarning, isFalse);
      await seconds(tester, 1);
      expect(flow.idleWarning, isTrue);
      expect(flow.idleLeft, 10);
      await seconds(tester, 9);
      expect((flow.screen, flow.idleLeft), (KScreen.menu, 1));
      await seconds(tester, 1);
      expect(flow.screen, KScreen.welcome);
      expect(flow.cart.isEmpty, isTrue);
      expect(flow.idleWarning, isFalse);
      expect(logText(flow).first, 'Order cleared after no touch');
    });

    testWidgets('a touch starts the 30 seconds again', (tester) async {
      final flow = await withBurger();
      await seconds(tester, 29);
      flow.touch();
      await seconds(tester, 29);
      expect(flow.idleWarning, isFalse);
      await seconds(tester, 1);
      expect(flow.idleWarning, isTrue);
    });

    testWidgets('"I\'m still ordering" keeps the order and starts the 30 seconds again', (tester) async {
      final flow = await withBurger();
      await seconds(tester, 35);
      flow.stillHere();
      expect(flow.idleWarning, isFalse);
      await seconds(tester, 29);
      expect((flow.idleWarning, flow.screen, flow.cart.count), (false, KScreen.menu, 1));
      await seconds(tester, 1);
      expect(flow.idleWarning, isTrue);
    });

    testWidgets('while "Still there?" shows, the other countdowns wait', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.takeAway);
      flow.addProduct(productById('classic')); // the add-ons pop-up: 15 seconds
      await seconds(tester, 10);
      flow.toggleAddOn('fries'); // a choice starts its 15 seconds again, but is not a touch
      await seconds(tester, 10);
      flow.toggleAddOn('fries');
      await seconds(tester, 10);
      expect((flow.idleWarning, flow.addOnsOpen, flow.addOnsLeft), (true, true, 5));
      await seconds(tester, 5);
      expect((flow.addOnsOpen, flow.addOnsLeft, flow.idleLeft), (true, 5, 5));
    });
  });

  testWidgets('not watched: the welcome screen, the card being read, and the confirmation', (tester) async {
    final welcome = await startFlow();
    await seconds(tester, 60);
    expect(welcome.idleWarning, isFalse);

    final presenting = await withBurger();
    presenting.checkout();
    presenting.payNow();
    await seconds(tester, 40);
    expect((presenting.idleWarning, presenting.pay), (false, PayStage.presenting));

    final confirmed = await withBurger();
    confirmed.checkout();
    confirmed.payAtCashier(); // the receipt opens by itself: the confirmation lingers 90 seconds
    await seconds(tester, 60);
    expect((confirmed.idleWarning, confirmed.screen), (false, KScreen.confirmation));
  });

  testWidgets('the payment page and a failed payment are watched', (tester) async {
    final page = await withBurger();
    page.checkout();
    await seconds(tester, 30);
    expect(page.idleWarning, isTrue);

    final failed = await withBurger();
    failed.checkout();
    failed.payNow();
    await seconds(tester, 60); // the card is never presented
    expect(failed.pay, PayStage.failed);
    await seconds(tester, 29);
    expect(failed.idleWarning, isFalse);
    await seconds(tester, 1);
    expect(failed.idleWarning, isTrue);
  });

  testWidgets('the cart and a drink being chosen are watched', (tester) async {
    final cart = await withBurger();
    cart.openCart();
    await seconds(tester, 30);
    expect((cart.screen, cart.idleWarning), (KScreen.cart, true));

    final cafe = await startFlow(preset: Preset.cafe);
    cafe.start(OrderType.takeAway);
    cafe.openDrink(cafeDrinks.first);
    await seconds(tester, 30);
    expect((cafe.screen, cafe.idleWarning), (KScreen.customise, true));
  });

  group('the language', () {
    testWidgets('on the welcome screen, the other language goes back to the default after 45 seconds', (tester) async {
      final flow = await startFlow(); // the device is in English
      expect(flow.isEnglish, isTrue);
      flow.setLanguage(false);
      await seconds(tester, 44);
      expect(flow.isEnglish, isFalse);
      await seconds(tester, 1);
      expect(flow.isEnglish, isTrue);
    });

    testWidgets('each new customer starts in the default at once: after the idle clear and the confirmation', (tester) async {
      Future<KioskFlow> arabicOrder() async {
        final flow = await withBurger();
        flow.setLanguage(false);
        return flow;
      }

      final idle = await arabicOrder();
      await seconds(tester, 39);
      expect((idle.screen, idle.idleWarning, idle.isEnglish), (KScreen.menu, true, false), reason: 'still their order');
      await seconds(tester, 1);
      expect((idle.screen, idle.isEnglish), (KScreen.welcome, true), reason: 'the idle clear');

      final paid = await arabicOrder();
      paid.checkout();
      paid.payAtCashier();
      expect((paid.screen, paid.isEnglish), (KScreen.confirmation, false), reason: 'still their order');
      paid.closeReceipt();
      await seconds(tester, paid.confirmLeft);
      expect((paid.screen, paid.isEnglish), (KScreen.welcome, true), reason: 'the confirmation');
    });

    testWidgets("the guest's own Start over and Cancel order keep their language, until the welcome screen is left alone", (tester) async {
      final over = await withBurger();
      over.setLanguage(false);
      over.startOver();
      expect((over.screen, over.isEnglish, over.cart.isEmpty), (KScreen.welcome, false, true), reason: 'Start over');
      await seconds(tester, 44);
      expect(over.isEnglish, isFalse);
      await seconds(tester, 1);
      expect(over.isEnglish, isTrue, reason: '45 seconds alone on the welcome screen');

      final cancelled = await withBurger();
      cancelled.setLanguage(false);
      cancelled.askCancel();
      cancelled.cancelOrder();
      expect((cancelled.screen, cancelled.isEnglish, cancelled.cart.isEmpty), (KScreen.welcome, false, true), reason: 'Cancel order');
    });

    testWidgets('leaving the staff screens still returns to the starting language', (tester) async {
      final staff = await startFlow();
      staff.setLanguage(false);
      staff.openStaffPin();
      staff.closeStaff();
      expect((staff.screen, staff.isEnglish), (KScreen.welcome, true));
    });

    testWidgets('a phone at the table keeps its language from order to order', (tester) async {
      final flow = await withBurger();
      flow.tableOrdering = true;
      flow.setLanguage(false);
      flow.startOver();
      await seconds(tester, 60);
      expect((flow.screen, flow.isEnglish), (KScreen.welcome, false));
    });

    testWidgets('a device-language kiosk goes back to the language the device is in by then', (tester) async {
      final flow = await startFlow();
      flow.setLanguage(false);
      await seconds(tester, 45);
      expect(flow.isEnglish, isTrue);
      deviceLanguage(tester, const Locale('ar', 'EG'));
      await seconds(tester, 45);
      expect(flow.isEnglish, isFalse);
    });

    testWidgets('not while ordering, and not with one language', (tester) async {
      final ordering = await startFlow();
      ordering.setLanguage(false);
      ordering.start(OrderType.takeAway);
      await seconds(tester, 25);
      ordering.touch(); // or the idle clear would end the order
      await seconds(tester, 25);
      expect(ordering.isEnglish, isFalse);

      final one = await startFlow(
        edits: {
          'localization.languages': ['ar'],
        },
      );
      expect((one.isEnglish, one.canSwitchLanguage), (false, false));
      await seconds(tester, 60);
      expect(one.isEnglish, isFalse);
    });
  });

  group('the add-ons pop-up', () {
    testWidgets('a meal opens it for 15 seconds; a choice starts them again', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.takeAway);
      flow.addProduct(productById('classic'));
      expect((flow.addOnsOpen, flow.addOnsLeft), (true, 15));
      await seconds(tester, 10);
      flow.toggleAddOn('fries');
      expect(flow.addOnsLeft, 15);
      await seconds(tester, 14);
      expect(flow.addOnsOpen, isTrue);
      await seconds(tester, 1);
      expect(flow.addOnsOpen, isFalse);
      expect(flow.cart.count, 1, reason: 'a pop-up that times out adds nothing');
    });

    testWidgets('an add-on itself does not open it', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.takeAway);
      for (final id in restaurantAddOnIds) {
        flow.addProduct(productById(id));
      }
      expect(flow.addOnsOpen, isFalse);
    });
  });

  group('the payment wait', () {
    testWidgets('the card has 60 seconds; then "payment not completed"', (tester) async {
      final flow = await withBurger();
      flow.checkout();
      flow.payNow();
      expect((flow.pay, flow.payLeft), (PayStage.presenting, 60));
      await seconds(tester, 59);
      expect((flow.pay, flow.payLeft), (PayStage.presenting, 1));
      await seconds(tester, 1);
      expect((flow.pay, flow.screen), (PayStage.failed, KScreen.payment));
      expect(logText(flow).first, 'Demo payment not completed (time ran out)');
    });

    testWidgets('the demo reader approves 2 seconds after the card', (tester) async {
      final flow = await withBurger();
      flow.checkout();
      flow.payNow();
      flow.presentCard();
      expect(flow.pay, PayStage.processing);
      await tester.pump(const Duration(milliseconds: 1999));
      expect(flow.screen, KScreen.payment);
      await tester.pump(const Duration(milliseconds: 1));
      expect(flow.screen, KScreen.confirmation);
    });
  });

  group('the confirmation', () {
    testWidgets('without the receipt on screen: back to the welcome screen after 10 seconds', (tester) async {
      final flow = await withBurger();
      setSetting(flow, 'hardware.printer.enabled', false);
      flow.checkout();
      flow.payAtCashier();
      expect((flow.screen, flow.receiptOpen, flow.confirmLeft), (KScreen.confirmation, false, 10));
      await seconds(tester, 9);
      expect(flow.screen, KScreen.confirmation);
      await seconds(tester, 1);
      expect(flow.screen, KScreen.welcome);
    });

    testWidgets('with the receipt on screen (printed always): it lingers 90 seconds', (tester) async {
      final flow = await withBurger();
      flow.checkout();
      flow.payAtCashier();
      expect(flow.receiptOpen, isTrue);
      await seconds(tester, 89);
      expect(flow.screen, KScreen.confirmation);
      await seconds(tester, 1);
      expect(flow.screen, KScreen.welcome);
    });

    testWidgets('closing the receipt picks the 10 seconds up where they stood (they wait while it is open)', (tester) async {
      final flow = await withBurger();
      flow.checkout();
      flow.payAtCashier();
      await seconds(tester, 30);
      flow.closeReceipt();
      expect(flow.confirmLeft, 10);
      await seconds(tester, 10);
      expect(flow.screen, KScreen.welcome);
    });

    testWidgets('a receipt opened by hand counts from the confirmation\'s start', (tester) async {
      final flow = await withBurger();
      setSetting(flow, 'hardware.printer.autoPrint', 'onRequest');
      flow.checkout();
      flow.payAtCashier();
      expect(flow.receiptOpen, isFalse);
      await seconds(tester, 5);
      flow.showReceipt();
      await seconds(tester, 84);
      expect(flow.screen, KScreen.confirmation);
      await seconds(tester, 1);
      expect(flow.screen, KScreen.welcome);
    });
  });

  group('the staff screens', () {
    testWidgets('go back to the welcome screen after 120 seconds without a touch', (tester) async {
      final flow = await startFlow();
      flow.openStaffPin();
      await seconds(tester, 119);
      expect(flow.screen, KScreen.staffPin);
      await seconds(tester, 1);
      expect(flow.screen, KScreen.welcome);
    });

    testWidgets('a touch starts the 120 seconds again, on every staff screen', (tester) async {
      final flow = await startFlow();
      for (final s in staffScreens) {
        flow.openStaff(s);
        await seconds(tester, 100);
        flow.touch();
        await seconds(tester, 119);
        expect(flow.screen, s);
        await seconds(tester, 1);
        expect(flow.screen, KScreen.welcome, reason: '$s');
      }
    });
  });

  group('the staff PIN', () {
    void enter(KioskFlow flow, String pin) {
      for (final k in [...pin.split(''), '✓']) {
        flow.pinKey(k);
      }
    }

    testWidgets('5 wrong PINs lock the pad for 30 seconds, even the right PIN; each later wrong one doubles it', (tester) async {
      final flow = await startFlow();
      flow.openStaffPin();
      for (var i = 0; i < 4; i++) {
        enter(flow, '0000');
      }
      expect((flow.pinWrong, flow.pinLockLeft), (true, 0));
      enter(flow, '0000');
      expect(flow.pinLockLeft, 30);

      // Locked: no key counts, the right PIN included, and leaving the screen keeps the lock.
      enter(flow, flow.settings.pin);
      expect((flow.screen, flow.pinEntry), (KScreen.staffPin, ''));
      flow.closeStaff();
      flow.openStaffPin();
      await seconds(tester, 29);
      expect(flow.pinLockLeft, 1);
      enter(flow, flow.settings.pin);
      expect(flow.screen, KScreen.staffPin);
      await seconds(tester, 1);
      expect(flow.pinLockLeft, 0);

      // One more wrong PIN: 60 seconds.
      enter(flow, '0000');
      expect(flow.pinLockLeft, 60);
      await seconds(tester, 60);

      // The right PIN signs in and clears the count: 4 wrong ones then lock nothing.
      enter(flow, flow.settings.pin);
      expect(flow.screen, KScreen.staffMenu);
      flow.closeStaff();
      flow.openStaffPin();
      for (var i = 0; i < 4; i++) {
        enter(flow, '0000');
      }
      expect(flow.pinLockLeft, 0);
      expect(logText(flow), contains('Staff PIN locked for 60 s after 6 wrong PINs'));
    });
  });

  group('the log', () {
    testWidgets('newest first, each line with its time', (tester) async {
      final flow = await startFlow();
      flow.openStatusByGesture();
      flow.pinKey('1');
      await flow.changePin('1234');
      expect(logText(flow).take(2), ['Staff PIN changed', 'Kiosk status opened from the logo']);
      expect(flow.log.first, matches(RegExp(r'^\d\d:\d\d:\d\d  Staff PIN changed$')));
    });

    testWidgets('keeps the last 40 lines', (tester) async {
      final flow = await startFlow();
      for (var i = 0; i < 45; i++) {
        flow.openStatusByGesture();
      }
      expect(flow.log, hasLength(40));
    });
  });
}
