// The phone's payment (the mockup's KPayment): on the surface colour, a back
// circle and "Payment", the order summary card, the one way to pay the kiosk
// offers (card or the cashier), a plain note in place of the card reader (a
// guest's phone has none) and "Pay now". The card pop-up and "Payment not
// completed" are sheets in the same style.

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'phone_icons.dart';
import 'phone_parts.dart';

class PhonePayment extends StatelessWidget {
  const PhonePayment({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    final card = flow.cardOn;
    const white = Color(0xFFFFFFFF);

    Widget row(String label, int amount, {Color? c}) => Padding(
      padding: EdgeInsets.only(top: .3.em),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: pf(kx, .45.em, c: c ?? p.text),
            ),
          ),
          SizedBox(width: .4.em),
          phonePrice(kx, amount, .45.em, c: c ?? p.text, w: FontWeight.w400),
        ],
      ),
    );

    final summary = Container(
      padding: EdgeInsets.all(.7.em),
      decoration: BoxDecoration(color: white, borderRadius: BorderRadius.circular(.7.em)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            kx.L('ملخص الطلب', 'Order summary'),
            style: pf(kx, .55.em, w: FontWeight.w700, c: p.text),
          ),
          for (final l in cart.lines)
            row(l.qty > 1 ? '${l.name.pick(kx.isEnglish)} × ${kx.number(l.qty)}' : l.name.pick(kx.isEnglish), l.total),
          row(kx.L('شامل الضريبة', 'VAT included'), cart.vat, c: p.textMuted),
          Container(
            margin: EdgeInsets.only(top: .3.em),
            padding: EdgeInsets.only(top: .3.em),
            decoration: BoxDecoration(
              border: Border(
                top: BorderSide(width: .04.em, color: p.border),
              ),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  kx.L('الإجمالي', 'Total'),
                  style: pf(kx, .55.em, w: FontWeight.w700, c: p.text),
                ),
                SizedBox(width: .4.em),
                Expanded(
                  child: Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: phonePrice(kx, cart.total, 1.15.em, c: p.text, w: FontWeight.w900),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );

    final method = Container(
      key: const ValueKey('pay-method'),
      constraints: BoxConstraints(minHeight: math.max(2.em, kTap(context))),
      padding: EdgeInsets.symmetric(horizontal: .6.em, vertical: .4.em),
      decoration: BoxDecoration(
        color: white,
        borderRadius: BorderRadius.circular(.6.em),
        border: Border.all(width: .08.em, color: p.primary),
      ),
      child: Row(
        children: [
          Emoji(card ? '💳' : '🧾', .9.em),
          SizedBox(width: .4.em),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  card ? kx.L('البطاقة', 'Card') : kx.L('ادفع عند الكاشير', 'Pay at the cashier'),
                  style: pf(kx, .5.em, w: FontWeight.w700, c: p.text),
                ),
                Text(
                  card
                      ? kx.L('خصم، ائتمانية، جوال', 'Debit, credit, phone')
                      : kx.L('خذ رقم طلبك وادفع عند الكاشير', 'Take your order number and pay at the cashier'),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: pf(kx, .38.em, c: p.textMuted),
                ),
              ],
            ),
          ),
        ],
      ),
    );

    // In place of the card reader: what happens next, plainly.
    final note = Container(
      key: const ValueKey('pay-note'),
      padding: EdgeInsets.all(.5.em),
      decoration: BoxDecoration(color: white, borderRadius: BorderRadius.circular(.7.em)),
      child: Row(
        children: [
          Container(
            width: 1.6.em,
            height: 1.6.em,
            alignment: Alignment.center,
            decoration: BoxDecoration(shape: BoxShape.circle, color: p.surface),
            child: PhoneIcon(card ? PhoneIcons.card : PhoneIcons.bag, size: .8.em, color: p.primary),
          ),
          SizedBox(width: .45.em),
          Expanded(
            child: Text(
              card
                  ? kx.L(
                      'ستؤكّد الدفع في الخطوة التالية. عرض تجريبي: لا تُخصم أي بطاقة.',
                      "You'll confirm the payment on the next step. Demo: no card is charged.",
                    )
                  : kx.L(
                      'يصل طلبك إلى المطبخ، وتدفع عند الكاشير برقم طلبك.',
                      'Your order goes to the kitchen; pay at the cashier with your order number.',
                    ),
              style: pf(kx, .45.em, c: p.text),
            ),
          ),
        ],
      ),
    );

    final page = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: .6.em),
          child: Row(
            children: [
              PhoneCircleButton(
                key: const ValueKey('pay-back'),
                icon: PhoneIcons.back,
                bg: white,
                ink: p.text,
                side: kTap(context),
                onTap: flow.leavePayment,
              ),
              SizedBox(width: .5.em),
              Expanded(
                child: Text(
                  kx.t('userScreens.payment.title'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: pf(kx, 1.15.em, w: FontWeight.w900, c: p.text, height: 1.2),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: SingleChildScrollView(
            padding: EdgeInsets.symmetric(horizontal: .8.em),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                summary,
                SizedBox(height: .6.em),
                Text(
                  kx.L('طريقة الدفع', 'How you pay'),
                  style: pf(kx, .6.em, w: FontWeight.w700, c: p.text),
                ),
                SizedBox(height: .45.em),
                method,
                SizedBox(height: .45.em),
                note,
                SizedBox(height: .6.em),
              ],
            ),
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(.8.em, 0, .8.em, .8.em),
          child: PhoneButton(
            key: const ValueKey('pay-now'),
            label: card ? kx.L('ادفع الآن', 'Pay now') : kx.L('ادفع عند الكاشير', 'Pay at the cashier'),
            onTap: flow.pay == PayStage.page ? (card ? flow.payNow : flow.payAtCashier) : null,
            trailing: phonePrice(kx, cart.total, .55.em, c: p.onPrimary),
          ),
        ),
      ],
    );
    // Sideways: the page down the middle, at most 24 em wide.
    return ColoredBox(
      color: p.surface,
      child: kPhoneLandscape(context)
          ? Center(
              child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: 24.em),
                child: page,
              ),
            )
          : page,
    );
  }
}

