import 'dart:convert';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/app.dart';
import 'package:kiosk_app/design/design_source.dart';
import 'package:kiosk_app/design/json_path.dart';
import 'package:kiosk_app/payment/payment_device.dart';
import 'package:kiosk_app/screens/common/receipt_preview.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';
import 'package:kiosk_app/widgets/kiosk_widgets.dart';

final _catalog = File('assets/catalog.json').readAsStringSync();

/// The kiosk on a 1080×1920 window, showing a built-in design.
Future<MemoryStore> _start(WidgetTester tester, String preset) async {
  tester.view.physicalSize = const Size(1080, 1920);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final store = MemoryStore()..files[KioskSettings.fileName] = jsonEncode({'design': 'builtin:$preset'});
  await tester.pumpWidget(KioskApp(store: store, catalogJson: _catalog, onlineFonts: false));
  for (var i = 0; i < 10 && find.byType(KioskShell).evaluate().isEmpty; i++) {
    await tester.pump(const Duration(milliseconds: 20));
  }
  expect(find.byType(KioskShell), findsOneWidget);
  return store;
}

Future<void> _tap(WidgetTester tester, String key) async {
  final f = find.byKey(ValueKey(key));
  expect(f, findsOneWidget, reason: 'tap target $key');
  await tester.tap(f);
  // A frame for the change, the screen's fade, and a frame to drop the old screen.
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
  await tester.pump();
}

/// Changes a setting of the design shown (the next screen drawn reads it).
void _set(WidgetTester tester, String path, Object? value) =>
    setPath(tester.widget<KioskShell>(find.byType(KioskShell)).flow.design.config, path, value);

