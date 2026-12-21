// What the kiosk's payment does today, before it moves out of the flow: its stages, the
// reader's answers, an answer that comes too late, the payment device per design, the
// cashier when there is no card, the order numbers and what the log says (with "SAR").

import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/payment/payment_device.dart';

import 'support/flow_harness.dart';

/// A reader the test answers for: each payment waits until the test says how it ended.
class _Reader implements PaymentDevice {
  _Reader([this.provider = 'terminal-a']);
  @override
  final String provider;
  final List<Completer<PaymentResult>> jobs = [];
  final List<int> amounts = [];
  int cancels = 0;

  @override
  Future<PaymentResult> pay(int amount) {
    amounts.add(amount);
    jobs.add(Completer());
    return jobs.last.future;
  }

  @override
  void cancel() => cancels++;
}

/// A reader that throws as soon as it is asked.
class _ThrowingReader implements PaymentDevice {
  @override
  String get provider => 'terminal-a';
  @override
  Future<PaymentResult> pay(int amount) => throw StateError('no reader');
  @override
  void cancel() {}
}

/// The kiosk uses [pick] to choose its readers in this test (put back afterwards).
void useReaders(PaymentDevice? Function(String provider, {required bool android}) pick, {bool android = false}) {
  final choose = choosePaymentDevice, onAndroid = runsOnAndroid;
  addTearDown(() {
    choosePaymentDevice = choose;
    runsOnAndroid = onAndroid;
  });
  choosePaymentDevice = pick;
  runsOnAndroid = () => android;
}

/// The restaurant's payment page with one classic burger (24.00).
Future<KioskFlow> atPayment({Map<String, Object?> edits = const {}}) async {
  final flow = await startFlow(edits: edits);
  flow.start(OrderType.takeAway);
  flow.addProduct(productById('classic'));
  flow.skipAddOns();
  flow.checkout();
  return flow;
}

