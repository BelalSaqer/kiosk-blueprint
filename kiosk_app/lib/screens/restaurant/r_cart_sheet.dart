// The restaurant's cart (outside the phone): the sheet or wide dialog, its lines, and the wide menu's cart panel.

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/kiosk_type.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'r_parts.dart';

/// The cart: the sheet with its curve and the order lines (in wide, a dialog
/// with the lines beside a summary card).
class RCartSheet extends StatelessWidget {
  const RCartSheet({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    final handleFs = .9.em;
    final checkoutFs = .65.em;
    final f = KFrameScope.of(context);
    final tap = f.layout == KLayout.kiosk ? null : kTap(context);
    final handleSide = tap == null ? 2.2 * handleFs : math.max(2.2 * handleFs, tap);
    // In wide the summary card shows the total just above, so the button leaves it out.
    Widget checkoutButton({bool total = true}) => Tap(
      key: const ValueKey('checkout'),
      onTap: flow.checkout,
      child: Container(
        height: 3.1.em,
        padding: EdgeInsetsDirectional.only(start: 1.em, end: .3.em),
        decoration: BoxDecoration(
          gradient: kbRed(kx),
          borderRadius: BorderRadius.circular(999),
          boxShadow: [drop(.25.em, 0, cmix(p.primary, .3))],
        ),
        child: Row(
          children: [
            Container(
              width: .9.em,
              height: .9.em,
              alignment: Alignment.center,
              decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0xFFFFFFFF)),
              child: Text(
                ')))',
                style: kx.f(KType.micro.em, w: FontWeight.w800, c: p.primary, font: KFont.latin, height: 1),
              ),
            ),
            SizedBox(width: .5.em),
            Expanded(
              child: Text(
                kx.t('userScreens.cart.checkout'),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, c: p.onPrimary),
              ),
            ),
            if (total)
              Container(
                padding: EdgeInsets.symmetric(horizontal: .9 * checkoutFs, vertical: .55 * checkoutFs),
                decoration: BoxDecoration(color: p.primaryDeep, borderRadius: BorderRadius.circular(999)),
                child: Money(cart.total, style: kbPrice(kx, checkoutFs, c: p.onPrimary)),
              ),
          ],
        ),
      ),
    );
    final backText = Padding(
      padding: EdgeInsets.only(top: .52 * .55.em * 2, bottom: .1.em),
      child: Text('${backward(kx)} ${kx.t('userScreens.cart.backToMenu')}', style: kx.f(KType.small.em, w: FontWeight.w600)),
    );
    final back = Center(
      child: Tap(key: const ValueKey('back-to-menu'), onTap: flow.backToMenu, child: tap == null ? backText : tapBox(tap, backText)),
    );
    final coupon = kx.b('hardware.scanner.enabled')
        ? Text('▦ ${kx.t('userScreens.cart.couponPrompt')}', style: kx.f(KType.small.em, c: p.textMuted))
        : null;
    if (f.wide) return _wide(context, f, checkout: checkoutButton(total: false), back: back, coupon: coupon, tap: tap!);
    return Positioned(
      top: 3.6.em,
      bottom: 0,
      left: 0,
      right: 0,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned.fill(
            child: Container(
              padding: EdgeInsets.fromLTRB(1.3.em, 2.3.em, 1.3.em, 1.em),
              decoration: BoxDecoration(
                color: p.background,
                borderRadius: BorderRadius.vertical(top: Radius.elliptical(13.5.em, 2.em)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(kx.t('userScreens.cart.title'), style: kx.f(KType.display.em, w: FontWeight.w800, height: 1)),
                  Padding(
                    padding: EdgeInsets.only(top: .6 * .3.em, bottom: .6 * .5.em),
                    child: Text('${kx.number(cart.count)} ${kx.L('أصناف', 'items')}', style: kx.f(KType.body.em, c: p.textMuted)),
                  ),
                  Expanded(
                    child: ListView.builder(
                      padding: EdgeInsets.zero,
                      itemCount: cart.lines.length,
                      itemBuilder: (context, i) => _Line(flow: flow, index: i, tap: tap),
                    ),
                  ),
                  Container(
                    padding: EdgeInsets.only(top: .6.em),
                    decoration: BoxDecoration(
                      border: Border(
                        top: BorderSide(width: .05.em, color: p.border),
                      ),
                    ),
                    child: Row(
                      children: [
                        Text(kx.L('الإجمالي', 'Total'), style: kx.f(KType.bodyLarge.em)),
                        SizedBox(width: .4.em),
                        Text(kx.L('شامل الضريبة', 'VAT included'), style: kx.f(KType.caption.em, c: p.textMuted)),
                        const Spacer(),
                        Money(
                          cart.total,
                          style: kx.f(KType.heading.em, w: FontWeight.w800, font: KFont.latin),
                        ),
                      ],
                    ),
                  ),
                  Padding(
                    padding: EdgeInsets.only(top: .6.em, bottom: .5.em),
                    child: Row(children: [const Spacer(), ?coupon]),
                  ),
                  checkoutButton(),
                  back,
                ],
              ),
            ),
          ),
          Positioned(
            top: -.6 * handleFs,
            left: 0,
            right: 0,
            child: Center(
              child: Tap(
                onTap: flow.backToMenu,
                child: Container(
                  width: handleSide,
                  height: handleSide,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: p.background,
                    boxShadow: [drop(.1 * handleFs, .4 * handleFs, const Color(0x26000000))],
                  ),
                  child: Text('⌄', style: kx.f(handleFs, c: p.text, height: 1)),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// The cart in wide: a dialog, the lines (60 %) beside a summary card with
  /// the total, the coupon, "continue to payment" and "back to menu".
  Widget _wide(
    BuildContext context,
    KFrame f, {
    required Widget checkout,
    required Widget back,
    required Widget? coupon,
    required double tap,
  }) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    return kOverlay(
      f: f,
      maxWidth: 34.em,
      child: Container(
        height: f.canvas.height * .8,
        padding: EdgeInsets.all(1.em),
        decoration: BoxDecoration(
          color: p.background,
          borderRadius: BorderRadius.circular(.9.em),
          boxShadow: [drop(.5.em, 1.5.em, const Color(0x40000000))],
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              flex: 6,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(kx.t('userScreens.cart.title'), style: kx.f(KType.heading.em, w: FontWeight.w800, height: 1)),
                  Padding(
                    padding: EdgeInsets.only(top: .2.em, bottom: .3.em),
                    child: Text('${kx.number(cart.count)} ${kx.L('أصناف', 'items')}', style: kx.f(KType.body.em, c: p.textMuted)),
                  ),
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
                padding: EdgeInsets.all(.7.em),
                decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(.7.em)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(kx.L('الإجمالي', 'Total'), style: kx.f(KType.bodyLarge.em)),
                    Text(kx.L('شامل الضريبة', 'VAT included'), style: kx.f(KType.caption.em, c: p.textMuted)),
                    SizedBox(height: .3.em),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerStart,
                      child: Money(
                        cart.total,
                        style: kx.f(KType.heading.em, w: FontWeight.w900, font: KFont.latin),
                      ),
                    ),
                    const Spacer(),
                    if (coupon != null) ...[coupon, SizedBox(height: .5.em)],
                    checkout,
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
}

class _Line extends StatelessWidget {
  const _Line({required this.flow, required this.index, this.tap, this.wrap = false});
  final KioskFlow flow;
  final int index;

  /// Outside the kiosk: the least side of the steppers and the "remove" link.
  final double? tap;

  /// The steppers and the price on a second row, under the name (a narrow column).
  final bool wrap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final l = flow.cart.lines[index];
    final qtyFs = .8.em;
    final qtySide = tap ?? 1.6 * qtyFs;
    Widget qtyButton(String sign, bool on, VoidCallback onTap, String key) => Tap(
      key: ValueKey(key),
      onTap: onTap,
      child: Container(
        width: qtySide,
        height: qtySide,
        alignment: Alignment.center,
        decoration: BoxDecoration(shape: BoxShape.circle, color: on ? p.primary : cmix(p.primary, .32, const Color(0xFFFFFFFF))),
        child: Text(
          sign,
          style: kx.f(qtyFs, c: const Color(0xFFFFFFFF), height: 1, font: KFont.latin),
        ),
      ),
    );
    if (wrap || tap != null) return _flexible(context, qtyButton);
    return Container(
      padding: EdgeInsets.symmetric(vertical: .55.em),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(width: 1.2, color: p.border)),
      ),
      child: Row(
        children: [
          Container(
            width: 2.6.em,
            height: 2.6.em,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(.6.em)),
            child: Emoji(l.art, 1.4.em),
          ),
          SizedBox(width: .45.em),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l.name.pick(kx.isEnglish),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: kx.f(KType.bodyLarge.em, w: FontWeight.w700),
                ),
                if (l.options.isNotEmpty)
                  Text(
                    l.options.map((o) => o.pick(kx.isEnglish)).join(kx.isEnglish ? ', ' : '، '),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: kx.f(KType.small.em, c: p.textMuted),
                  ),
                SizedBox(height: .1.em),
                Tap(
                  key: ValueKey('remove-$index'),
                  onTap: () => flow.removeLine(index),
                  child: tapBox(
                    kTap(context),
                    Text(
                      '🗑 ${kx.L('إزالة', 'Remove')}',
                      style: kx.f(KType.caption.em, w: FontWeight.w700, c: p.primary),
                    ),
                    alignment: AlignmentDirectional.centerStart,
                  ),
                ),
              ],
            ),
          ),
          qtyButton('−', false, () => flow.changeQty(index, -1), 'minus-$index'),
          SizedBox(
            width: .75.em * 1.6,
            child: Text(
              kx.number(l.qty),
              textAlign: TextAlign.center,
              style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, font: KFont.latin),
            ),
          ),
          qtyButton('+', true, () => flow.changeQty(index, 1), 'plus-$index'),
          SizedBox(width: .45.em),
          SizedBox(
            width: 4.8 * .65.em,
            child: Align(
              alignment: AlignmentDirectional.centerEnd,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Money(l.total, style: kbPrice(kx, .65.em)),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// The line outside the kiosk: targets at least [tap], and with [wrap] the
  /// steppers and the price on a row of their own under the name.
  Widget _flexible(BuildContext context, Widget Function(String, bool, VoidCallback, String) qtyButton) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final l = flow.cart.lines[index];
    final side = tap ?? 1.2.em;
    final name = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          l.name.pick(kx.isEnglish),
          maxLines: wrap ? 2 : 1,
          overflow: TextOverflow.ellipsis,
          style: kx.f(KType.bodyLarge.em, w: FontWeight.w700),
        ),
        if (l.options.isNotEmpty)
          Text(
            l.options.map((o) => o.pick(kx.isEnglish)).join(kx.isEnglish ? ', ' : '، '),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: kx.f(KType.small.em, c: p.textMuted),
          ),
        Tap(
          key: ValueKey('remove-$index'),
          onTap: () => flow.removeLine(index),
          child: tapBox(
            side,
            Text(
              '🗑 ${kx.L('إزالة', 'Remove')}',
              style: kx.f(KType.caption.em, w: FontWeight.w700, c: p.primary),
            ),
            alignment: AlignmentDirectional.centerStart,
          ),
        ),
      ],
    );
    final artSide = wrap ? 1.9.em : 2.6.em;
    final art = Container(
      width: artSide,
      height: artSide,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(.6.em)),
      child: Emoji(l.art, wrap ? 1.em : 1.4.em),
    );
    final stepper = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        qtyButton('−', false, () => flow.changeQty(index, -1), 'minus-$index'),
        SizedBox(
          width: .75.em * 1.6,
          child: Text(
            kx.number(l.qty),
            textAlign: TextAlign.center,
            style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, font: KFont.latin),
          ),
        ),
        qtyButton('+', true, () => flow.changeQty(index, 1), 'plus-$index'),
      ],
    );
    final price = FittedBox(
      fit: BoxFit.scaleDown,
      child: Money(l.total, style: kbPrice(kx, .65.em)),
    );
    return Container(
      padding: EdgeInsets.symmetric(vertical: .45.em),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(width: 1.2, color: p.border)),
      ),
      child: wrap
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    art,
                    SizedBox(width: .4.em),
                    Expanded(child: name),
                  ],
                ),
                SizedBox(height: .2.em),
                Row(
                  children: [
                    stepper,
                    SizedBox(width: .4.em),
                    Expanded(
                      child: Align(alignment: AlignmentDirectional.centerEnd, child: price),
                    ),
                  ],
                ),
              ],
            )
          : Row(
              children: [
                art,
                SizedBox(width: .45.em),
                Expanded(child: name),
                stepper,
                SizedBox(width: .45.em),
                SizedBox(
                  width: 4.8 * .65.em,
                  child: Align(alignment: AlignmentDirectional.centerEnd, child: price),
                ),
              ],
            ),
    );
  }
}