/// The restaurant's way to the payment page, with one burger.
Future<void> _toPayment(WidgetTester tester) async {
  for (final k in ['type-takeAway', 'tile-classic', 'addons-skip', 'review-order', 'checkout']) {
    await _tap(tester, k);
  }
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

/// Stops the kiosk (its timers) at the end of a test.
Future<void> _stop(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox());
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  testWidgets('restaurant: welcome → menu → add-ons → cart → payment → confirmation → welcome', (tester) async {
    final store = await _start(tester, 'demo');
    expect(find.text('Where are you eating today?'), findsOneWidget);

    await _tap(tester, 'type-dineIn');
    expect(find.text('Burgers'), findsWidgets);
    expect(find.text('Classic burger'), findsOneWidget);

    await _tap(tester, 'tile-classic');
    expect(find.text('Complete your order?'), findsOneWidget);
    await _tap(tester, 'addon-fries');
    await _tap(tester, 'addons-add');
    expect(find.text('Complete your order?'), findsNothing);

    await _tap(tester, 'review-order');
    expect(find.text('My Order'), findsOneWidget);
    expect(find.text('2 items'), findsOneWidget);
    await _tap(tester, 'plus-0');
    expect(find.text('3 items'), findsOneWidget);

    await _tap(tester, 'checkout');
    expect(find.text('Pay now'), findsOneWidget);
    await _tap(tester, 'pay-now');
    expect(find.text('Paying…'), findsOneWidget);
    expect(find.text('Present your card on the reader'), findsOneWidget);
    // Cancel goes back to the payment page, and paying starts again from there.
    await _tap(tester, 'pay-cancel');
    expect(find.text('Paying…'), findsNothing);
    await _tap(tester, 'pay-now');
    expect(find.text('Pay with the demo card'), findsOneWidget);

    await _tap(tester, 'demo-card');
    expect(find.text('Completing the payment…'), findsOneWidget);
    await tester.pump(const Duration(seconds: 2));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Order confirmed'), findsOneWidget);
    expect(find.text('A-001'), findsWidgets);

    // The printer prints "always": the receipt shows on the screen.
    expect(find.byType(ReceiptPaper), findsOneWidget);
    expect(find.text('TOTAL INCL. VAT'), findsOneWidget);
    await _tap(tester, 'receipt-close');
    expect(find.byType(ReceiptPaper), findsNothing);
    expect(jsonDecode(store.files[KioskSettings.fileName]!)['lastOrder'], 1);

    // Back to the start after the confirmation's seconds.
    for (var i = 0; i < 11; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Where are you eating today?'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('café: welcome → menu → size, sugar, ice, extras → cart → payment → confirmation', (tester) async {
    await _start(tester, 'cafe');
    expect(find.text('اختر طريقة الاستلام للبدء'), findsOneWidget);
    await _tap(tester, 'lang-en');
    expect(find.text('Touch an option to begin'), findsOneWidget);

    await _tap(tester, 'type-takeAway');
    expect(find.text('Brown Sugar Milk Tea with Pearls'), findsOneWidget);

    // Each drink with its own picture.
    for (final art in ['🧋', '🍮', '🥜', '🍠', '🍵']) {
      expect(find.byWidgetPredicate((w) => w is Emoji && w.art == art), findsWidgets, reason: art);
    }
    await _tap(tester, 'tile-brown-sugar');
    expect(find.text('Choose your size'), findsWidgets);
    expect(find.text('Choose an option to continue'), findsOneWidget);
    await _tap(tester, 'opt-1');
    expect(find.text('Choose an option to continue'), findsNothing);
    await _tap(tester, 'customise-continue');
    expect(find.text('Step 2 of 4'), findsOneWidget);
    await _tap(tester, 'customise-continue');
    expect(find.text('Step 3 of 4'), findsOneWidget);
    await _tap(tester, 'customise-continue');
    expect(find.text('Add extras'), findsWidgets);
    await _tap(tester, 'opt-0');
    expect(
      find.descendant(
        of: find.byKey(const ValueKey('customise-continue')),
        matching: find.byWidgetPredicate((w) => w is Money && w.amount == 3200),
      ),
      findsOneWidget,
    );
    await _tap(tester, 'customise-continue');

    await _tap(tester, 'review-order');
    expect(find.text('Your order (1)'), findsOneWidget);
    expect(find.text('Large · Full · Normal ice · Pearls'), findsOneWidget);
    await _tap(tester, 'checkout');
    expect(find.text('Amount due'), findsOneWidget);
    await _tap(tester, 'pay-now');
    await _tap(tester, 'demo-card');
    await tester.pump(const Duration(seconds: 2));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Order confirmed'), findsOneWidget);
    expect(find.text('A-001'), findsWidgets);
    await _tap(tester, 'receipt-close');
    await _tap(tester, 'finish');
    expect(find.text('Touch an option to begin'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('demo payment: the time runs out, "payment not completed", back to the order', (tester) async {
    await _start(tester, 'demo');
    await _tap(tester, 'type-takeAway');
    await _tap(tester, 'tile-classic');
    await _tap(tester, 'addons-skip');
    await _tap(tester, 'review-order');
    await _tap(tester, 'checkout');
    await _tap(tester, 'pay-now');
    for (var i = 0; i < 60; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(find.text('Payment not completed'), findsOneWidget);
    await _tap(tester, 'pay-retry');
    expect(find.text('Paying…'), findsOneWidget);
    for (var i = 0; i < 60; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    await _tap(tester, 'pay-back-to-order');
    expect(find.text('My Order'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('"Still there?" after the idle seconds, then back to the welcome screen', (tester) async {
    await _start(tester, 'demo');
    await _tap(tester, 'type-dineIn');
    await _tap(tester, 'tile-chicken');
    await _tap(tester, 'addons-skip');
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(find.text('Still there?'), findsOneWidget);
    await _tap(tester, 'idle-continue');
    expect(find.text('Still there?'), findsNothing);
    for (var i = 0; i < 41; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Where are you eating today?'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('staff: 5 wrong PINs lock the pad, with the time left shown', (tester) async {
    await _start(tester, 'demo');
    await _tap(tester, 'staff-button');
    for (var i = 0; i < 5; i++) {
      for (final k in ['9', '9', '9', '9', '✓']) {
        await _tap(tester, 'pin-$k');
      }
    }
    expect(find.text('Too many wrong PINs. Try again in 30 s'), findsOneWidget);
    expect(find.text('Wrong PIN'), findsNothing);
    for (final k in ['1', '2', '3', '4', '✓']) {
      await _tap(tester, 'pin-$k');
    }
    expect(find.text('Staff sign-in'), findsOneWidget, reason: 'locked: the right PIN does nothing');
    // The taps took part of the first second: the time left counts down from there, each second.
    int left() => int.parse(RegExp(r'in (\d+) s').firstMatch(tester.widget<Text>(find.textContaining('Too many')).data!)!.group(1)!);
    final before = left();
    await tester.pump(const Duration(seconds: 1));
    expect(left(), before - 1);
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(find.byKey(const ValueKey('pin-locked')), findsNothing);
    for (final k in ['1', '2', '3', '4', '✓']) {
      await _tap(tester, 'pin-$k');
    }
    expect(find.text('Staff menu'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('staff: PIN, kiosk status, a built-in design', (tester) async {
    final store = await _start(tester, 'demo');
    await _tap(tester, 'staff-button');
    expect(find.text('Staff sign-in'), findsOneWidget);
    for (final k in ['9', '9', '9', '9', '✓']) {
      await _tap(tester, 'pin-$k');
    }
    expect(find.text('Wrong PIN'), findsOneWidget);
    for (final k in ['1', '2', '3', '4', '✓']) {
      await _tap(tester, 'pin-$k');
    }
    expect(find.text('Staff menu'), findsOneWidget);

    await _tap(tester, 'menu-status');
    expect(find.text('Kiosk status'), findsOneWidget);
    expect(find.text('Printer'), findsOneWidget);
    await _tap(tester, 'status-back');

    await _tap(tester, 'menu-builtin');
    await _tap(tester, 'builtin-cafe');
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('اختر طريقة الاستلام للبدء'), findsOneWidget);
    expect(jsonDecode(store.files[KioskSettings.fileName]!)['design'], 'builtin:cafe');
    await _stop(tester);
  });

  testWidgets('a long press on the logo opens the kiosk status', (tester) async {
    await _start(tester, 'demo');
    await tester.longPress(find.byKey(const ValueKey('logo')));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Kiosk status'), findsOneWidget);
    await _tap(tester, 'status-back');
    expect(find.text('Where are you eating today?'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('payment device off: no card, the order goes to the cashier', (tester) async {
    await _start(tester, 'demo');
    _set(tester, 'hardware.payment.enabled', false);
    await _toPayment(tester);
    expect(find.text('Card'), findsNothing);
    expect(find.text('Pay at the cashier'), findsNWidgets(2));
    await _tap(tester, 'pay-now');
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Order confirmed'), findsOneWidget);
    expect(find.textContaining('at the cashier'), findsWidgets);
    expect(find.textContaining('Card (demo)'), findsNothing);
    await _stop(tester);
  });

  testWidgets('the card line follows the provider; the built-in reader needs Android', (tester) async {
    final android = runsOnAndroid;
    addTearDown(() => runsOnAndroid = android);
    runsOnAndroid = () => true;
    await _start(tester, 'demo');
    await _toPayment(tester);
    expect(find.text('Hold your card to the payment device'), findsOneWidget);
    await _tap(tester, 'pay-back');
    _set(tester, 'hardware.payment.provider', 'built-in-reader');
    await _tap(tester, 'checkout');
    expect(find.text('Hold your card to the kiosk'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('the built-in reader off Android: the cashier only, and the status says why', (tester) async {
    final android = runsOnAndroid;
    addTearDown(() => runsOnAndroid = android);
    runsOnAndroid = () => false;
    await _start(tester, 'demo');
    _set(tester, 'hardware.payment.provider', 'built-in-reader');
    _set(tester, 'supervisorScreens.sections.payment', true);
    await tester.longPress(find.byKey(const ValueKey('logo')));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('The built-in card reader runs on Android only · customers pay at the cashier'), findsOneWidget);
    await _tap(tester, 'status-back');
    await _toPayment(tester);
    expect(find.text('Card'), findsNothing);
    expect(find.text('Pay at the cashier'), findsNWidgets(2));
    await _stop(tester);
  });

  testWidgets('a declined card: "payment not completed"', (tester) async {
    final choose = choosePaymentDevice;
    addTearDown(() => choosePaymentDevice = choose);
    choosePaymentDevice = (provider, {required android}) => _Declining();
    await _start(tester, 'demo');
    await _toPayment(tester);
    await _tap(tester, 'pay-now');
    await _tap(tester, 'demo-card');
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Payment not completed'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('café, payment device off: the cashier, and the method says so', (tester) async {
    await _start(tester, 'cafe');
    _set(tester, 'hardware.payment.enabled', false);
    for (final k in [
      'lang-en',
      'type-takeAway',
      'tile-brown-sugar',
      'opt-1',
      'customise-continue',
      'customise-continue',
      'customise-continue',
      'customise-continue',
      'review-order',
      'checkout',
    ]) {
      await _tap(tester, k);
    }
    expect(find.text('Card'), findsNothing);
    expect(find.text('Pay at the cashier'), findsNWidgets(2));
    await _tap(tester, 'pay-now');
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Order confirmed'), findsOneWidget);
    expect(find.text('At the cashier'), findsOneWidget);
    expect(find.text('Due'), findsOneWidget);
    await _stop(tester);
  });

  Finder emoji(String art) => find.byWidgetPredicate((w) => w is Emoji && w.art == art);

  testWidgets('device settings: sensor, camera, scanner and status light change the kiosk', (tester) async {
    await _start(tester, 'demo');
    expect(emoji('👋'), findsOneWidget);
    expect(emoji('📷'), findsNothing);
    _set(tester, 'hardware.presenceSensor.enabled', false);
    _set(tester, 'hardware.camera.enabled', true);
    _set(tester, 'hardware.scanner.enabled', false);
    _set(tester, 'hardware.statusLed.enabled', false);
    await tester.longPress(find.byKey(const ValueKey('logo')));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Disabled'), findsNWidgets(3));
    expect(find.textContaining('On in the design'), findsOneWidget);
    expect(find.text('Card terminal A · demo payment'), findsOneWidget);
    await _tap(tester, 'status-back');
    expect(emoji('👋'), findsNothing);
    expect(emoji('📷'), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('printer on request: no receipt until the customer asks', (tester) async {
    await _start(tester, 'demo');
    _set(tester, 'hardware.printer.autoPrint', 'onRequest');
    await _tap(tester, 'type-takeAway');
    expect(find.text('Scan'), findsNothing); // no card that does nothing
    for (final k in ['tile-classic', 'addons-skip', 'review-order', 'checkout', 'pay-now', 'demo-card']) {
      await _tap(tester, k);
    }
    await tester.pump(const Duration(seconds: 2));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Order confirmed'), findsOneWidget);
    expect(find.byType(ReceiptPaper), findsNothing);
    await _tap(tester, 'print-receipt');
    expect(find.byType(ReceiptPaper), findsOneWidget);
    await _stop(tester);
  });

  testWidgets('printer off: the confirmation says there is no printer', (tester) async {
    await _start(tester, 'demo');
    _set(tester, 'hardware.printer.enabled', false);
    for (final k in ['type-takeAway', 'tile-classic', 'addons-skip', 'review-order', 'checkout', 'pay-now', 'demo-card']) {
      await _tap(tester, k);
    }
    await tester.pump(const Duration(seconds: 2));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.byType(ReceiptPaper), findsNothing);
    expect(find.textContaining('This kiosk has no printer'), findsOneWidget);
    await _stop(tester);
  });
}
