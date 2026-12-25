import 'package:flutter/widgets.dart';

import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import '../phone/phone_cart.dart';
import '../phone/phone_confirmation.dart';
import '../phone/phone_parts.dart' show ConfirmCancelSheet;
import '../phone/phone_payment.dart';
import '../restaurant/r_parts.dart' show Scrim;
import 'c_cart_sheet.dart';
import 'c_confirmation.dart';
import 'c_customise.dart';
import 'c_menu.dart';
import 'c_payment.dart';
import 'c_popups.dart';
import 'c_welcome.dart';

/// The café layout: the screen being shown and the pop-ups over it.
class CafeScreens extends StatelessWidget {
  const CafeScreens({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final s = flow.screen;
    final phone = KFrameScope.of(context).compact;
    final (String id, Widget base) = switch (s) {
      KScreen.menu || KScreen.cart => ('menu', CMenu(flow: flow)),
      KScreen.customise => ('customise', CCustomise(flow: flow)),
      KScreen.payment => ('payment', phone ? PhonePayment(flow: flow) : CPaymentPage(flow: flow)),
      KScreen.confirmation => ('confirmation', phone ? PhoneConfirmation(flow: flow) : CConfirmation(flow: flow)),
      _ => ('welcome', CWelcome(flow: flow)),
    };
    // What lies under a pop-up is out of the keyboard's reach too.
    final asking = flow.cancelAsked || flow.idleWarning;
    final sheet = s == KScreen.cart || (s == KScreen.payment && flow.pay != PayStage.page);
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
          ...(phone ? [unlessAsking(PhoneCart(flow: flow))] : [Scrim(onTap: flow.backToMenu), unlessAsking(CCartSheet(flow: flow))]),
        if (s == KScreen.payment && flow.pay != PayStage.page) ...[
          const Scrim(share: .45),
          if (phone)
            unlessAsking(flow.pay == PayStage.failed ? PhonePayFailed(flow: flow) : PhonePayModal(flow: flow))
          else
            unlessAsking(flow.pay == PayStage.failed ? CPayFailed(flow: flow) : CPayModal(flow: flow)),
        ],
        if (flow.cancelAsked) ...[
          Scrim(onTap: flow.keepOrdering),
          ExcludeFocus(
            excluding: flow.idleWarning,
            child: ConfirmCancelSheet(flow: flow),
          ),
        ],
        if (flow.idleWarning) ...[const Scrim(), CIdle(flow: flow)],
      ],
    );
  }
}
