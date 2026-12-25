// The restaurant payment outside the phone: the kiosk's page, the tablet / wide page and the card pop-ups.
// Long because the page and the pop-ups share the receipt card, the method and the reader art.

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/kiosk_type.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../order/cart.dart';
import '../../widgets/kiosk_widgets.dart';
import '../common/count_words.dart';
import '../kiosk_layout.dart';
import 'r_parts.dart';

/// The payment page: the head, the receipt card, the method, the pay bar.
/// Demo only: nothing is charged.
class RPaymentPage extends StatelessWidget {
  const RPaymentPage({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    if (KFrameScope.of(context).layout != KLayout.kiosk) return _RPaymentFlex(flow: flow);
    final kx = KxScope.of(context);
    final p = kx.p;
    const white = Color(0xFFFFFFFF);
    final backFs = .8.em;
    final sub = kx.other('userScreens.payment.title');
    return Stack(
      children: [
        Positioned.fill(
          child: DecoratedBox(decoration: BoxDecoration(gradient: cssLinear(170, [p.secondaryLift, p.secondary]))),
        ),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: 3.75.em,
          child: Padding(
            padding: EdgeInsets.only(top: .95.em),
            child: Column(
              children: [
                Text(
                  kx.t('userScreens.payment.title'),
                  style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, c: white),
                ),
                Text(sub.isEmpty ? 'Payment' : sub, style: kx.f(KType.caption.em, c: const Color(0x99FFFFFF), other: true)),
              ],
            ),
          ),
        ),
        PositionedDirectional(
          top: .95 * backFs,
          start: .9 * backFs,
          child: Tap(
            key: const ValueKey('pay-back'),
            onTap: flow.leavePayment,
            child: Container(
              width: 1.9 * backFs,
              height: 1.9 * backFs,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: const Color(0x1AFFFFFF),
                border: Border.all(width: 1.2, color: const Color(0x40FFFFFF)),
              ),
              child: Text(kx.isEnglish ? '‹' : '›', style: kx.f(backFs, c: white, height: 1)),
            ),
          ),
        ),
        Positioned(
          top: 3.75.em,
          bottom: 0,
          left: 0,
          right: 0,
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: 1.1.em, vertical: 1.25.em),
            decoration: BoxDecoration(
              color: p.surface2,
              borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // The receipt card with its torn edge.
                _receiptCard(kx, flow),
                Padding(
                  padding: EdgeInsets.only(top: .6.em, bottom: .3.em),
                  child: Text(kx.L('اختر طريقة الدفع', 'Choose how to pay'), style: kx.f(KType.body.em, w: FontWeight.w700)),
                ),
                _methodCard(kx, flow),
                SizedBox(height: 1.em),
                if (flow.cardOn)
                  Center(
                    child: SizedBox(
                      width: 6.em,
                      height: 6.em,
                      child: _Terminal(kx: kx),
                    ),
                  ),
                Padding(
                  padding: EdgeInsets.only(top: .5.em),
                  child: Text(kx.t('userScreens.payment.instruction'), textAlign: TextAlign.center, style: kx.f(KType.body.em)),
                ),
              ],
            ),
          ),
        ),
        Positioned(bottom: 2.em, left: 1.1.em, right: 1.1.em, height: 2.9.em, child: _payButton(kx, flow)),
      ],
    );
  }
}

