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

/// The café cart: a cream sheet over the menu.
class CCartSheet extends StatelessWidget {
  const CCartSheet({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    final f = KFrameScope.of(context);
    final tap = f.layout == KLayout.kiosk ? null : kTap(context);
    final btnH = tap == null ? null : math.max(2.6 * .7.em, tap);
    final pad = f.compact ? .6.em : 1.05.em;
    final close = CRound(label: '✕', light: true, border: false, shadow: true, onTap: tap == null ? flow.backToMenu : null);
    final closeButton = tap == null ? close : Tap(onTap: flow.backToMenu, child: tapBox(tap, close));
    final checkout = CBtn(key: const ValueKey('checkout'), label: kx.t('userScreens.cart.checkout'), height: btnH, onTap: flow.checkout);
    final back = CBtn(
      key: const ValueKey('back-to-menu'),
      label: kx.t('userScreens.cart.backToMenu'),
      kind: CBtnKind.cream,
      height: btnH,
      onTap: flow.backToMenu,
    );
    final total = Row(
      children: [
        Text(kx.L('إجمالي الطلب', 'Order total'), style: kx.f(KType.body.em, c: p.textMuted)),
        const Spacer(),
        CPrice(cart.total, size: .75.em * 1.3),
      ],
    );
    final note = Text(
      kx.L('تُحتسب الضريبة والعروض عند الدفع.', 'Tax and offers are worked out at payment.'),
      style: kx.f(KType.caption.em, c: p.textMuted),
    );
    final coupon = kx.b('hardware.scanner.enabled')
        ? Text('▦ ${kx.t('userScreens.cart.couponPrompt')}', style: kx.f(KType.small.em, c: p.textMuted))
        : null;
    final title = Text('${kx.t('userScreens.cart.title')} (${kx.number(cart.count)})', style: kx.f(KType.bodyLarge.em, w: FontWeight.w800));
    if (f.wide) {
      return kOverlay(
        f: f,
        maxWidth: 34.em,
        child: Container(
          height: f.canvas.height * .8,
          padding: EdgeInsets.all(1.em),
          decoration: BoxDecoration(
            gradient: down(cmix(_white, .7, p.background), p.surface),
            borderRadius: BorderRadius.circular(1.2.em),
            boxShadow: [drop(.6.em, 1.6.em, const Color(0x40000000))],
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                flex: 6,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        closeButton,
                        SizedBox(width: .5.em),
                        Expanded(child: title),
                      ],
                    ),
                    SizedBox(height: .5.em),
                    Expanded(
                      child: ListView.builder(
                        padding: EdgeInsets.zero,
                        itemCount: cart.lines.length,
                        itemBuilder: (context, i) => _Line(flow: flow, index: i, tap: tap),
                      ),
                    ),
                  ],
                ),
              ),
              SizedBox(width: .8.em),
              Expanded(
                flex: 4,
                child: Container(
                  padding: EdgeInsets.all(.8.em),
                  decoration: BoxDecoration(color: _white, borderRadius: BorderRadius.circular(1.em)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      total,
                      SizedBox(height: .35.em),
                      note,
                      if (coupon != null) ...[SizedBox(height: .35.em), coupon],
                      const Spacer(),
                      checkout,
                      SizedBox(height: .4.em),
                      back,
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    }
    return Positioned(
      top: f.compact ? 2.4.em : 2.9.em,
      bottom: 0,
      left: 0,
      right: 0,
      child: Container(
        decoration: BoxDecoration(
          gradient: down(cmix(_white, .7, p.background), p.surface),
          borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: EdgeInsets.fromLTRB(pad, .9.em, pad, .55.em),
              child: SizedBox(
                height: tap == null ? 1.9.em : math.max(1.9.em, tap),
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    title,
                    PositionedDirectional(start: 0, child: closeButton),
                  ],
                ),
              ),
            ),
            Expanded(
              child: ListView.builder(
                padding: EdgeInsets.symmetric(horizontal: pad),
                itemCount: cart.lines.length,
                itemBuilder: (context, i) => _Line(flow: flow, index: i, tap: tap, wrap: f.compact),
              ),
            ),
            Container(
              padding: EdgeInsets.fromLTRB(pad, .9.em, pad, 1.em),
              decoration: BoxDecoration(
                color: _white,
                borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
              ),
              child: Column(
                children: [
                  total,
                  SizedBox(height: .35.em),
                  note,
                  if (coupon != null) ...[SizedBox(height: .35.em), coupon],
                  SizedBox(height: .35.em),
                  if (f.compact) ...[
                    checkout,
                    SizedBox(height: .35.em),
                    back,
                  ] else
                    Row(
                      children: [
                        Expanded(flex: 3, child: checkout),
                        SizedBox(width: .5.em),
                        Expanded(flex: 2, child: back),
                      ],
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.flow, required this.index, this.tap, this.wrap = false});
  final KioskFlow flow;
  final int index;

  /// Outside the kiosk: the least side of the steppers and the edit / remove links.
  final double? tap;

  /// The price on the steppers' row, under the name (a narrow column).
  final bool wrap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final l = flow.cart.lines[index];
    final qtyFs = .55.em;
    final qtySide = tap ?? 1.4 * qtyFs;
    Widget qty(String sign, int delta, String key) => Tap(
      key: ValueKey(key),
      onTap: () => flow.changeQty(index, delta),
      child: Container(
        width: qtySide,
        height: qtySide,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: p.surface,
          border: Border.all(width: 1.5, color: p.border),
        ),
        child: Text(sign, style: kx.f(qtyFs, height: 1, font: KFont.latin)),
      ),
    );
    final link = kx.f(KType.caption.em, c: p.textMuted);
    if (tap != null || wrap) return _flexible(context, qty, link);
    return Container(
      margin: EdgeInsets.only(bottom: .55.em),
      padding: EdgeInsets.symmetric(horizontal: .7.em, vertical: .6.em),
      decoration: BoxDecoration(
        color: _white,
        borderRadius: BorderRadius.circular(.6.em),
        border: Border.all(width: 1.5, color: p.border),
      ),
      child: Row(
        children: [
          Cup(width: 2.em, height: 2.3.em),
          SizedBox(width: .6.em),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l.name.pick(kx.isEnglish),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: kx.f(KType.body.em, w: FontWeight.w700),
                ),
                SizedBox(height: .15.em),
                Text(
                  l.options.map((o) => o.pick(kx.isEnglish)).join(' · '),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: kx.f(KType.caption.em, c: p.textMuted),
                ),
                Padding(
                  padding: EdgeInsets.symmetric(vertical: .2.em),
                  child: Row(
                    children: [
                      qty('−', -1, 'minus-$index'),
                      SizedBox(width: .6.em),
                      Text(kx.number(l.qty), style: kx.f(KType.body.em, font: KFont.display)),
                      SizedBox(width: .6.em),
                      qty('+', 1, 'plus-$index'),
                    ],
                  ),
                ),
                Row(
                  children: [
                    Tap(
                      key: ValueKey('edit-$index'),
                      onTap: () => flow.editLine(index),
                      child: Text('⚙ ${kx.L('تعديل', 'Edit')}', style: link),
                    ),
                    SizedBox(width: .4.em),
                    Tap(
                      key: ValueKey('remove-$index'),
                      onTap: () => flow.removeLine(index),
                      child: Text('🗑 ${kx.L('إزالة', 'Remove')}', style: link.copyWith(color: p.primary)),
                    ),
                  ],
                ),
              ],
            ),
          ),
          CPrice(l.total),
        ],
      ),
    );
  }

  /// The line outside the kiosk: targets at least [tap], and with [wrap] the
  /// price beside the steppers instead of at the end.
  Widget _flexible(BuildContext context, Widget Function(String, int, String) qty, TextStyle link) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final l = flow.cart.lines[index];
    final side = tap ?? 1.2.em;
    final steppers = Row(
      children: [
        qty('−', -1, 'minus-$index'),
        SizedBox(width: .45.em),
        Text(kx.number(l.qty), style: kx.f(KType.body.em, font: KFont.display)),
        SizedBox(width: .45.em),
        qty('+', 1, 'plus-$index'),
        if (wrap) ...[
          SizedBox(width: .4.em),
          Expanded(
            child: Align(
              alignment: AlignmentDirectional.centerEnd,
              child: FittedBox(fit: BoxFit.scaleDown, child: CPrice(l.total)),
            ),
          ),
        ],
      ],
    );
    return Container(
      margin: EdgeInsets.only(bottom: .45.em),
      padding: EdgeInsets.symmetric(horizontal: wrap ? .45.em : .7.em, vertical: .45.em),
      decoration: BoxDecoration(
        color: _white,
        borderRadius: BorderRadius.circular(.6.em),
        border: Border.all(width: 1.5, color: p.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Cup(width: wrap ? 1.4.em : 2.em, height: wrap ? 1.6.em : 2.3.em),
          SizedBox(width: wrap ? .35.em : .6.em),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l.name.pick(kx.isEnglish),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: kx.f(KType.body.em, w: FontWeight.w700),
                ),
                SizedBox(height: .15.em),
                Text(
                  l.options.map((o) => o.pick(kx.isEnglish)).join(' · '),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: kx.f(KType.caption.em, c: p.textMuted),
                ),
                Padding(
                  padding: EdgeInsets.symmetric(vertical: .2.em),
                  child: steppers,
                ),
                Wrap(
                  spacing: .4.em,
                  children: [
                    Tap(
                      key: ValueKey('edit-$index'),
                      onTap: () => flow.editLine(index),
                      child: tapBox(side, Text('⚙ ${kx.L('تعديل', 'Edit')}', style: link), alignment: AlignmentDirectional.centerStart),
                    ),
                    Tap(
                      key: ValueKey('remove-$index'),
                      onTap: () => flow.removeLine(index),
                      child: tapBox(
                        side,
                        Text('🗑 ${kx.L('إزالة', 'Remove')}', style: link.copyWith(color: p.primary)),
                        alignment: AlignmentDirectional.centerStart,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (!wrap) ...[SizedBox(width: .3.em), CPrice(l.total)],
        ],
      ),
    );
  }
}

/// The café cart beside the menu in wide: the lines, the sum and "review
/// order" (which opens the cart as a dialog). It shows the same cart as the sheet.
class CCartPanel extends StatelessWidget {
  const CCartPanel({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    final tap = kTap(context);
    final empty = cart.isEmpty;
    return Container(
      margin: EdgeInsetsDirectional.fromSTEB(.45.em, .1.em, .6.em, .6.em),
      padding: EdgeInsets.fromLTRB(.55.em, .7.em, .55.em, .6.em),
      decoration: BoxDecoration(gradient: down(cmix(_white, .7, p.background), p.surface), borderRadius: BorderRadius.circular(1.em)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('${kx.t('userScreens.cart.title')} (${kx.number(cart.count)})', style: kx.f(KType.bodyLarge.em, w: FontWeight.w800)),
          SizedBox(height: .4.em),
          Expanded(
            child: empty
                ? Center(
                    child: Text(
                      kx.L('السلة فارغة', 'Your cart is empty'),
                      textAlign: TextAlign.center,
                      style: kx.f(KType.small.em, c: p.textMuted),
                    ),
                  )
                : ListView.builder(
                    padding: EdgeInsets.zero,
                    itemCount: cart.lines.length,
                    itemBuilder: (context, i) => _Line(flow: flow, index: i, tap: tap, wrap: true),
                  ),
          ),
          SizedBox(height: .3.em),
          Row(
            children: [
              Text(kx.L('إجمالي الطلب', 'Order total'), style: kx.f(KType.small.em, c: p.textMuted)),
              SizedBox(width: .3.em),
              Expanded(
                child: Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: CPrice(cart.total, size: .75.em * 1.3),
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: .4.em),
          Opacity(
            opacity: empty ? .5 : 1,
            child: CBtn(
              key: const ValueKey('review-order'),
              label: kx.t('userScreens.menu.reviewOrder'),
              height: math.max(2.6 * .6.em, tap),
              font: .6.em,
              onTap: empty ? null : flow.openCart,
            ),
          ),
        ],
      ),
    );
  }
}

/// A café pop-up box (`.kc-modal`): centred over the screen on the kiosk and a
/// tablet in portrait, a sheet along the bottom on a phone, a dialog at most
/// 20 em wide in wide.
class CModal extends StatelessWidget {
  const CModal({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final f = KFrameScope.of(context);
    if (f.compact || f.wide) {
      return kOverlay(
        f: f,
        maxWidth: 20.em,
        child: Container(
          padding: f.compact ? EdgeInsets.fromLTRB(.8.em, 1.1.em, .8.em, 1.em) : EdgeInsets.symmetric(horizontal: 1.2.em, vertical: 1.4.em),
          decoration: BoxDecoration(
            gradient: down(_white, kx.p.background),
            borderRadius: f.wide ? BorderRadius.circular(1.2.em) : BorderRadius.vertical(top: Radius.circular(1.2.em)),
            boxShadow: [drop(.6.em, 1.6.em, const Color(0x40000000))],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < children.length; i++) ...[if (i > 0) SizedBox(height: .45.em), children[i]],
            ],
          ),
        ),
      );
    }
    return Positioned(
      left: 2.4.em,
      right: 2.4.em,
      top: 0,
      bottom: 0,
      child: Center(
        child: Container(
          padding: EdgeInsets.symmetric(horizontal: 1.2.em, vertical: 1.4.em),
          decoration: BoxDecoration(
            gradient: down(_white, kx.p.background),
            borderRadius: BorderRadius.circular(1.2.em),
            boxShadow: [drop(.6.em, 1.6.em, const Color(0x40000000))],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < children.length; i++) ...[if (i > 0) SizedBox(height: .45.em), children[i]],
            ],
          ),
        ),
      ),
    );
  }
}

