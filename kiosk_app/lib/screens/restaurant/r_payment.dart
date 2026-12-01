import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../order/cart.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import 'r_parts.dart';
import '../../design/kiosk_type.dart';

/// The payment page: the head, the receipt card, the method, the pay bar.
/// Demo only: nothing is charged.
class RPaymentPage extends StatelessWidget {
  const RPaymentPage({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    const white = Color(0xFFFFFFFF);
    final cart = flow.cart;
    final backFs = .8.em;
    final lineFs = .5.em;
    final shown = cart.lines.take(4).toList();
    final more = cart.lines.length - shown.length;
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
                ClipPath(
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
                                  '${kx.number(cart.count)} ${kx.L('أصناف · شامل الضريبة', 'items · VAT included')}',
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
                        if (more > 0)
                          Text('+ ${kx.number(more)} ${kx.L('أصناف أخرى', 'more')}', style: kx.f(KType.caption.em, c: p.textMuted)),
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
                ),
                Padding(
                  padding: EdgeInsets.only(top: .6.em, bottom: .3.em),
                  child: Text(kx.L('اختر طريقة الدفع', 'Choose how to pay'), style: kx.f(KType.body.em, w: FontWeight.w700)),
                ),
                Container(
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
                              flow.cardOn
                                  ? flow.cardHint
                                  : kx.L('خذ رقم طلبك وادفع عند الكاشير', 'Take your order number and pay at the cashier'),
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
                ),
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
        Positioned(
          bottom: 2.em,
          left: 1.1.em,
          right: 1.1.em,
          height: 2.9.em,
          child: Tap(
            key: const ValueKey('pay-now'),
            onTap: flow.pay == PayStage.page ? (flow.cardOn ? flow.payNow : flow.payAtCashier) : null,
            child: Container(
              padding: EdgeInsetsDirectional.only(start: 1.em, end: .3.em),
              decoration: BoxDecoration(gradient: kbRed(kx), borderRadius: BorderRadius.circular(1.em)),
              child: Row(
                children: [
                  Text(
                    flow.cardOn ? kx.L('ادفع الآن', 'Pay now') : kx.L('ادفع عند الكاشير', 'Pay at the cashier'),
                    style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.onPrimary),
                  ),
                  const Spacer(),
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
          ),
        ),
      ],
    );
  }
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

/// "Present your card": the demo's card reader. A touch on the card picture
/// approves after about two seconds; when the time runs out it is not completed.
class RPayModal extends StatelessWidget {
  const RPayModal({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final processing = flow.pay == PayStage.processing;
    return Positioned(
      top: 17.em,
      left: 4.75.em,
      right: 4.75.em,
      child: Container(
        padding: EdgeInsets.fromLTRB(1.2.em, 1.3.em, 1.2.em, 1.1.em),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(1.2.em),
          boxShadow: [drop(.6.em, 0, cmix(p.shadow, .18))],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Tap(
              key: const ValueKey('demo-card'),
              onTap: processing ? null : flow.presentCard,
              child: Container(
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
            if (!processing) ...[
              SizedBox(height: .5.em),
              Text(
                kx.L('عرض تجريبي: المس صورة البطاقة للدفع. لا يُخصم أي مبلغ.', 'Demo: touch the card picture to pay. No money is taken.'),
                textAlign: TextAlign.center,
                style: kx.f(KType.caption.em, c: p.textFaint),
              ),
            ],
          ],
        ),
      ),
    );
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
    return Positioned(
      top: 17.em,
      left: 4.75.em,
      right: 4.75.em,
      child: Container(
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
            RBtn(key: const ValueKey('pay-retry'), label: kx.L('حاول مرة أخرى', 'Try again'), arrow: forward(kx), onTap: flow.retryPayment),
            SizedBox(height: .3.em + .62 * .4.em),
            RBtn(
              key: const ValueKey('pay-back-to-order'),
              label: '${backward(kx)} ${kx.L('الرجوع إلى طلبي', 'Back to my order')}',
              kind: RBtnKind.cream,
              onTap: flow.backToOrder,
            ),
          ],
        ),
      ),
    );
  }
}