/// The receipt card with its torn edge: the order's first lines and the total.
Widget _receiptCard(Kx kx, KioskFlow flow) {
  final p = kx.p;
  const white = Color(0xFFFFFFFF);
  final cart = flow.cart;
  final lineFs = .5.em;
  final shown = cart.lines.take(4).toList();
  final more = cart.lines.length - shown.length;
  return ClipPath(
    clipper: ScallopClipper(radius: .35.em, step: .8.em),
    child: Container(
      padding: EdgeInsets.fromLTRB(1.1.em, 1.em, 1.1.em, 1.4.em),
      decoration: BoxDecoration(
        color: white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(.5.em)),
        border: Border.all(width: .1.em, color: cmix(p.border, .7, const Color(0xFFBBBBBB))),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              SizedBox(
                width: 1.6.em,
                height: 1.6.em,
                child: MediaImage(kx.logo, fallback: Center(child: brandWord(kx, .3.em))),
              ),
              SizedBox(width: .5.em),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(kx.L('طلبك', 'Your order'), style: kx.f(KType.bodyLarge.em, w: FontWeight.w800)),
                  Text(
                    '${itemsText(kx, cart.count)} · ${kx.L('شامل الضريبة', 'VAT included')}',
                    style: kx.f(KType.caption.em, c: p.textMuted),
                  ),
                ],
              ),
            ],
          ),
          _Dashed(color: p.border),
          for (final l in shown)
            Padding(
              padding: EdgeInsets.symmetric(vertical: .2 * lineFs),
              child: Row(
                children: [
                  Text(
                    '×${kx.number(l.qty)}',
                    style: kx.f(lineFs, w: FontWeight.w800, c: p.primary, font: KFont.latin),
                  ),
                  SizedBox(width: .4 * lineFs),
                  Expanded(
                    child: Text(l.name.pick(kx.isEnglish), maxLines: 1, overflow: TextOverflow.ellipsis, style: kx.f(lineFs)),
                  ),
                  Text(
                    screenAmount(l.total, arabic: !kx.isEnglish),
                    textDirection: TextDirection.ltr,
                    style: kx.f(lineFs, w: FontWeight.w700, c: p.textMuted, font: KFont.latin),
                  ),
                ],
              ),
            ),
          if (more > 0) Text('+ ${kx.number(more)} ${kx.L('أصناف أخرى', 'more')}', style: kx.f(KType.caption.em, c: p.textMuted)),
          _Dashed(color: p.border),
          Row(
            children: [
              Text(kx.L('الإجمالي', 'Total'), style: kx.f(KType.bodyLarge.em, w: FontWeight.w700)),
              const Spacer(),
              Money(
                cart.total,
                style: kx.f(KType.display.em, w: FontWeight.w900, c: p.primary, font: KFont.latin, height: 1.1),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

/// The payment method: the card, or the cashier when no card reader is on.
Widget _methodCard(Kx kx, KioskFlow flow) {
  final p = kx.p;
  const white = Color(0xFFFFFFFF);
  return Container(
    padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: .55.em),
    decoration: BoxDecoration(
      color: p.surface,
      borderRadius: BorderRadius.circular(1.em),
      border: Border.all(width: .07.em, color: p.primary),
    ),
    child: Row(
      children: [
        Container(
          width: 2.35.em,
          height: 2.35.em,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, gradient: kbRed(kx)),
          child: Emoji(flow.cardOn ? '💳' : '🧾', 1.em),
        ),
        SizedBox(width: .6.em),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                flow.cardOn ? kx.L('البطاقة', 'Card') : kx.L('ادفع عند الكاشير', 'Pay at the cashier'),
                style: kx.f(KType.body.em, w: FontWeight.w700),
              ),
              Text(
                flow.cardOn ? flow.cardHint : kx.L('خذ رقم طلبك وادفع عند الكاشير', 'Take your order number and pay at the cashier'),
                style: kx.f(KType.caption.em, c: p.textMuted),
              ),
            ],
          ),
        ),
        Container(
          width: 1.05 * .6.em,
          height: 1.05 * .6.em,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, color: p.primary),
          child: Text('✓', style: kx.f(.6.em * .8, c: white, height: 1)),
        ),
      ],
    ),
  );
}

/// Pay now (or Pay at the cashier), with the total.
///
/// [fit]: outside the kiosk, the label takes the room left and ends in "…" if it must.
Widget _payButton(Kx kx, KioskFlow flow, {bool fit = false}) {
  final p = kx.p;
  final cart = flow.cart;
  final label = Text(
    flow.cardOn ? kx.L('ادفع الآن', 'Pay now') : kx.L('ادفع عند الكاشير', 'Pay at the cashier'),
    maxLines: fit ? 1 : null,
    overflow: fit ? TextOverflow.ellipsis : null,
    style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.onPrimary),
  );
  return Tap(
    key: const ValueKey('pay-now'),
    onTap: flow.pay == PayStage.page ? (flow.cardOn ? flow.payNow : flow.payAtCashier) : null,
    child: Container(
      padding: EdgeInsetsDirectional.only(start: 1.em, end: .3.em),
      decoration: BoxDecoration(gradient: kbRed(kx), borderRadius: BorderRadius.circular(1.em)),
      child: Row(
        children: [
          if (fit) ...[Expanded(child: label), SizedBox(width: .3.em)] else ...[label, const Spacer()],
          Money(cart.total, style: kbPrice(kx, .75.em, c: p.onPrimary)),
          SizedBox(width: .45.em),
          Container(
            width: 1.75.em,
            height: 1.75.em,
            alignment: Alignment.center,
            decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0x33FFFFFF)),
            child: Text(forward(kx), style: kx.f(KType.bodyLarge.em, c: p.onPrimary, height: 1)),
          ),
        ],
      ),
    ),
  );
}