/// "Present your card" (demo): a touch on the card picture approves.
class CPayModal extends StatelessWidget {
  const CPayModal({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final processing = flow.pay == PayStage.processing;
    return CModal(
      children: [
        Tap(
          key: const ValueKey('demo-card'),
          onTap: processing ? null : flow.presentCard,
          child: Container(
            width: 3.em,
            height: 3.em,
            alignment: Alignment.center,
            decoration: BoxDecoration(shape: BoxShape.circle, color: cmix(p.primary, .1, _white)),
            child: RotatedBox(
              quarterTurns: 1,
              child: Text(
                ')))',
                style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.primary, font: KFont.latin, height: 1),
              ),
            ),
          ),
        ),
        Text(
          processing ? kx.L('جارٍ إتمام الدفع…', 'Completing the payment…') : kx.t('userScreens.payment.paying'),
          textAlign: TextAlign.center,
          style: kx.f(KType.bodyLarge.em, w: FontWeight.w800),
        ),
        Text(
          processing ? kx.L('لا تسحب البطاقة', 'Keep your card on the reader') : kx.t('userScreens.payment.presentCard'),
          textAlign: TextAlign.center,
          style: kx.f(KType.small.em, c: p.textMuted),
        ),
        Padding(
          padding: EdgeInsets.only(top: .3.em),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              CPrice(flow.cart.total, size: 1.1.em),
              SizedBox(width: 1.em),
              CountRing(
                flow.payLeft,
                ring: p.accent,
                text: p.secondary,
                style: kx.f(KType.subtitle.em, w: FontWeight.w800, font: KFont.latin),
                size: .85.em,
              ),
            ],
          ),
        ),
        if (!processing)
          Text(
            kx.L('عرض تجريبي: المس صورة البطاقة للدفع. لا يُخصم أي مبلغ.', 'Demo: touch the card picture to pay. No money is taken.'),
            textAlign: TextAlign.center,
            style: kx.f(KType.caption.em, c: p.textFaint),
          ),
      ],
    );
  }
}

