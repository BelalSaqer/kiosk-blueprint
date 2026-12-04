import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import 'r_parts.dart';
import '../../design/kiosk_type.dart';

/// The order is placed: the medal, the printer slot with the order number,
/// the receipt (shown on the screen), the logo, and the way back.
class RConfirmation extends StatelessWidget {
  const RConfirmation({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    if (KFrameScope.of(context).layout != KLayout.kiosk) return _RConfirmationFlex(flow: flow);
    final kx = KxScope.of(context);
    final p = kx.p;
    const white = Color(0xFFFFFFFF);
    final confetti = [p.accent, p.primary, p.highlightAccent, p.success];
    final medalFs = 1.3.em;
    return Stack(
      children: [
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(0, -.36),
                radius: .95,
                colors: [cmix(p.accent, .18, p.background), p.background],
                stops: const [0, .7],
              ),
            ),
          ),
        ),
        for (var i = 0; i < 18; i++)
          PositionedDirectional(
            start: ((i * 37) % 96) / 100 * 27.em,
            top: ((i * 23) % 34) / 100 * 48.em,
            child: Transform.rotate(
              angle: 25 * math.pi / 180,
              child: Opacity(
                opacity: .8,
                child: Container(
                  width: .5.em,
                  height: .9.em,
                  decoration: BoxDecoration(color: confetti[i % 4], borderRadius: BorderRadius.circular(.15.em)),
                ),
              ),
            ),
          ),
        Positioned.fill(
          child: Padding(
            padding: EdgeInsets.only(top: 3.75.em),
            child: Column(
              children: [
                _medal(kx, outer: 4.75.em, inner: 3.3.em, medalFs: medalFs),
                SizedBox(height: 1.4 * .7.em),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: 1.6.em),
                  child: Text(
                    kx.t('userScreens.confirmation.title'),
                    textAlign: TextAlign.center,
                    style: kx.f(KType.heading.em, w: FontWeight.w800),
                  ),
                ),
                SizedBox(height: 4.4.em),
                _slot(22.2.em),
                _ticket(kx, flow, width: 17.em, number: KType.display.em),
                const Spacer(),
                SizedBox(
                  width: 22.2.em,
                  child: _Print(flow: flow),
                ),
                SizedBox(height: 1.4.em),
                Container(
                  width: 3.em,
                  height: 3.em,
                  padding: EdgeInsets.all(.3.em),
                  decoration: BoxDecoration(shape: BoxShape.circle, color: white, boxShadow: [drop(.2.em, .5.em, const Color(0x26000000))]),
                  child: ClipOval(
                    child: MediaImage(kx.logo, fallback: Center(child: brandWord(kx, .35.em))),
                  ),
                ),
                Tap(
                  key: const ValueKey('finish'),
                  onTap: flow.finish,
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(.4.em, .4.em * .8, .4.em, .4.em * 1.2),
                    child: Text(
                      '${kx.L('العودة للبداية خلال', 'Back to the start in')} ${kx.number(flow.confirmLeft)} ${kx.L('ثانية', 's')}',
                      style: kx.f(KType.caption.em, c: p.textFaint),
                    ),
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

/// The medal: rings of [outer] and [inner] around the check, drawn [medalFs] big.
Widget _medal(Kx kx, {required double outer, required double inner, required double medalFs}) {
  final p = kx.p;
  const white = Color(0xFFFFFFFF);
  return Container(
    width: outer,
    height: outer,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: cmix(p.accent, .22, white),
      border: Border.all(width: .05.em, color: cmix(p.accent, .45, white)),
    ),
    child: Container(
      width: inner,
      height: inner,
      alignment: Alignment.center,
      decoration: BoxDecoration(shape: BoxShape.circle, color: white, boxShadow: [drop(.2.em, .4.em, const Color(0x1F000000))]),
      child: Container(
        width: 2.1 * medalFs,
        height: 2.1 * medalFs,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: cmix(p.success, .12, white),
          border: Border.all(width: .08 * medalFs, color: cmix(p.success, .5, white)),
        ),
        child: Text(
          '✓',
          style: kx.f(medalFs, w: FontWeight.w900, c: p.success, height: 1),
        ),
      ),
    ),
  );
}

/// The printer's slot the ticket comes out of.
Widget _slot(double width) {
  return Container(
    width: width,
    height: .55.em,
    decoration: BoxDecoration(
      color: const Color(0xFF2B120A),
      borderRadius: BorderRadius.circular(.3.em),
      boxShadow: [drop(.45.em, .4.em, const Color(0x40000000), spread: -.1.em)],
    ),
  );
}

/// The ticket with the order number ([number] is its size) and the collect line.
Widget _ticket(Kx kx, KioskFlow flow, {required double width, required double number}) {
  final p = kx.p;
  const white = Color(0xFFFFFFFF);
  final order = flow.paid;
  return Transform.translate(
    offset: Offset(0, -.15.em),
    child: Container(
      width: width,
      padding: EdgeInsets.fromLTRB(.6.em, .8.em, .6.em, 1.em),
      decoration: BoxDecoration(color: white, boxShadow: [drop(.3.em, .8.em, const Color(0x1F000000))]),
      child: Column(
        children: [
          Text(
            kx.L('رقم الطلب', 'ORDER NUMBER'),
            style: kx.f(KType.caption.em, c: p.textMuted, spacing: .4.em * .12),
          ),
          SizedBox(height: .15.em),
          Text(
            order?.number ?? '',
            key: const ValueKey('order-number'),
            textDirection: TextDirection.ltr,
            style: kx.f(number, w: FontWeight.w900, c: const Color(0xFF111111), font: KFont.latin, height: 1),
          ),
          SizedBox(height: .15.em),
          Text(
            kx.t('userScreens.confirmation.collectLine'),
            textAlign: TextAlign.center,
            style: kx.f(KType.small.em, c: const Color(0xFF333333)),
          ),
        ],
      ),
    ),
  );
}

/// The confirmation outside the portrait kiosk.
///
/// - compact and medium: one column: the medal (2.6 em on a phone), the title,
///   the ticket (order number 2.4 em on a phone), the receipt, the logo and the
///   way back.
/// - wide: the medal and the title on the start half; the ticket, the receipt
///   and the way back on the end half.
class _RConfirmationFlex extends StatelessWidget {
  const _RConfirmationFlex({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    const white = Color(0xFFFFFFFF);
    final f = KFrameScope.of(context);
    final tap = kTap(context);
    final w = f.canvas.width;
    final h = f.canvas.height;
    final confetti = [p.accent, p.primary, p.highlightAccent, p.success];
    // A phone's medal is 2.6 em across; the rings and the check keep the kiosk's proportions.
    final outer = f.compact ? 2.6.em : 4.75.em;
    final medal = _medal(kx, outer: outer, inner: outer * 3.3 / 4.75, medalFs: outer * 1.3 / 4.75);
    final title = Text(
      kx.t('userScreens.confirmation.title'),
      textAlign: TextAlign.center,
      style: kx.f(KType.heading.em, w: FontWeight.w800),
    );
    final half = f.wide ? (w - 4.em) / 2 : w;
    final slotW = math.min(22.2.em, half - 1.2.em);
    final ticket = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        _slot(slotW),
        _ticket(kx, flow, width: math.min(17.em, slotW - 2.em), number: f.compact ? 2.4.em : KType.display.em),
      ],
    );
    final print = SizedBox(
      width: slotW,
      child: _Print(flow: flow),
    );
    final logo = Container(
      width: f.compact ? 2.4.em : 3.em,
      height: f.compact ? 2.4.em : 3.em,
      padding: EdgeInsets.all(.3.em),
      decoration: BoxDecoration(shape: BoxShape.circle, color: white, boxShadow: [drop(.2.em, .5.em, const Color(0x26000000))]),
      child: ClipOval(
        child: MediaImage(kx.logo, fallback: Center(child: brandWord(kx, .35.em))),
      ),
    );
    final finish = Tap(
      key: const ValueKey('finish'),
      onTap: flow.finish,
      child: tapBox(
        tap,
        Padding(
          padding: EdgeInsets.symmetric(horizontal: .4.em),
          child: Text(
            '${kx.L('العودة للبداية خلال', 'Back to the start in')} ${kx.number(flow.confirmLeft)} ${kx.L('ثانية', 's')}',
            style: kx.f(KType.caption.em, c: p.textFaint),
          ),
        ),
      ),
    );
    final Widget body;
    if (f.wide) {
      body = Row(
        children: [
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                medal,
                SizedBox(height: 1.4 * .7.em),
                title,
              ],
            ),
          ),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                ticket,
                SizedBox(height: 1.4.em),
                print,
                SizedBox(height: 1.em),
                logo,
                finish,
              ],
            ),
          ),
        ],
      );
    } else {
      body = Column(
        children: [
          medal,
          SizedBox(height: .7.em),
          title,
          const Spacer(),
          ticket,
          const Spacer(flex: 2),
          print,
          SizedBox(height: f.compact ? .7.em : 1.4.em),
          logo,
          finish,
        ],
      );
    }
    return Stack(
      children: [
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(0, -.36),
                radius: .95,
                colors: [cmix(p.accent, .18, p.background), p.background],
                stops: const [0, .7],
              ),
            ),
          ),
        ),
        for (var i = 0; i < 18; i++)
          PositionedDirectional(
            start: ((i * 37) % 96) / 100 * w,
            top: ((i * 23) % 34) / 100 * (f.wide ? h : h * .5),
            child: Transform.rotate(
              angle: 25 * math.pi / 180,
              child: Opacity(
                opacity: .8,
                child: Container(
                  width: .5.em,
                  height: .9.em,
                  decoration: BoxDecoration(color: confetti[i % 4], borderRadius: BorderRadius.circular(.15.em)),
                ),
              ),
            ),
          ),
        Positioned.fill(
          child: Padding(
            padding: f.wide
                ? EdgeInsets.fromLTRB(2.em, 1.4.em, 2.em, 1.em)
                : EdgeInsets.fromLTRB(.6.em, f.compact ? 1.6.em : 2.6.em, .6.em, .3.em),
            child: body,
          ),
        ),
      ],
    );
  }
}