/// The cart beside the menu in wide: the lines, the total and "review order"
/// (which opens the cart as a dialog). It shows the same cart as the sheet.
class RCartPanel extends StatelessWidget {
  const RCartPanel({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    final tap = kTap(context);
    final empty = cart.isEmpty;
    return Container(
      margin: EdgeInsetsDirectional.fromSTEB(.45.em, 1.6.em, .6.em, .6.em),
      padding: EdgeInsets.fromLTRB(.6.em, .7.em, .6.em, .6.em),
      decoration: BoxDecoration(
        color: p.background,
        borderRadius: BorderRadius.circular(.9.em),
        boxShadow: [drop(.2.em, .6.em, cmix(p.shadow, .12))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(kx.t('userScreens.cart.title'), style: kx.f(KType.subtitle.em, w: FontWeight.w800, height: 1.1)),
          Text('${kx.number(cart.count)} ${kx.L('أصناف', 'items')}', style: kx.f(KType.small.em, c: p.textMuted)),
          SizedBox(height: .3.em),
          Expanded(
            child: empty
                ? Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Emoji('🛍', 1.4.em),
                        SizedBox(height: .3.em),
                        Text(
                          kx.L('السلة فارغة', 'Your cart is empty'),
                          textAlign: TextAlign.center,
                          style: kx.f(KType.small.em, c: p.textMuted),
                        ),
                      ],
                    ),
                  )
                : ListView.builder(
                    padding: EdgeInsets.zero,
                    itemCount: cart.lines.length,
                    itemBuilder: (context, i) => _Line(flow: flow, index: i, tap: tap, wrap: true),
                  ),
          ),
          Container(
            padding: EdgeInsets.only(top: .4.em),
            decoration: BoxDecoration(
              border: Border(
                top: BorderSide(width: .05.em, color: p.border),
              ),
            ),
            child: Row(
              children: [
                Text(kx.L('الإجمالي', 'Total'), style: kx.f(KType.body.em)),
                SizedBox(width: .3.em),
                Expanded(
                  child: Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Money(
                        cart.total,
                        style: kx.f(KType.title.em, w: FontWeight.w900, font: KFont.latin),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Text(kx.L('شامل الضريبة', 'VAT included'), style: kx.f(KType.caption.em, c: p.textMuted)),
          SizedBox(height: .45.em),
          Opacity(
            opacity: empty ? .45 : 1,
            child: Tap(
              key: const ValueKey('review-order'),
              onTap: empty ? null : flow.openCart,
              child: Container(
                constraints: BoxConstraints(minHeight: math.max(2.2.em, tap)),
                padding: EdgeInsets.symmetric(horizontal: .5.em),
                decoration: BoxDecoration(
                  gradient: kbRed(kx),
                  borderRadius: BorderRadius.circular(.9.em),
                  boxShadow: [drop(.2.em, 0, cmix(p.primary, .3))],
                ),
                child: Center(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      '${kx.t('userScreens.menu.reviewOrder')} ${forward(kx)}',
                      style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, c: p.onPrimary),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