/// "Payment not completed".
class CPayFailed extends StatelessWidget {
  const CPayFailed({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final btnH = KFrameScope.of(context).layout == KLayout.kiosk ? null : math.max(2.6 * .7.em, kTap(context));
    return CModal(
      children: [
        Container(
          width: 2.2.em,
          height: 2.2.em,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, color: cmix(p.primary, .12, _white)),
          child: Text(
            '✕',
            style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.primary, height: 1),
          ),
        ),
        Text(
          kx.L('لم تتم عملية الدفع', 'Payment not completed'),
          textAlign: TextAlign.center,
          style: kx.f(KType.bodyLarge.em, w: FontWeight.w800),
        ),
        SizedBox(
          width: double.infinity,
          child: CBtn(key: const ValueKey('pay-retry'), label: kx.L('حاول مرة أخرى', 'Try again'), height: btnH, onTap: flow.retryPayment),
        ),
        SizedBox(
          width: double.infinity,
          child: CBtn(
            key: const ValueKey('pay-back-to-order'),
            label: kx.L('الرجوع إلى طلبي', 'Back to my order'),
            kind: CBtnKind.cream,
            height: btnH,
            onTap: flow.backToOrder,
          ),
        ),
      ],
    );
  }
}

/// "Still there?" (a sheet along the bottom on a phone, a dialog in wide).
class CIdle extends StatelessWidget {
  const CIdle({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = f.layout == KLayout.kiosk ? null : kTap(context);
    final btnH = tap == null ? null : math.max(2.6 * .7.em, tap);
    final continueButton = CBtn(
      key: const ValueKey('idle-continue'),
      label: kx.t('userScreens.idle.continueButton'),
      height: btnH,
      onTap: flow.stillHere,
    );
    final startOverButton = CBtn(
      key: const ValueKey('idle-start-over'),
      label: kx.t('userScreens.menu.startOver'),
      kind: CBtnKind.cream,
      height: btnH,
      onTap: flow.startOver,
    );
    final children = [
      Text(
        kx.t('userScreens.idle.title'),
        textAlign: TextAlign.center,
        style: kx.f(KType.subtitle.em, w: FontWeight.w800),
      ),
      Text(
        '${kx.L('سيتم مسح طلبك خلال', 'Your order will be cleared in')} ${kx.number(flow.idleLeft)} ${kx.L('ثانية.', 'seconds.')}',
        textAlign: TextAlign.center,
        style: kx.f(KType.small.em, c: p.textMuted),
      ),
      if (f.compact)
        // A phone: one button per row, so neither label is cut.
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            continueButton,
            SizedBox(height: .35.em),
            startOverButton,
          ],
        )
      else
        Row(
          children: [
            Expanded(flex: 3, child: continueButton),
            SizedBox(width: .5.em),
            Expanded(flex: 2, child: startOverButton),
          ],
        ),
    ];
    return CModal(children: children);
  }
}
