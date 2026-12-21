import 'dart:async';

import '../platform/host.dart';

/// How a card payment ended. [error]: the reader failed (it threw) instead of answering.
enum PaymentResult { approved, declined, timeout, error }

/// A card reader the kiosk takes payments with.
///
/// Connect the real readers here: write one class per card-reader SDK that
/// implements this class (one for card terminal A, one for the built-in
/// reader), and return them from [paymentDeviceFor]. Nothing else in the app needs to change.
abstract class PaymentDevice {
  /// The design's provider: 'terminal-a' or 'built-in-reader'.
  String get provider;

  /// Asks the reader for [amount] halalas (2400 is 24.00 SAR). Completes when the card is approved or
  /// declined, or when the reader gives up (timeout).
  Future<PaymentResult> pay(int amount);

  /// The customer left the payment: stop waiting for a card.
  void cancel();
}

/// The demo reader: approves about two seconds after the card is presented.
/// No card is read and nothing is charged.
class DemoPaymentDevice implements PaymentDevice {
  DemoPaymentDevice(this.provider);

  @override
  final String provider;
  Timer? _timer;

  @override
  Future<PaymentResult> pay(int amount) {
    cancel();
    final job = Completer<PaymentResult>();
    _timer = Timer(const Duration(seconds: 2), () => job.complete(PaymentResult.approved));
    return job.future;
  }

  @override
  void cancel() {
    _timer?.cancel();
    _timer = null;
  }
}

/// The plug-in point: the reader for a design's provider, or null when card
/// payment cannot run here (the built-in reader works on Android only). Replace the demo
/// readers with the real ones when their SDKs are connected.
PaymentDevice? paymentDeviceFor(String provider, {required bool android}) => switch (provider) {
  'built-in-reader' => android ? DemoPaymentDevice('built-in-reader') : null,
  _ => DemoPaymentDevice('terminal-a'),
};

/// What the kiosk uses to choose its reader, and whether it runs on Android.
/// Tests replace them; the app keeps these defaults.
PaymentDevice? Function(String provider, {required bool android}) choosePaymentDevice = paymentDeviceFor;
bool Function() runsOnAndroid = () => host.isAndroid;
