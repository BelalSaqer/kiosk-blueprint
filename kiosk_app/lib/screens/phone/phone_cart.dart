// The phone's cart (the mockup's KCart): a band in the secondary colour with a
// round chevron to close it, and a white panel: "My order", how many items, a
// row per line (art, name, category, Remove, − qty +, price), and on a band
// attached to the panel's bottom the total with "VAT included", "Continue to
// payment" with the amount, and "Back to menu". A short cart leaves its room
// between the last row and that band. No coupon scan on a guest's phone.

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../common/count_words.dart';
import '../common/drink_art.dart';
import '../kiosk_layout.dart';
import 'phone_icons.dart';
import 'phone_parts.dart';

class PhoneCart extends StatelessWidget {
  const PhoneCart({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    final tap = kTap(context);
    if (kPhoneLandscape(context)) return _SidewaysCart(flow: flow);
    return Positioned.fill(
      child: ColoredBox(
        color: p.secondary,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              height: 3.em,
              alignment: Alignment.bottomCenter,
              padding: EdgeInsets.only(bottom: .3.em),
              child: PhoneCircleButton(
                key: const ValueKey('cart-close'),
                icon: PhoneIcons.chevronDown,
                bg: const Color(0xFFFFFFFF),
                ink: p.text,
                side: tap,
                onTap: flow.backToMenu,
              ),
            ),
            Expanded(
              child: Container(
                padding: EdgeInsets.only(top: .8.em),
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  color: p.background,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(1.em)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: EdgeInsets.symmetric(horizontal: .7.em),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            kx.L('طلبي', 'My order'),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: pf(kx, 1.15.em, w: FontWeight.w900, c: p.text, height: 1.2),
                          ),
                          SizedBox(height: .2.em),
                          Text((kx.isCafe ? drinksText : itemsText)(kx, cart.count), style: pf(kx, .45.em, c: p.textMuted)),
                        ],
                      ),
                    ),
                    SizedBox(height: .2.em),
                    // As tall as its rows, from the top; a long cart scrolls here.
                    Expanded(
                      child: Align(
                        alignment: Alignment.topCenter,
                        child: ListView.builder(
                          key: const ValueKey('cart-lines'),
                          shrinkWrap: true,
                          padding: EdgeInsets.symmetric(horizontal: .7.em),
                          itemCount: cart.lines.length,
                          itemBuilder: (context, i) => _Line(flow: flow, index: i),
                        ),
                      ),
                    ),
                    _TotalBand(flow: flow),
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

/// The cart on a phone held sideways: the lines on the start side, scrolling
/// under "My order" and the chevron; the total band as a column at the end, its
/// checkout always on screen.
class _SidewaysCart extends StatelessWidget {
  const _SidewaysCart({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    final tap = kTap(context);
    return Positioned.fill(
      child: ColoredBox(
        color: p.background,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: EdgeInsetsDirectional.fromSTEB(.7.em, .3.em, .4.em, .1.em),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text.rich(
                            TextSpan(
                              children: [
                                TextSpan(
                                  text: kx.L('طلبي', 'My order'),
                                  style: pf(kx, 1.em, w: FontWeight.w900, c: p.text, height: 1.2),
                                ),
                                TextSpan(
                                  text: '   ${(kx.isCafe ? drinksText : itemsText)(kx, cart.count)}',
                                  style: pf(kx, .45.em, c: p.textMuted),
                                ),
                              ],
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        PhoneCircleButton(
                          key: const ValueKey('cart-close'),
                          icon: PhoneIcons.chevronDown,
                          bg: p.surface,
                          ink: p.text,
                          side: tap,
                          onTap: flow.backToMenu,
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: ListView.builder(
                      key: const ValueKey('cart-lines'),
                      padding: EdgeInsets.fromLTRB(.7.em, 0, .7.em, .4.em),
                      itemCount: cart.lines.length,
                      itemBuilder: (context, i) => _Line(flow: flow, index: i),
                    ),
                  ),
                ],
              ),
            ),
            SizedBox(
              width: 11.em,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: p.surface,
                  border: BorderDirectional(
                    start: BorderSide(width: .04.em, color: p.border),
                  ),
                ),
                child: LayoutBuilder(
                  builder: (context, box) => SingleChildScrollView(
                    child: ConstrainedBox(
                      constraints: BoxConstraints(minHeight: box.maxHeight),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.end,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [_TotalBand(flow: flow, sideways: true)],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The panel's foot, on the surface colour: the total, the checkout and "Back to menu".
class _TotalBand extends StatelessWidget {
  const _TotalBand({required this.flow, this.sideways = false});
  final KioskFlow flow;

  /// In the sideways cart's end column (no border of its own there).
  final bool sideways;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final cart = flow.cart;
    return Container(
      key: const ValueKey('cart-total-band'),
      padding: EdgeInsets.fromLTRB(.7.em, .55.em, .7.em, .5.em),
      decoration: sideways
          ? null
          : BoxDecoration(
              color: p.surface,
              border: Border(
                top: BorderSide(width: .04.em, color: p.border),
              ),
            ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    kx.L('الإجمالي', 'Total'),
                    style: pf(kx, .55.em, w: FontWeight.w700, c: p.text),
                  ),
                  Text(kx.L('شامل الضريبة', 'VAT included'), style: pf(kx, .4.em, c: p.textMuted)),
                ],
              ),
              SizedBox(width: .5.em),
              Expanded(
                child: Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: phonePrice(kx, cart.total, 1.4.em, c: p.text, w: FontWeight.w900),
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: .5.em),
          _Checkout(flow: flow),
          Center(
            child: PhoneLink(
              key: const ValueKey('back-to-menu'),
              label: kx.t('userScreens.cart.backToMenu'),
              color: p.text,
              size: .42.em,
              onTap: flow.backToMenu,
            ),
          ),
        ],
      ),
    );
  }
}

/// "Continue to payment" with the amount on a chip at its end.
class _Checkout extends StatelessWidget {
  const _Checkout({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final fs = .55.em;
    return Tap(
      key: const ValueKey('checkout'),
      onTap: flow.checkout,
      child: Container(
        constraints: BoxConstraints(minHeight: 1.9.em > kTap(context) ? 1.9.em : kTap(context)),
        padding: EdgeInsetsDirectional.only(start: 1.2 * fs, end: .5 * fs),
        decoration: BoxDecoration(color: p.primary, borderRadius: BorderRadius.circular(999)),
        child: Row(
          children: [
            Expanded(
              child: Text(
                kx.t('userScreens.cart.checkout'),
                maxLines: 2,
                style: pf(kx, fs, w: FontWeight.w800, c: p.onPrimary, height: 1.15),
              ),
            ),
            SizedBox(width: .6 * fs),
            Container(
              padding: EdgeInsets.symmetric(horizontal: .8 * fs, vertical: .35 * fs),
              decoration: BoxDecoration(color: p.secondary, borderRadius: BorderRadius.circular(999)),
              child: phonePrice(kx, flow.cart.total, fs, c: const Color(0xFFFFFFFF)),
            ),
          ],
        ),
      ),
    );
  }
}

/// A line, read as one unit: the art, its name and category with "Remove",
/// all from the top; at the end the compact stepper (the quantity centred
/// between − and +) and, end-aligned under it, the line's price.
class _Line extends StatelessWidget {
  const _Line({required this.flow, required this.index});
  final KioskFlow flow;
  final int index;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    final l = flow.cart.lines[index];
    Widget step(PhoneIcons icon, bool on, VoidCallback onTap, String key) => Tap(
      key: ValueKey(key),
      onTap: onTap,
      child: Container(
        width: tap,
        height: tap,
        alignment: Alignment.center,
        decoration: BoxDecoration(shape: BoxShape.circle, color: on ? p.primary : p.surface),
        child: PhoneIcon(icon, size: tap * .45, color: on ? p.onPrimary : p.text),
      ),
    );
    return Container(
      key: ValueKey('line-$index'),
      padding: EdgeInsets.symmetric(vertical: .5.em),
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(width: .04.em, color: p.border),
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 1.9.em,
            height: 1.9.em,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(.45.em)),
            child: Emoji(lineArt(l), 1.em),
          ),
          SizedBox(width: .45.em),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l.name.pick(kx.isEnglish),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: pf(kx, .55.em, w: FontWeight.w800, c: p.text, height: 1.2),
                ),
                if (l.options.isNotEmpty)
                  Text(
                    l.options.map((o) => o.pick(kx.isEnglish)).join(kx.isEnglish ? ', ' : '، '),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: pf(kx, .4.em, c: p.textMuted),
                  ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // A café drink can be changed (its steps again); any line removed.
                    if (l.cafe != null) ...[
                      Tap(
                        key: ValueKey('edit-$index'),
                        onTap: () => flow.editLine(index),
                        child: tapBox(
                          tap,
                          Text(
                            kx.L('تعديل', 'Edit'),
                            style: pf(kx, .42.em, w: FontWeight.w700, c: p.primary),
                          ),
                          alignment: AlignmentDirectional.centerStart,
                        ),
                      ),
                      SizedBox(width: .5.em),
                    ],
                    Tap(
                      key: ValueKey('remove-$index'),
                      onTap: () => flow.removeLine(index),
                      child: tapBox(
                        tap,
                        Text(
                          kx.L('حذف', 'Remove'),
                          style: pf(kx, .42.em, w: FontWeight.w700, c: p.primary),
                        ),
                        alignment: AlignmentDirectional.centerStart,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          SizedBox(width: .3.em),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  step(PhoneIcons.minus, false, () => flow.changeQty(index, -1), 'minus-$index'),
                  SizedBox(
                    width: 1.1.em,
                    child: Text(
                      kx.number(l.qty),
                      key: ValueKey('qty-$index'),
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      style: pf(kx, .55.em, w: FontWeight.w800, c: p.text, font: KFont.latin),
                    ),
                  ),
                  step(PhoneIcons.plus, true, () => flow.changeQty(index, 1), 'plus-$index'),
                ],
              ),
              SizedBox(height: .25.em),
              Padding(
                padding: EdgeInsetsDirectional.only(end: .1.em),
                child: phonePrice(kx, l.total, .55.em, c: p.text),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
