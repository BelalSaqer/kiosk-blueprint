import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import 'r_menu.dart';
import '../kiosk_layout.dart';
import 'r_parts.dart';
import '../../design/kiosk_type.dart';

/// The suggested add-ons: a sheet from below that closes by itself.
class RAddOns extends StatelessWidget {
  const RAddOns({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final f = KFrameScope.of(context);
    if (f.layout != KLayout.kiosk) return _flexible(context, f);
    final kx = KxScope.of(context);
    final p = kx.p;
    final ringFs = .85.em;
    return Positioned(
      left: 0,
      right: 0,
      bottom: 0,
      height: 22.em,
      child: Container(
        padding: EdgeInsets.fromLTRB(1.05.em, .55.em, 1.05.em, 1.1.em),
        decoration: BoxDecoration(
          color: p.background,
          borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
        ),
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Column(
              children: [
                Container(
                  width: 1.75.em,
                  height: .12.em,
                  decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(99)),
                ),
                SizedBox(height: .4.em + .9 * .4.em),
                Emoji('🔥', .9.em),
                SizedBox(height: .4.em),
                Text(
                  kx.t('userScreens.addOns.title'),
                  textAlign: TextAlign.center,
                  style: kx.f(KType.title.em, w: FontWeight.w800),
                ),
                SizedBox(height: .8.em),
                Row(
                  children: [
                    for (var i = 0; i < restaurantAddOnIds.length; i++) ...[
                      if (i > 0) SizedBox(width: .6.em),
                      Expanded(
                        child: AspectRatio(
                          aspectRatio: 316 / 456,
                          child: RTile(
                            key: ValueKey('addon-${restaurantAddOnIds[i]}'),
                            product: productById(restaurantAddOnIds[i]),
                            picked: flow.addOnsPicked.contains(restaurantAddOnIds[i]),
                            addOn: true,
                            onTap: () => flow.toggleAddOn(restaurantAddOnIds[i]),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
                const Spacer(),
                Row(
                  children: [
                    Expanded(
                      child: RBtn(
                        key: const ValueKey('addons-add'),
                        label: kx.t('userScreens.addOns.addButton'),
                        onTap: flow.confirmAddOns,
                      ),
                    ),
                    SizedBox(width: .45.em),
                    Expanded(
                      child: RBtn(
                        key: const ValueKey('addons-skip'),
                        label: kx.t('userScreens.addOns.skipButton'),
                        kind: RBtnKind.line,
                        onTap: flow.skipAddOns,
                      ),
                    ),
                  ],
                ),
              ],
            ),
            PositionedDirectional(
              top: .9 * ringFs - .55.em,
              end: 1 * ringFs - 1.05.em,
              child: CountRing(
                flow.addOnsLeft,
                ring: p.accent,
                text: p.secondary,
                style: kx.f(ringFs, w: FontWeight.w800, font: KFont.latin),
                size: ringFs,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

extension on RAddOns {
  /// Outside the kiosk: on a phone a tall sheet with one row per add-on and
  /// the buttons stacked; on a tablet in portrait a lower sheet of three cards;
  /// in wide a dialog of three cards with the buttons side by side.
  Widget _flexible(BuildContext context, KFrame f) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    final ringFs = .85.em;
    final btnH = math.max(.62 * 2.6.em, tap);
    Widget card(String id) => RTile(
      key: ValueKey('addon-$id'),
      product: productById(id),
      picked: flow.addOnsPicked.contains(id),
      addOn: true,
      onTap: () => flow.toggleAddOn(id),
    );
    final cards = Row(
      children: [
        for (var i = 0; i < restaurantAddOnIds.length; i++) ...[
          if (i > 0) SizedBox(width: .6.em),
          Expanded(
            child: AspectRatio(aspectRatio: 316 / 456, child: card(restaurantAddOnIds[i])),
          ),
        ],
      ],
    );
    final add = RBtn(
      key: const ValueKey('addons-add'),
      label: kx.t('userScreens.addOns.addButton'),
      height: btnH,
      onTap: flow.confirmAddOns,
    );
    final skip = RBtn(
      key: const ValueKey('addons-skip'),
      label: kx.t('userScreens.addOns.skipButton'),
      kind: RBtnKind.line,
      height: btnH,
      onTap: flow.skipAddOns,
    );
    final head = <Widget>[
      if (!f.wide) ...[
        Container(
          width: 1.75.em,
          height: .12.em,
          decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(99)),
        ),
        SizedBox(height: .5.em),
      ],
      Emoji('🔥', .9.em),
      SizedBox(height: .3.em),
      Padding(
        padding: EdgeInsets.symmetric(horizontal: 1.2 * ringFs),
        child: Text(
          kx.t('userScreens.addOns.title'),
          textAlign: TextAlign.center,
          style: kx.f(KType.title.em, w: FontWeight.w800),
        ),
      ),
      SizedBox(height: .6.em),
    ];
    final Widget body;
    if (f.compact) {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ...head,
          Expanded(
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                for (final id in restaurantAddOnIds) ...[_AddOnRow(flow: flow, id: id, tap: tap), SizedBox(height: .4.em)],
              ],
            ),
          ),
          SizedBox(height: .4.em),
          add,
          SizedBox(height: .35.em),
          skip,
        ],
      );
    } else if (f.wide) {
      body = Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ...head,
          cards,
          SizedBox(height: .8.em),
          Row(
            children: [
              Expanded(child: add),
              SizedBox(width: .45.em),
              Expanded(child: skip),
            ],
          ),
        ],
      );
    } else {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ...head,
          Expanded(child: Center(child: cards)),
          SizedBox(height: .6.em),
          Row(
            children: [
              Expanded(child: add),
              SizedBox(width: .45.em),
              Expanded(child: skip),
            ],
          ),
        ],
      );
    }
    return kOverlay(
      f: f,
      height: f.wide ? null : f.canvas.height * (f.compact ? .94 : .58),
      child: Container(
        padding: f.compact ? EdgeInsets.fromLTRB(.6.em, .5.em, .6.em, .8.em) : EdgeInsets.fromLTRB(1.05.em, .55.em, 1.05.em, 1.1.em),
        decoration: BoxDecoration(
          color: p.background,
          borderRadius: f.wide ? BorderRadius.circular(.9.em) : BorderRadius.vertical(top: Radius.circular(1.4.em)),
          boxShadow: f.wide ? [drop(.5.em, 1.5.em, const Color(0x40000000))] : null,
        ),
        child: Stack(
          children: [
            body,
            PositionedDirectional(
              top: .3.em,
              end: 0,
              child: CountRing(
                flow.addOnsLeft,
                ring: p.accent,
                text: p.secondary,
                style: kx.f(ringFs, w: FontWeight.w800, font: KFont.latin),
                size: ringFs,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// An add-on on a phone: a full-width row with its art, name, calories, price and a + / ✓.
class _AddOnRow extends StatelessWidget {
  const _AddOnRow({required this.flow, required this.id, required this.tap});
  final KioskFlow flow;
  final String id;
  final double tap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final product = productById(id);
    final picked = flow.addOnsPicked.contains(id);
    return Tap(
      key: ValueKey('addon-$id'),
      onTap: () => flow.toggleAddOn(id),
      child: Container(
        padding: EdgeInsets.all(.35.em),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(.6.em),
          border: Border.all(width: picked ? .1.em : .04.em, color: picked ? p.primary : p.edge),
          boxShadow: [drop(.12.em, .35.em, cmix(p.shadow, .1))],
        ),
        child: Row(
          children: [
            Container(
              width: 2.2.em,
              height: 2.2.em,
              alignment: Alignment.center,
              decoration: BoxDecoration(gradient: down(p.surface2, p.surface), borderRadius: BorderRadius.circular(.5.em)),
              child: Emoji(product.art, 1.3.em),
            ),
            SizedBox(width: .45.em),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    product.name.pick(kx.isEnglish),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: kx.f(KType.body.em, w: FontWeight.w700),
                  ),
                  if (kx.b('userScreens.menu.showCalories'))
                    Text(
                      '${kx.number(product.kcal)} kcal',
                      textDirection: TextDirection.ltr,
                      style: kx.f(KType.micro.em, c: p.textFaint, font: KFont.latin),
                    ),
                ],
              ),
            ),
            SizedBox(width: .3.em),
            Money(product.price, prefix: '+', style: kbPrice(kx, .55.em)),
            SizedBox(width: .45.em),
            Container(
              width: tap,
              height: tap,
              alignment: Alignment.center,
              decoration: BoxDecoration(gradient: kbRed(kx), borderRadius: BorderRadius.circular(.5.em)),
              child: Text(
                picked ? '✓' : '+',
                style: kx.f(.8.em, w: FontWeight.w600, c: p.onPrimary, height: 1),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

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
      top: f.compact ? 2.4.em : 3.6.em,
      bottom: 0,
      left: 0,
      right: 0,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned.fill(
            child: Container(
              padding: f.compact ? EdgeInsets.fromLTRB(.6.em, 1.9.em, .6.em, .6.em) : EdgeInsets.fromLTRB(1.3.em, 2.3.em, 1.3.em, 1.em),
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
                      itemBuilder: (context, i) => _Line(flow: flow, index: i, tap: tap, wrap: f.compact),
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
                  child: Text(
                    '🗑 ${kx.L('إزالة', 'Remove')}',
                    style: kx.f(KType.caption.em, w: FontWeight.w700, c: p.primary),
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

/// "Still there?" (a sheet along the bottom on a phone, a dialog in wide).
class RIdle extends StatelessWidget {
  const RIdle({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = f.layout == KLayout.kiosk ? null : kTap(context);
    final btnH = tap == null ? null : math.max(.62 * 2.6.em, tap);
    final startOverButton = RBtn(
      key: const ValueKey('idle-start-over'),
      label: kx.t('userScreens.menu.startOver'),
      kind: RBtnKind.line,
      height: btnH,
      onTap: flow.startOver,
    );
    final continueButton = RBtn(
      key: const ValueKey('idle-continue'),
      label: kx.t('userScreens.idle.continueButton'),
      height: btnH,
      onTap: flow.stillHere,
    );
    final body = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          kx.t('userScreens.idle.title'),
          textAlign: TextAlign.center,
          style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.secondary),
        ),
        SizedBox(height: .5.em),
        Text(
          '${kx.L('سيتم مسح طلبك خلال', 'Your order will be cleared in')} ${kx.number(flow.idleLeft)} ${kx.L('ثانية.', 'seconds.')}',
          textAlign: TextAlign.center,
          style: kx.f(KType.body.em, c: p.textMuted),
        ),
        SizedBox(height: 1.em),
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
              Expanded(child: startOverButton),
              SizedBox(width: .45.em),
              Expanded(flex: 2, child: continueButton),
            ],
          ),
      ],
    );
    if (f.compact || f.wide) {
      return kOverlay(
        f: f,
        child: Container(
          padding: f.compact ? EdgeInsets.fromLTRB(.8.em, 1.em, .8.em, 1.em) : EdgeInsets.fromLTRB(1.2.em, 1.3.em, 1.2.em, 1.em),
          decoration: BoxDecoration(
            color: p.surface,
            borderRadius: f.wide ? BorderRadius.circular(1.em) : BorderRadius.vertical(top: Radius.circular(1.em)),
          ),
          child: body,
        ),
      );
    }
    return Positioned(
      top: 15.em,
      left: 2.25.em,
      right: 2.25.em,
      child: Container(
        padding: EdgeInsets.fromLTRB(1.2.em, 1.3.em, 1.2.em, 1.em),
        decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(1.em)),
        child: body,
      ),
    );
  }
}
