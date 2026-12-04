import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import 'c_parts.dart';
import '../../design/kiosk_type.dart';

const _white = Color(0xFFFFFFFF);

/// The café payment page: the amount due, the method, "pay now". Demo only.
class CPaymentPage extends StatelessWidget {
  const CPaymentPage({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    if (KFrameScope.of(context).layout != KLayout.kiosk) return _CPaymentFlex(flow: flow);
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    final roundFs = .9.em;
    return Stack(
      children: [
        Positioned.fill(child: ColoredBox(color: p.background)),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: 4.6.em,
          child: Container(
            decoration: BoxDecoration(gradient: cssLinear(160, [p.highlightAccent, p.primary, p.secondary], const [0, .6, 1])),
            padding: EdgeInsets.only(bottom: .85.em),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  kx.t('userScreens.payment.title'),
                  style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, c: _white),
                ),
                Text(kx.other('userScreens.payment.title'), style: kx.f(KType.caption.em, c: const Color(0xBFFFFFFF), other: true)),
              ],
            ),
          ),
        ),
        PositionedDirectional(
          top: 1 * roundFs,
          end: 1.1 * roundFs,
          child: CRound(key: const ValueKey('pay-back'), label: kx.isEnglish ? '‹' : '›', onTap: flow.leavePayment),
        ),
        Positioned(
          top: 3.75.em,
          bottom: 0,
          left: 0,
          right: 0,
          child: Container(
            padding: EdgeInsets.fromLTRB(1.1.em, 1.4.em, 1.1.em, 1.em),
            decoration: BoxDecoration(
              gradient: down(cmix(_white, .7, p.background), p.surface),
              borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
            ),
            child: Column(
              children: [
                Text(kx.L('المبلغ المستحق', 'Amount due'), style: kx.f(KType.small.em, c: p.textMuted)),
                Padding(
                  padding: EdgeInsets.only(bottom: .55 * .5.em),
                  child: Money(
                    cart.total,
                    style: kx.f(KType.hero.em, w: FontWeight.w600, c: p.primary, font: KFont.display, height: 1.1),
                    signColor: p.textMuted,
                  ),
                ),
                CChip('${kx.number(cart.count)} ${kx.L('مشروبات · شامل الضريبة', 'drinks · VAT included')}', wide: true),
                SizedBox(height: .4 * 1.4.em),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Padding(
                    padding: EdgeInsets.only(bottom: .6 * .5.em),
                    child: Text(kx.L('اختر طريقة الدفع', 'Choose how to pay'), style: kx.f(KType.body.em, w: FontWeight.w800)),
                  ),
                ),
                _methodCard(kx, flow),
                SizedBox(height: .6.em),
                if (flow.cardOn) _demoNote(kx),
                const Spacer(),
                _payNow(kx, flow),
                Padding(
                  padding: EdgeInsets.only(top: .4 * .45.em),
                  child: Text(
                    kx.t('userScreens.payment.instruction'),
                    textAlign: TextAlign.center,
                    style: kx.f(KType.small.em, c: p.textMuted),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// The payment method: the card, or the cashier when no card reader is on.
Widget _methodCard(Kx kx, KioskFlow flow) {
  final p = kx.p;
  return Container(
    padding: EdgeInsets.all(.8.em),
    decoration: BoxDecoration(
      color: _white,
      borderRadius: BorderRadius.circular(.6.em),
      border: Border.all(width: .08.em, color: p.primary),
    ),
    child: Row(
      children: [
        Container(
          width: 2.4 * .8.em,
          height: 1.6 * .8.em,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(.3 * .8.em)),
          child: Emoji(flow.cardOn ? '💳' : '🧾', .8.em),
        ),
        SizedBox(width: .6.em),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(flow.cardOn ? kx.L('البطاقة', 'Card') : kx.L('ادفع عند الكاشير', 'Pay at the cashier'), style: kx.f(KType.body.em)),
              Text(
                flow.cardOn ? flow.cardHint : kx.L('خذ رقم طلبك وادفع عند الكاشير', 'Take your order number and pay at the cashier'),
                style: kx.f(KType.caption.em, c: p.textMuted),
              ),
            ],
          ),
        ),
        Container(
          width: .55.em,
          height: .55.em,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, color: p.primary),
          child: Text('✓', style: kx.f(KType.caption.em, c: _white, height: 1)),
        ),
      ],
    ),
  );
}

/// "Demo: no card is read".
Widget _demoNote(Kx kx) {
  final p = kx.p;
  return Container(
    width: double.infinity,
    padding: EdgeInsets.all(.7 * .42.em),
    decoration: BoxDecoration(color: cmix(p.success, .09, p.background), borderRadius: BorderRadius.circular(.6 * .42.em)),
    child: Text(
      '🛡 ${kx.L('عرض تجريبي · لا تُقرأ أي بطاقة ولا يُخصم أي مبلغ', 'Demo · no card is read and no money is taken')}',
      textAlign: TextAlign.center,
      style: kx.f(KType.caption.em, c: p.success),
    ),
  );
}