void main() {
  testWidgets('page → card → reading → approved: the confirmation, with the order', (tester) async {
    final reader = _Reader();
    useReaders((p, {required android}) => reader);
    final flow = await atPayment();
    expect((flow.screen, flow.pay), (KScreen.payment, PayStage.page));
    flow.payNow();
    expect((flow.pay, flow.payLeft), (PayStage.presenting, 60));
    expect(logText(flow).first, 'Demo payment started (24.00 SAR)');
    flow.presentCard();
    expect(flow.pay, PayStage.processing);
    expect(reader.amounts, [2400]);
    reader.jobs.single.complete(PaymentResult.approved);
    await tester.pump();
    expect(flow.screen, KScreen.confirmation);
    final paid = flow.paid!;
    expect((paid.number, paid.total, paid.atCashier, paid.type, paid.lines.length), ('A-001', 2400, false, OrderType.takeAway, 1));
    expect(paid.vat, 313);
    expect(flow.cart.isEmpty, isTrue);
    expect(flow.pay, PayStage.page);
    expect(logText(flow).first, 'Order A-001 paid (demo, 24.00 SAR)');
  });

  for (final result in [PaymentResult.declined, PaymentResult.timeout]) {
    testWidgets('a card ${result.name}: "payment not completed", and the order stays', (tester) async {
      final reader = _Reader();
      useReaders((p, {required android}) => reader);
      final flow = await atPayment();
      flow.payNow();
      flow.presentCard();
      reader.jobs.single.complete(result);
      await tester.pump();
      expect((flow.screen, flow.pay, flow.cart.count), (KScreen.payment, PayStage.failed, 1));
      expect(logText(flow).first, 'Payment ${result.name} (terminal-a)');
      flow.retryPayment();
      expect((flow.pay, flow.payLeft), (PayStage.presenting, 60));
    });
  }

  testWidgets('a reader that fails, at once or later, ends the payment as not completed', (tester) async {
    final reader = _Reader();
    useReaders((p, {required android}) => reader);
    final flow = await atPayment();
    flow.payNow();
    flow.presentCard();
    reader.jobs.single.completeError(StateError('reader unplugged'));
    await tester.pump();
    expect((flow.screen, flow.pay, flow.cart.count), (KScreen.payment, PayStage.failed, 1));
    expect(logText(flow).first, 'Payment error (terminal-a)');

    useReaders((p, {required android}) => _ThrowingReader());
    final other = await atPayment();
    other.payNow();
    other.presentCard();
    await tester.pump();
    expect((other.pay, logText(other).first), (PayStage.failed, 'Payment error (terminal-a)'));
  });

  testWidgets('a reader that never answers: after 60 seconds, a timeout and a retry', (tester) async {
    final reader = _Reader();
    useReaders((p, {required android}) => reader);
    final flow = await atPayment();
    flow.payNow();
    flow.presentCard();
    await tester.pump(const Duration(seconds: 59));
    expect(flow.pay, PayStage.processing);
    flow.touch(); // the guest is still there
    await tester.pump(const Duration(seconds: 1));
    expect((flow.screen, flow.pay), (KScreen.payment, PayStage.failed));
    expect(logText(flow).first, 'Payment timeout (terminal-a)');
    expect(reader.cancels, 1);
    flow.retryPayment();
    expect(flow.pay, PayStage.presenting);
  });

  testWidgets("an earlier try's time limit does not stop a newer payment", (tester) async {
    final reader = _Reader();
    useReaders((p, {required android}) => reader);
    final flow = await atPayment();
    flow.payNow();
    flow.presentCard();
    flow.leavePayment();
    for (var s = 0; s < 30; s++) {
      await tester.pump(const Duration(seconds: 1));
      flow.touch(); // the guest is still there
    }
    flow.checkout();
    flow.payNow();
    flow.presentCard();
    final cancels = reader.cancels;
    await tester.pump(const Duration(seconds: 30)); // the first try's 60 seconds are up
    expect((reader.cancels, flow.pay), (cancels, PayStage.processing));
    reader.jobs.last.complete(PaymentResult.approved);
    await tester.pump();
    expect(flow.screen, KScreen.confirmation);
  });

  testWidgets('a card is taken only while the kiosk asks for one', (tester) async {
    final reader = _Reader();
    useReaders((p, {required android}) => reader);
    final flow = await atPayment();
    flow.presentCard(); // still on the page
    expect(flow.pay, PayStage.page);
    expect(reader.amounts, isEmpty);
  });

  testWidgets('an answer after the customer left, or for an earlier try, counts for nothing', (tester) async {
    final reader = _Reader();
    useReaders((p, {required android}) => reader);
    final flow = await atPayment();
    flow.payNow();
    flow.presentCard();
    flow.leavePayment();
    expect((flow.screen, flow.pay), (KScreen.cart, PayStage.page));
    expect(reader.cancels, 1);
    reader.jobs[0].complete(PaymentResult.approved);
    await tester.pump();
    expect((flow.screen, flow.paid), (KScreen.cart, null));

    flow.checkout();
    flow.payNow();
    flow.presentCard();
    flow.backToOrder();
    flow.checkout();
    flow.payNow();
    flow.presentCard();
    reader.jobs[1].complete(PaymentResult.declined); // the try before
    await tester.pump();
    expect(flow.pay, PayStage.processing);
    reader.jobs[2].complete(PaymentResult.approved);
    await tester.pump();
    expect((flow.screen, flow.paid?.number), (KScreen.confirmation, 'A-001'));
  });

  testWidgets('one reader per provider: kept while the provider stays, replaced when it changes', (tester) async {
    final made = <_Reader>[];
    useReaders((p, {required android}) => android || p == 'terminal-a' ? (made..add(_Reader(p))).last : null, android: true);
    final flow = await atPayment();
    expect(flow.provider, 'terminal-a');
    final first = flow.paymentDevice;
    expect(identical(flow.paymentDevice, first), isTrue);
    setSetting(flow, 'hardware.payment.provider', 'built-in-reader');
    expect(flow.paymentDevice?.provider, 'built-in-reader');
    expect((made.length, made.first.cancels), (2, 1));
  });

  testWidgets('the built-in reader works on Android only: elsewhere, no card', (tester) async {
    useReaders(paymentDeviceFor);
    final flow = await atPayment(edits: {'hardware.payment.provider': 'built-in-reader'});
    expect((flow.paymentDevice, flow.cardOn), (null, false));
  });

  testWidgets('the card line follows the provider and the language', (tester) async {
    final flow = await atPayment();
    expect(flow.cardHint, 'Hold your card to the payment device');
    flow.setLanguage(false);
    expect(flow.cardHint, 'قرّب البطاقة من جهاز الدفع');
    setSetting(flow, 'hardware.payment.provider', 'built-in-reader');
    expect(flow.cardHint, 'قرّب البطاقة من الجهاز');
    flow.setLanguage(true);
    expect(flow.cardHint, 'Hold your card to the kiosk');
  });

  group('no card (the payment device off)', () {
    testWidgets('the order goes to the cashier, from the payment page only', (tester) async {
      final flow = await atPayment(edits: {'hardware.payment.enabled': false});
      expect((flow.cardEnabled, flow.paymentDevice, flow.cardOn), (false, null, false));
      flow.payNow();
      flow.presentCard(); // nothing to read it
      expect(flow.pay, PayStage.presenting);
      flow.payAtCashier(); // not while "presenting"
      expect(flow.screen, KScreen.payment);
      flow.leavePayment();
      flow.checkout();
      flow.payAtCashier();
      expect((flow.screen, flow.paid?.atCashier, flow.paid?.number), (KScreen.confirmation, true, 'A-001'));
      expect(logText(flow).first, 'Order A-001 sent: pay at the cashier (24.00 SAR)');
    });

    testWidgets('an empty cart goes nowhere', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.dineIn);
      flow.checkout();
      expect(flow.screen, KScreen.menu);
      flow.payAtCashier();
      expect((flow.screen, flow.paid), (KScreen.menu, null));
    });
  });

  testWidgets('order numbers go on: A-001, A-002', (tester) async {
    final flow = await atPayment();
    flow.payAtCashier();
    flow.finish();
    flow.start(OrderType.dineIn);
    flow.addProduct(productById('fries'));
    flow.checkout();
    flow.payAtCashier();
    expect((flow.paid?.number, flow.paid?.type, flow.paid?.total), ('A-002', OrderType.dineIn, 900));
  });

  testWidgets('the receipt opens by itself only when printed always', (tester) async {
    for (final (enabled, mode, open) in [
      (true, 'always', true),
      (true, 'onRequest', false),
      (false, 'always', false),
      (true, 'junk', true),
    ]) {
      final flow = await atPayment(edits: {'hardware.printer.enabled': enabled, 'hardware.printer.autoPrint': mode});
      flow.payAtCashier();
      expect(flow.receiptOpen, open, reason: '$enabled $mode');
    }
  });
}