/// The receipt: none without a printer; a button when it prints on request;
/// shown on the screen at once when it always prints.
class _Print extends StatelessWidget {
  const _Print({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final small = kx.f(KType.small.em);
    final tap = KFrameScope.of(context).layout == KLayout.kiosk ? null : kTap(context);
    if (!flow.printerOn) {
      return Text('🧾 ${kx.L('لا توجد طابعة في هذا الكشك', 'This kiosk has no printer')}', textAlign: TextAlign.center, style: small);
    }
    if (flow.printMode == 'onRequest') {
      return Column(
        children: [
          RBtn(
            key: const ValueKey('print-receipt'),
            label: '🧾 ${kx.t('userScreens.confirmation.printButton')}',
            font: .75.em,
            height: tap == null ? 3.2 * .75.em : math.max(3.2 * .75.em, tap),
            onTap: flow.showReceipt,
          ),
          SizedBox(height: .4.em),
          Text(kx.t('userScreens.confirmation.printHint'), textAlign: TextAlign.center, style: small),
        ],
      );
    }
    final printed = Text(
      '🧾 ✓ ${kx.L('طُبعت الفاتورة (معاينة على الشاشة)', 'Receipt printed (shown on the screen)')}',
      textAlign: TextAlign.center,
      style: small,
    );
    return Tap(key: const ValueKey('show-receipt'), onTap: flow.showReceipt, child: tap == null ? printed : tapBox(tap, printed));
  }
}