/// Pay now (or Pay at the cashier), with the total.
Widget _payNow(Kx kx, KioskFlow flow, {double? height}) {
  final cart = flow.cart;
  return CGo(
    key: const ValueKey('pay-now'),
    label: flow.cardOn ? kx.L('ادفع الآن', 'Pay now') : kx.L('ادفع عند الكاشير', 'Pay at the cashier'),
    lead: '· ',
    amount: cart.total,
    centered: true,
    height: height ?? 2.9.em,
    radius: 1.45.em,
    labelSize: .75.em,
    onTap: flow.pay == PayStage.page ? (flow.cardOn ? flow.payNow : flow.payAtCashier) : null,
  );
}

/// The café payment page outside the portrait kiosk.
///
/// - compact and medium: the amount, the method and the demo note in one column
///   that scrolls, and Pay now pinned at the bottom.
/// - wide: the amount card at the start; the method, the note and Pay now at the end.
class _CPaymentFlex extends StatelessWidget {
  const _CPaymentFlex({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = kTap(context);
    final cart = flow.cart;
    final headH = math.max(4.6.em, tap + 1.2.em);
    final amount = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(kx.L('المبلغ المستحق', 'Amount due'), style: kx.f(KType.small.em, c: p.textMuted)),
        Padding(
          padding: EdgeInsets.only(bottom: .55 * .5.em),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Money(
              cart.total,
              style: kx.f(KType.hero.em, w: FontWeight.w600, c: p.primary, font: KFont.display, height: 1.1),
              signColor: p.textMuted,
            ),
          ),
        ),
        CChip('${kx.number(cart.count)} ${kx.L('مشروبات · شامل الضريبة', 'drinks · VAT included')}', wide: true),
      ],
    );
    final method = [
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: Padding(
          padding: EdgeInsets.only(bottom: .6 * .5.em),
          child: Text(kx.L('اختر طريقة الدفع', 'Choose how to pay'), style: kx.f(KType.body.em, w: FontWeight.w800)),
        ),
      ),
      _methodCard(kx, flow),
      if (flow.cardOn) ...[SizedBox(height: .6.em), _demoNote(kx)],
    ];
    final pay = [
      _payNow(kx, flow, height: math.max(2.9.em, tap)),
      Padding(
        padding: EdgeInsets.only(top: .4 * .45.em),
        child: Text(
          kx.t('userScreens.payment.instruction'),
          textAlign: TextAlign.center,
          style: kx.f(KType.small.em, c: p.textMuted),
        ),
      ),
    ];
    final Widget body;
    if (f.wide) {
      body = Row(
        children: [
          Expanded(
            flex: 45,
            child: Container(
              padding: EdgeInsets.all(1.2.em),
              decoration: BoxDecoration(
                color: _white,
                borderRadius: BorderRadius.circular(1.em),
                border: Border.all(width: 1.5, color: p.border),
              ),
              child: Center(child: amount),
            ),
          ),
          SizedBox(width: 1.4.em),
          Expanded(
            flex: 55,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [...method, const Spacer(), ...pay]),
          ),
        ],
      );
    } else {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  amount,
                  SizedBox(height: .4 * 1.4.em),
                  ...method,
                ],
              ),
            ),
          ),
          SizedBox(height: .6.em),
          ...pay,
        ],
      );
    }
    return Stack(
      children: [
        Positioned.fill(child: ColoredBox(color: p.background)),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: headH + .85.em,
          child: Container(
            decoration: BoxDecoration(gradient: cssLinear(160, [p.highlightAccent, p.primary, p.secondary], const [0, .6, 1])),
            padding: EdgeInsets.fromLTRB(tap + .9.em, 0, tap + .9.em, .85.em),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  kx.t('userScreens.payment.title'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, c: _white),
                ),
                Text(kx.other('userScreens.payment.title'), style: kx.f(KType.caption.em, c: const Color(0xBFFFFFFF), other: true)),
              ],
            ),
          ),
        ),
        PositionedDirectional(
          top: (headH - tap) / 2,
          end: .45.em,
          child: Tap(
            key: const ValueKey('pay-back'),
            onTap: flow.leavePayment,
            child: tapBox(tap, CRound(label: kx.isEnglish ? '‹' : '›')),
          ),
        ),
        Positioned(
          top: headH,
          bottom: 0,
          left: 0,
          right: 0,
          child: Container(
            padding: f.wide
                ? EdgeInsets.fromLTRB(1.6.em, 1.2.em, 1.6.em, 1.em)
                : EdgeInsets.fromLTRB(f.compact ? .7.em : 1.1.em, 1.em, f.compact ? .7.em : 1.1.em, .8.em),
            decoration: BoxDecoration(
              gradient: down(cmix(_white, .7, p.background), p.surface),
              borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
            ),
            child: body,
          ),
        ),
      ],
    );
  }
}