/// A round mark at the top of a payment sheet.
Widget _mark(Kx kx, PhoneIcons icon) => Center(
  child: Container(
    width: 2.2.em,
    height: 2.2.em,
    alignment: Alignment.center,
    decoration: BoxDecoration(shape: BoxShape.circle, color: cmix(kx.p.primary, .12, const Color(0xFFFFFFFF))),
    child: PhoneIcon(icon, size: 1.em, color: kx.p.primary),
  ),
);

/// The card pop-up on a phone: confirm with the demo card (the primary), or cancel.
class PhonePayModal extends StatelessWidget {
  const PhonePayModal({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final processing = flow.pay == PayStage.processing;
    return Positioned(
      left: 0,
      right: 0,
      bottom: 0,
      child: PhoneSheet(
        content: [
          _mark(kx, PhoneIcons.card),
          SizedBox(height: .4.em),
          Text(
            processing ? kx.L('جارٍ إتمام الدفع…', 'Completing the payment…') : kx.L('أكّد الدفع', 'Confirm the payment'),
            textAlign: TextAlign.center,
            style: pf(kx, 1.em, w: FontWeight.w900, c: p.text),
          ),
          SizedBox(height: .25.em),
          Text(
            processing ? kx.L('لحظة من فضلك.', 'One moment, please.') : kx.L('عرض تجريبي: لا تُخصم أي بطاقة.', 'Demo: no card is charged.'),
            textAlign: TextAlign.center,
            style: pf(kx, .5.em, c: p.textMuted),
          ),
          SizedBox(height: .7.em),
        ],
        actions: [
          PhoneButton(
            key: const ValueKey('demo-card'),
            label: kx.L('ادفع بالبطاقة التجريبية', 'Pay with the demo card'),
            onTap: processing ? null : flow.presentCard,
            trailing: phonePrice(kx, flow.cart.total, .55.em, c: p.onPrimary),
          ),
          SizedBox(height: .2.em),
          Center(
            child: processing
                ? SizedBox(height: kTap(context))
                : PhoneLink(
                    key: const ValueKey('pay-cancel'),
                    label: kx.L('إلغاء', 'Cancel'),
                    color: p.textMuted,
                    onTap: flow.cancelCardWait,
                  ),
          ),
        ],
      ),
    );
  }
}

/// "Payment not completed" on a phone: try again (the primary), or back to the order.
class PhonePayFailed extends StatelessWidget {
  const PhonePayFailed({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    return Positioned(
      left: 0,
      right: 0,
      bottom: 0,
      child: PhoneSheet(
        content: [
          _mark(kx, PhoneIcons.close),
          SizedBox(height: .4.em),
          Text(
            kx.L('لم تتم عملية الدفع', 'Payment not completed'),
            textAlign: TextAlign.center,
            style: pf(kx, 1.em, w: FontWeight.w900, c: p.text),
          ),
          SizedBox(height: .25.em),
          Text(
            kx.L('لم يُخصم أي مبلغ. حاول مرة أخرى أو ارجع إلى طلبك.', 'No money was taken. Try again, or go back to your order.'),
            textAlign: TextAlign.center,
            style: pf(kx, .5.em, c: p.textMuted),
          ),
          SizedBox(height: .7.em),
        ],
        actions: [
          PhoneButton(key: const ValueKey('pay-retry'), label: kx.L('حاول مرة أخرى', 'Try again'), onTap: flow.retryPayment),
          SizedBox(height: .2.em),
          Center(
            child: PhoneLink(
              key: const ValueKey('pay-back-to-order'),
              label: kx.L('الرجوع إلى طلبي', 'Back to my order'),
              color: p.text,
              onTap: flow.backToOrder,
            ),
          ),
        ],
      ),
    );
  }
}
