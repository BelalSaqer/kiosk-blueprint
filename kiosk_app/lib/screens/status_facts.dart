// What the status screens report, worked out once for the kiosk's page (staff/kiosk_status.dart)
// and the phone's rows (phone/phone_status.dart); each words and draws it in its own way.
// Nothing here touches a device: it is what the design sets.

import '../design/kiosk_design.dart';
import '../design/kiosk_look.dart';
import '../flow/kiosk_flow.dart';

/// The card reader, as the status screens report it.
enum CardState {
  /// The design turns card payment off: customers pay at the cashier.
  off,

  /// The built-in reader, off Android: customers pay at the cashier.
  androidOnly,

  /// A reader runs (the demo one).
  demo,
}

class StatusFacts {
  StatusFacts(this.flow, this.kx);
  final KioskFlow flow;
  final Kx kx;

  /// The sections under the design's, in their order on both screens.
  static const sectionKeys = ['statusLight', 'printer', 'presence', 'scanner', 'camera', 'payment', 'cardPayments', 'log'];

  /// The sections the design shows.
  late final List<String> shown = [
    for (final k in sectionKeys)
      if (kx.b('supervisorScreens.sections.$k')) k,
  ];

  /// Where the shown design came from, in words.
  String get origin => switch (flow.design.origin) {
    DesignOrigin.builtIn => kx.L('مدمج', 'built-in'),
    DesignOrigin.server => kx.L('من الخادم', 'from the server'),
    DesignOrigin.cache => kx.L('محفوظ على الجهاز', 'kept on this device'),
  };

  /// The adapter a setting names, in the catalog's words (its id when the catalog has none).
  String adapter(String path) {
    final id = kx.s(path);
    return kx.catalog.adapters[id]?.pick(kx.isEnglish) ?? id;
  }

  /// Whether the design turns a device on: 'statusLed', 'printer', 'presenceSensor', 'scanner' or 'camera'.
  bool on(String device) => kx.b('hardware.$device.enabled');

  CardState get card => !flow.cardEnabled
      ? CardState.off
      : !flow.cardOn
      ? CardState.androidOnly
      : CardState.demo;
}
