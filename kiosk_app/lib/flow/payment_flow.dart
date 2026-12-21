import 'dart:async';

import '../order/cart.dart';
import '../payment/payment_device.dart';

/// The demo payment's steps. Nothing is ever charged.
enum PayStage { page, presenting, processing, failed }

enum OrderType { dineIn, takeAway }

/// The order that was just paid, for the confirmation and the receipt.
class PaidOrder {
  PaidOrder({required this.number, required this.lines, required this.total, required this.type, required this.at, this.atCashier = false});
  final String number;

  /// Sent without a card: the customer pays at the cashier.
  final bool atCashier;
  final List<CartLine> lines;

  /// In halalas, like every amount (see order/money.dart).
  final int total;
  final OrderType type;
  final DateTime at;
  int get vat => vatIncluded(total);
}

/// The card payment: its stage, the wait for a card, the reader for the
/// design's provider, and which reader answer still counts.
class PaymentFlow {
  PaymentFlow(this._setting);

  /// Reads one of the design's settings.
  final Object? Function(String path) _setting;

  /// How long the kiosk waits for a card.
  static const paySeconds = 60;

  /// How long the kiosk waits for the reader's answer once a card is presented: a reader that
  /// never answers ends as a [PaymentResult.timeout] instead of leaving the kiosk on "processing".
  static const answerSeconds = 60;

  PayStage stage = PayStage.page;

  /// Seconds left for the card.
  int left = paySeconds;

  /// The payment waited for; a newer one (or leaving) makes an old result count for nothing.
  int _run = 0;
  PaymentDevice? _device;
  String? _deviceKey;

  /// The design's provider: 'terminal-a' (the default) or 'built-in-reader'.
  String get provider => _setting('hardware.payment.provider') == 'built-in-reader' ? 'built-in-reader' : 'terminal-a';

  /// Card payment is on unless the design turns the payment device off.
  bool get cardEnabled => _setting('hardware.payment.enabled') != false;

  /// The reader (see payment_device.dart); null: no card here, the customer pays at the cashier.
  PaymentDevice? get device {
    if (!cardEnabled) return null;
    final key = provider;
    if (_deviceKey != key) {
      _device?.cancel();
      _device = choosePaymentDevice(key, android: runsOnAndroid());
      _deviceKey = key;
    }
    return _device;
  }

  /// The card option's line, as the chosen payment device asks.
  String cardHint(bool isEnglish) => provider == 'built-in-reader'
      ? (isEnglish ? 'Hold your card to the kiosk' : 'قرّب البطاقة من الجهاز')
      : (isEnglish ? 'Hold your card to the payment device' : 'قرّب البطاقة من جهاز الدفع');

  /// The kiosk asks for a card: the wait starts.
  void ask() {
    stage = PayStage.presenting;
    left = paySeconds;
  }

  /// Stops waiting for a card: any answer still on its way counts for nothing.
  void cancel() {
    _run++;
    _device?.cancel();
  }

  /// Reads the card for [amount]: null when no card is asked for (or there is no reader);
  /// otherwise the reader's answer, or null when by then it no longer counts. A reader that
  /// throws answers [PaymentResult.error]; one silent for [answerSeconds], [PaymentResult.timeout].
  Future<PaymentResult?>? read(int amount, PaymentDevice? device) {
    if (stage != PayStage.presenting || device == null) return null;
    stage = PayStage.processing;
    final run = ++_run;
    final Future<PaymentResult> answer;
    try {
      answer = device.pay(amount);
    } catch (_) {
      return Future.value(PaymentResult.error);
    }
    return answer
        .timeout(
          const Duration(seconds: answerSeconds),
          onTimeout: () {
            // Only while this try still counts: by now the reader may be waiting for a newer one.
            if (run == _run) device.cancel();
            return PaymentResult.timeout;
          },
        )
        .then<PaymentResult>((r) => r, onError: (Object _) => PaymentResult.error)
        .then((result) => run == _run && stage == PayStage.processing ? result : null);
  }

  /// One second of waiting for the card; true when the time ran out.
  bool tick() {
    left--;
    if (left <= 0) {
      stage = PayStage.failed;
      return true;
    }
    return false;
  }
}
