// The phone's confirmation (the mockup's KConfirm): the top half in the
// secondary colour with the success check, "Order confirmed" and a thanks; the
// bottom half with the order number, "Your receipt is ready" with "View
// receipt", and "New order". Nothing runs out on a phone (see
// KioskFlow.tableOrdering), so there is no "back to the start in…" line.

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'phone_icons.dart';
import 'phone_parts.dart';

class PhoneConfirmation extends StatelessWidget {
  const PhoneConfirmation({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final order = flow.paid;
    const white = Color(0xFFFFFFFF);
    final cashier = order?.atCashier ?? false;
    final landscape = kPhoneLandscape(context);
    // Sideways the two halves sit side by side, each scrolling if it doesn't fit.
    Widget half(Widget column) => landscape ? _ScrollIfNeeded(child: column) : column;
    return Flex(
      direction: landscape ? Axis.horizontal : Axis.vertical,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(
          child: Container(
            color: p.secondary,
            padding: EdgeInsets.all(1.em),
            child: half(
              Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    width: 2.6.em,
                    height: 2.6.em,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: p.success),
                    child: PhoneIcon(PhoneIcons.check, size: 2.6.em * .55, color: white),
                  ),
                  SizedBox(height: .5.em),
                  Text(
                    kx.t('userScreens.confirmation.title'),
                    textAlign: TextAlign.center,
                    maxLines: 2,
                    style: pf(kx, 1.4.em, w: FontWeight.w900, c: white, height: 1.15),
                  ),
                  SizedBox(height: .5.em),
                  Text(
                    cashier
                        ? kx.L(
                            'ادفع عند الكاشير برقم طلبك، ونجهّزه لك.',
                            "Pay at the cashier with your order number, and we'll prepare it.",
                          )
                        : kx.L('شكرًا لك، نجهّزه الآن', 'Thank you, we are preparing it now'),
                    textAlign: TextAlign.center,
                    style: pf(kx, .5.em, c: const Color(0xD9FFFFFF)),
                  ),
                ],
              ),
            ),
          ),
        ),
        Expanded(
          child: Container(
            color: p.background,
            padding: EdgeInsets.all(1.em),
            child: half(
              Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(kx.L('رقم طلبك', 'Your order number'), style: pf(kx, .5.em, c: p.textMuted)),
                  SizedBox(height: .5.em),
                  Text(
                    order?.number ?? '',
                    key: const ValueKey('order-number'),
                    textDirection: TextDirection.ltr,
                    style: pf(kx, 2.4.em, w: FontWeight.w900, c: p.primary, font: KFont.latin, height: 1.1),
                  ),
                  SizedBox(height: .5.em),
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: 16.em),
                    child: Container(
                      padding: EdgeInsetsDirectional.fromSTEB(.7.em, .2.em, .3.em, .2.em),
                      decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(.6.em)),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Emoji('🧾', .9.em),
                          SizedBox(width: .4.em),
                          Flexible(
                            child: Text(kx.L('إيصالك جاهز', 'Your receipt is ready'), style: pf(kx, .45.em, c: p.text)),
                          ),
                          SizedBox(width: .2.em),
                          PhoneLink(
                            key: const ValueKey('show-receipt'),
                            label: kx.L('عرض الإيصال', 'View receipt'),
                            size: .45.em,
                            underline: true,
                            onTap: flow.showReceipt,
                          ),
                        ],
                      ),
                    ),
                  ),
                  SizedBox(height: .5.em),
                  PhoneButton(
                    key: const ValueKey('finish'),
                    label: kx.L('طلب جديد', 'New order'),
                    expand: false,
                    minHeight: 1.8.em,
                    onTap: flow.finish,
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// [child] centred in the space it is given, scrolling when it is taller.
class _ScrollIfNeeded extends StatelessWidget {
  const _ScrollIfNeeded({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) => SingleChildScrollView(
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: box.maxHeight, minWidth: box.maxWidth),
        child: child,
      ),
    ),
  );
}