class _Dashed extends StatelessWidget {
  const _Dashed({required this.color});
  final Color color;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.symmetric(vertical: .5.em),
    child: SizedBox(
      height: .05.em,
      width: double.infinity,
      child: CustomPaint(painter: _DashLine(color)),
    ),
  );
}

class _DashLine extends CustomPainter {
  _DashLine(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = size.height;
    for (var x = 0.0; x < size.width; x += 12) {
      canvas.drawLine(Offset(x, size.height / 2), Offset(x + 6, size.height / 2), paint);
    }
  }

  @override
  bool shouldRepaint(_DashLine old) => old.color != color;
}

/// The card reader with a card held over it.
class _Terminal extends StatelessWidget {
  const _Terminal({required this.kx});
  final Kx kx;

  @override
  Widget build(BuildContext context) {
    final p = kx.p;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned(
          left: 1.5.em,
          top: 1.6.em,
          width: 4.5.em,
          height: 4.9.em,
          child: Container(
            decoration: BoxDecoration(
              color: const Color(0xFF3B1E14),
              borderRadius: BorderRadius.circular(.5.em),
              boxShadow: [drop(.3.em, .6.em, const Color(0x33000000))],
            ),
            child: Stack(
              children: [
                Positioned(
                  top: .45.em,
                  left: .5.em,
                  right: .5.em,
                  height: 1.65.em,
                  child: Container(
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: const Color(0xFFFFFFFF), borderRadius: BorderRadius.circular(.25.em)),
                    child: Text(
                      ')))',
                      style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.primary, font: KFont.latin, height: 1),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        Positioned(
          left: 2.2.em,
          top: .1.em,
          child: Transform.rotate(
            angle: -18 * 3.14159265 / 180,
            child: Container(
              width: 4.em,
              height: 2.2.em,
              decoration: BoxDecoration(
                gradient: kbRed(kx),
                borderRadius: BorderRadius.circular(.3.em),
                boxShadow: [drop(.2.em, .5.em, const Color(0x40000000))],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// "Present your card": the demo's card reader. "Pay with the demo card" approves
/// after about two seconds; when the time runs out it is not completed.
class RPayModal extends StatelessWidget {
  const RPayModal({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final processing = flow.pay == PayStage.processing;
    final f = KFrameScope.of(context);
    final btnH = f.layout == KLayout.kiosk ? null : math.max(.62 * 2.6.em, kTap(context));
    final card = Container(
      padding: EdgeInsets.fromLTRB(1.2.em, 1.3.em, 1.2.em, 1.1.em),
      decoration: BoxDecoration(
        color: const Color(0xFFFFFFFF),
        borderRadius: BorderRadius.circular(1.2.em),
        boxShadow: [drop(.6.em, 0, cmix(p.shadow, .18))],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: EdgeInsets.all(.25.em),
            decoration: BoxDecoration(shape: BoxShape.circle, color: cmix(p.primary, .12, const Color(0xFFFFFFFF))),
            child: Container(
              width: 4.25.em,
              height: 4.25.em,
              alignment: Alignment.center,
              decoration: BoxDecoration(shape: BoxShape.circle, gradient: kbRed(kx)),
              child: Container(
                width: 1.75.em,
                height: 1.75.em,
                alignment: Alignment.center,
                decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0xFFFFFFFF)),
                child: Text(
                  ')))',
                  style: kx.f(KType.body.em, w: FontWeight.w800, c: p.primary, font: KFont.latin, height: 1),
                ),
              ),
            ),
          ),
          SizedBox(height: .3.em + .75 * .5.em),
          Text(
            processing ? kx.L('جارٍ إتمام الدفع…', 'Completing the payment…') : kx.t('userScreens.payment.paying'),
            textAlign: TextAlign.center,
            style: kx.f(KType.bodyLarge.em, w: FontWeight.w800),
          ),
          SizedBox(height: .3.em),
          Text(
            processing ? kx.L('لا تسحب البطاقة', 'Keep your card on the reader') : kx.t('userScreens.payment.presentCard'),
            textAlign: TextAlign.center,
            style: kx.f(KType.small.em, c: p.textMuted),
          ),
          SizedBox(height: .3.em + .6.em),
          Container(
            padding: EdgeInsets.symmetric(horizontal: .6.em, vertical: .45.em),
            decoration: BoxDecoration(color: p.surface2, borderRadius: BorderRadius.circular(.9.em)),
            child: Row(
              children: [
                Money(flow.cart.total, style: kbPrice(kx, .75.em)),
                const Spacer(),
                CountRing(
                  flow.payLeft,
                  ring: p.primary,
                  text: p.text,
                  style: kx.f(KType.subtitle.em, w: FontWeight.w800, font: KFont.latin),
                  size: .85.em,
                ),
              ],
            ),
          ),
          SizedBox(height: .5.em),
          KeepSpace(
            visible: !processing,
            child: Column(
              children: [
                Text(
                  kx.L('عرض تجريبي: لا تُخصم أي بطاقة.', 'Demo: no card is charged.'),
                  textAlign: TextAlign.center,
                  style: kx.f(KType.caption.em, c: p.textMuted),
                ),
                SizedBox(height: .5.em),
                RBtn(
                  key: const ValueKey('demo-card'),
                  label: kx.L('ادفع بالبطاقة التجريبية', 'Pay with the demo card'),
                  height: btnH,
                  onTap: flow.presentCard,
                ),
                SizedBox(height: .3.em + .62 * .4.em),
                RBtn(
                  key: const ValueKey('pay-cancel'),
                  label: kx.L('إلغاء', 'Cancel'),
                  kind: RBtnKind.cream,
                  height: btnH,
                  onTap: flow.cancelCardWait,
                ),
              ],
            ),
          ),
        ],
      ),
    );
    return _payPopup(f, card);
  }
}

/// "Payment not completed": try again, or back to the order.
class RPayFailed extends StatelessWidget {
  const RPayFailed({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    const white = Color(0xFFFFFFFF);
    final f = KFrameScope.of(context);
    final btnH = f.layout == KLayout.kiosk ? null : math.max(.62 * 2.6.em, kTap(context));
    final card = Container(
      padding: EdgeInsets.fromLTRB(1.2.em, 1.3.em, 1.2.em, 1.1.em),
      decoration: BoxDecoration(
        color: white,
        borderRadius: BorderRadius.circular(1.2.em),
        boxShadow: [drop(.6.em, 0, cmix(p.shadow, .18))],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 4.25.em,
            height: 4.25.em,
            alignment: Alignment.center,
            decoration: BoxDecoration(shape: BoxShape.circle, color: p.surface2),
            child: Container(
              width: 2.8.em,
              height: 2.8.em,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: cmix(p.primary, .14, white),
                border: Border.all(width: .1.em, color: cmix(p.primary, .45, white)),
              ),
              child: Text(
                '✕',
                style: kx.f(KType.heading.em, w: FontWeight.w900, c: p.primary, height: 1),
              ),
            ),
          ),
          SizedBox(height: .3.em + .75 * .5.em),
          Text(
            kx.L('لم تتم عملية الدفع', 'Payment not completed'),
            textAlign: TextAlign.center,
            style: kx.f(KType.bodyLarge.em, w: FontWeight.w800),
          ),
          SizedBox(height: .3.em + .62 * .4.em),
          RBtn(
            key: const ValueKey('pay-retry'),
            label: kx.L('حاول مرة أخرى', 'Try again'),
            arrow: forward(kx),
            height: btnH,
            onTap: flow.retryPayment,
          ),
          SizedBox(height: .3.em + .62 * .4.em),
          RBtn(
            key: const ValueKey('pay-back-to-order'),
            label: '${backward(kx)} ${kx.L('الرجوع إلى طلبي', 'Back to my order')}',
            kind: RBtnKind.cream,
            height: btnH,
            onTap: flow.backToOrder,
          ),
        ],
      ),
    );
    return _payPopup(f, card);
  }
}

/// Where a payment pop-up goes: on the kiosk its place over the page;
/// centred, at most 18 em wide, on a tablet and in wide. A phone never gets
/// here (it has PhonePayModal and PhonePayFailed); it shares wide's arm only
/// to keep the switch exhaustive.
Widget _payPopup(KFrame f, Widget card) => switch (f.layout) {
  KLayout.kiosk => Positioned(top: 17.em, left: 4.75.em, right: 4.75.em, child: card),
  KLayout.wide || KLayout.compact => kOverlay(f: f, child: card, maxWidth: 18.em),
  KLayout.medium => Positioned.fill(
    child: Center(
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: 1.2.em),
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: 18.em),
          child: card,
        ),
      ),
    ),
  ),
};

/// The payment page outside the portrait kiosk.
///
/// - medium (a phone has PhonePayment): the head, then the receipt card, the method, the card
///   reader and the instruction in one column that scrolls, and Pay now pinned
///   at the bottom.
/// - wide: the head, then the receipt card at the start and the method, the card
///   reader, the instruction and Pay now at the end.
class _RPaymentFlex extends StatelessWidget {
  const _RPaymentFlex({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = kTap(context);
    const white = Color(0xFFFFFFFF);
    final backFs = .8.em;
    final sub = kx.other('userScreens.payment.title');
    final headH = math.max(3.75.em, tap + .9.em);
    final payH = math.max(2.9.em, tap);
    final chooseLabel = Padding(
      padding: EdgeInsets.only(top: .6.em, bottom: .3.em),
      child: Text(kx.L('اختر طريقة الدفع', 'Choose how to pay'), style: kx.f(KType.body.em, w: FontWeight.w700)),
    );
    final reader = [
      if (flow.cardOn)
        Center(
          child: SizedBox(
            width: 6.em,
            height: 6.em,
            child: _Terminal(kx: kx),
          ),
        ),
      Padding(
        padding: EdgeInsets.only(top: .5.em),
        child: Text(kx.t('userScreens.payment.instruction'), textAlign: TextAlign.center, style: kx.f(KType.body.em)),
      ),
    ];
    final pay = SizedBox(height: payH, child: _payButton(kx, flow, fit: true));
    final Widget body;
    if (f.wide) {
      body = Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(flex: 45, child: SingleChildScrollView(child: _receiptCard(kx, flow))),
          SizedBox(width: 1.4.em),
          Expanded(
            flex: 55,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [chooseLabel, _methodCard(kx, flow), const Spacer(), ...reader, const Spacer(), pay],
            ),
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
                  _receiptCard(kx, flow),
                  chooseLabel,
                  _methodCard(kx, flow),
                  SizedBox(height: 1.em),
                  ...reader,
                ],
              ),
            ),
          ),
          SizedBox(height: .6.em),
          pay,
        ],
      );
    }
    return Stack(
      children: [
        Positioned.fill(
          child: DecoratedBox(decoration: BoxDecoration(gradient: cssLinear(170, [p.secondaryLift, p.secondary]))),
        ),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: headH,
          child: Center(
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: tap + .9.em),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    kx.t('userScreens.payment.title'),
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, c: white),
                  ),
                  Text(sub.isEmpty ? 'Payment' : sub, style: kx.f(KType.caption.em, c: const Color(0x99FFFFFF), other: true)),
                ],
              ),
            ),
          ),
        ),
        PositionedDirectional(
          top: (headH - tap) / 2,
          start: .45.em,
          child: Tap(
            key: const ValueKey('pay-back'),
            onTap: flow.leavePayment,
            child: tapBox(
              tap,
              Container(
                width: 1.9 * backFs,
                height: 1.9 * backFs,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: const Color(0x1AFFFFFF),
                  border: Border.all(width: 1.2, color: const Color(0x40FFFFFF)),
                ),
                child: Text(kx.isEnglish ? '‹' : '›', style: kx.f(backFs, c: white, height: 1)),
              ),
            ),
          ),
        ),
        Positioned(
          top: headH,
          bottom: 0,
          left: 0,
          right: 0,
          child: Container(
            padding: f.wide ? EdgeInsets.fromLTRB(1.6.em, 1.2.em, 1.6.em, 1.2.em) : EdgeInsets.fromLTRB(1.1.em, .9.em, 1.1.em, .9.em),
            decoration: BoxDecoration(
              color: p.surface2,
              borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
            ),
            child: body,
          ),
        ),
      ],
    );
  }
}
