import 'package:flutter/widgets.dart';

import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import '../phone/phone_addons.dart';
import '../phone/phone_cart.dart';
import '../phone/phone_confirmation.dart';
import '../phone/phone_parts.dart' show ConfirmCancelSheet;
import '../phone/phone_payment.dart';
import 'r_addons.dart';
import 'r_cart_sheet.dart';
import 'r_confirmation.dart';
import 'r_idle.dart';
import 'r_menu.dart';
import 'r_parts.dart';
import 'r_payment.dart';
import 'r_welcome.dart';

/// The restaurant layout: the screen being shown and the pop-ups over it.
class RestaurantScreens extends StatelessWidget {
  const RestaurantScreens({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final s = flow.screen;
    final phone = KFrameScope.of(context).compact;
    final (String id, Widget base) = switch (s) {
      KScreen.menu || KScreen.cart || KScreen.customise => ('menu', RMenu(flow: flow)),
      KScreen.payment => ('payment', phone ? PhonePayment(flow: flow) : RPaymentPage(flow: flow)),
      KScreen.confirmation => ('confirmation', phone ? PhoneConfirmation(flow: flow) : RConfirmation(flow: flow)),
      _ => ('welcome', RWelcome(flow: flow)),
    };
    // What lies under a pop-up is out of the keyboard's reach too.
    final asking = flow.cancelAsked || flow.idleWarning;
    final sheet = s == KScreen.cart || (s == KScreen.menu && flow.addOnsOpen) || (s == KScreen.payment && flow.pay != PayStage.page);
    Widget unlessAsking(Widget w) => ExcludeFocus(excluding: asking, child: w);
    return Stack(
      children: [
        Positioned.fill(
          child: ExcludeFocus(
            excluding: sheet || asking,
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 250),
              child: SizedBox.expand(key: ValueKey(id), child: base),
            ),
          ),
        ),
        if (s == KScreen.cart)
          ...(phone ? [unlessAsking(PhoneCart(flow: flow))] : [Scrim(onTap: flow.backToMenu), unlessAsking(RCartSheet(flow: flow))]),
        if (s == KScreen.menu && flow.addOnsOpen) ...[
          Scrim(onTap: flow.skipAddOns),
          unlessAsking(phone ? PhoneAddOns(flow: flow) : RAddOns(flow: flow)),
        ],
        if (s == KScreen.payment && flow.pay != PayStage.page) ...[
          const Scrim(share: .45),
          if (phone)
            unlessAsking(flow.pay == PayStage.failed ? PhonePayFailed(flow: flow) : PhonePayModal(flow: flow))
          else
            unlessAsking(flow.pay == PayStage.failed ? RPayFailed(flow: flow) : RPayModal(flow: flow)),
        ],
        if (flow.cancelAsked) ...[
          Scrim(onTap: flow.keepOrdering),
          ExcludeFocus(
            excluding: flow.idleWarning,
            child: ConfirmCancelSheet(flow: flow),
          ),
        ],
        if (flow.idleWarning) ...[const Scrim(), RIdle(flow: flow)],
      ],
    );
  }
}
