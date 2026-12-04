import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import 'r_parts.dart';
import '../../design/kiosk_type.dart';

/// The menu: the band with its curve, the category column, the white stage
/// of product tiles, and the cart bar.
class RMenu extends StatelessWidget {
  const RMenu({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final f = KFrameScope.of(context);
    if (f.compact) return _RMenuCompact(flow: flow);
    if (f.wide) return _RMenuWide(flow: flow);
    // The kiosk, and a tablet in portrait with two columns of tiles.
    final kx = KxScope.of(context);
    final p = kx.p;
    final cat = restaurantCategories[flow.category];
    final items = productsIn(flow.category);
    final medium = f.layout == KLayout.medium;
    return Stack(
      children: [
        Positioned.fill(child: ColoredBox(color: p.menuGround)),
        // The body: the category column and the stage.
        Positioned(
          top: 7.em,
          bottom: 0,
          left: 0,
          right: 0,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(
                width: 5.25.em,
                // A tablet in portrait is shorter than the kiosk: there the rail scrolls.
                child: medium
                    ? SingleChildScrollView(
                        padding: EdgeInsets.only(bottom: 5.75.em),
                        child: Padding(
                          padding: EdgeInsets.only(top: 2.6.em),
                          child: Column(
                            children: [
                              for (var i = 0; i < restaurantCategories.length; i++) ...[
                                _Category(
                                  key: ValueKey('cat-$i'),
                                  art: restaurantCategories[i].art,
                                  label: restaurantCategories[i].name.pick(kx.isEnglish),
                                  on: i == flow.category,
                                  onTap: () => flow.pickCategory(i),
                                ),
                                SizedBox(height: .55.em),
                              ],
                              if (kx.b('hardware.scanner.enabled'))
                                _Category(art: '▦', label: kx.L('امسح', 'Scan'), on: false, scan: true, onTap: null),
                            ],
                          ),
                        ),
                      )
                    : Padding(
                        padding: EdgeInsets.only(top: 2.6.em),
                        child: Column(
                          children: [
                            for (var i = 0; i < restaurantCategories.length; i++) ...[
                              _Category(
                                key: ValueKey('cat-$i'),
                                art: restaurantCategories[i].art,
                                label: restaurantCategories[i].name.pick(kx.isEnglish),
                                on: i == flow.category,
                                onTap: () => flow.pickCategory(i),
                              ),
                              SizedBox(height: .55.em),
                            ],
                            if (kx.b('hardware.scanner.enabled'))
                              _Category(art: '▦', label: kx.L('امسح', 'Scan'), on: false, scan: true, onTap: null),
                          ],
                        ),
                      ),
              ),
              Expanded(
                child: Container(
                  decoration: BoxDecoration(
                    color: p.background,
                    borderRadius: BorderRadiusDirectional.only(topStart: Radius.circular(1.1.em)),
                    boxShadow: [drop(-.1.em, .65.em, const Color(0x12000000))],
                  ),
                  padding: EdgeInsets.fromLTRB(1.05.em, 2.25.em, 1.05.em, 0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(cat.name.pick(kx.isEnglish), style: kx.f(KType.title.em, w: FontWeight.w700)),
                      SizedBox(height: 1.15 * .45.em),
                      Expanded(
                        child: GridView.builder(
                          padding: EdgeInsets.only(bottom: 6.2.em),
                          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: medium ? 2 : 3,
                            crossAxisSpacing: .6.em,
                            mainAxisSpacing: .85.em,
                            childAspectRatio: 316 / 456,
                          ),
                          itemCount: items.length,
                          itemBuilder: (context, i) => RTile(
                            key: ValueKey('tile-${items[i].id}'),
                            product: items[i],
                            count: flow.cart.qtyOf(items[i].id),
                            onTap: () => flow.addProduct(items[i]),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: 8.9.em,
          child: _Band(flow: flow),
        ),
        PositionedDirectional(
          bottom: 6.em,
          start: 5.6.em,
          child: _SoundChip(flow: flow, tap: medium ? kTap(context) : null),
        ),
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          height: 5.75.em,
          child: RCartBar(flow: flow),
        ),
      ],
    );
  }
}

/// The menu on a phone: the band, the categories as a grid of buttons, two
/// columns of tiles, the cart bar. No rail.
class _RMenuCompact extends StatelessWidget {
  const _RMenuCompact({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final cat = restaurantCategories[flow.category];
    final items = productsIn(flow.category);
    final tap = kTap(context);
    final bandH = 10.6.em;
    final barH = 4.6.em;
    final gap = .3.em;
    return Stack(
      children: [
        Positioned.fill(child: ColoredBox(color: p.background)),
        Positioned(
          top: bandH - 1.75.em,
          bottom: 0,
          left: 0,
          right: 0,
          child: Padding(
            padding: EdgeInsets.fromLTRB(.6.em, 2.15.em, .6.em, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                LayoutBuilder(
                  builder: (context, c) {
                    final w = (c.maxWidth - 3 * gap) / 4;
                    return Wrap(
                      spacing: gap,
                      runSpacing: gap,
                      children: [
                        for (var i = 0; i < restaurantCategories.length; i++)
                          SizedBox(
                            width: w,
                            child: _CatButton(
                              key: ValueKey('cat-$i'),
                              art: restaurantCategories[i].art,
                              label: restaurantCategories[i].name.pick(kx.isEnglish),
                              on: i == flow.category,
                              minHeight: tap,
                              onTap: () => flow.pickCategory(i),
                            ),
                          ),
                        if (kx.b('hardware.scanner.enabled'))
                          SizedBox(
                            width: w,
                            child: _CatButton(art: '▦', label: kx.L('امسح', 'Scan'), on: false, scan: true, minHeight: tap, onTap: null),
                          ),
                      ],
                    );
                  },
                ),
                SizedBox(height: .45.em),
                Row(
                  children: [
                    Expanded(
                      child: Text(cat.name.pick(kx.isEnglish), style: kx.f(KType.title.em, w: FontWeight.w700)),
                    ),
                    _SoundChip(flow: flow, tap: tap),
                  ],
                ),
                SizedBox(height: .3.em),
                Expanded(
                  child: GridView.builder(
                    padding: EdgeInsets.only(bottom: barH + .6.em),
                    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: menuColumns(f, 0),
                      crossAxisSpacing: .45.em,
                      mainAxisSpacing: .6.em,
                      childAspectRatio: 316 / 540,
                    ),
                    itemCount: items.length,
                    itemBuilder: (context, i) => RTile(
                      key: ValueKey('tile-${items[i].id}'),
                      product: items[i],
                      count: flow.cart.qtyOf(items[i].id),
                      onTap: () => flow.addProduct(items[i]),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: bandH,
          child: _Band(flow: flow),
        ),
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          height: barH,
          child: RCartBar(flow: flow),
        ),
      ],
    );
  }
}

/// The menu in wide: a low band, the rail at the start, the grid of tiles
/// (3 to 5 columns), and the cart panel at the end.
class _RMenuWide extends StatelessWidget {
  const _RMenuWide({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final cat = restaurantCategories[flow.category];
    final items = productsIn(flow.category);
    final tap = kTap(context);
    final bandH = 6.em;
    final barH = 5.75.em;
    return Stack(
      children: [
        Positioned.fill(child: ColoredBox(color: p.menuGround)),
        Positioned(
          top: bandH - 1.em,
          bottom: 0,
          left: 0,
          right: 0,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(
                width: kWideRail.em,
                child: SingleChildScrollView(
                  padding: EdgeInsets.only(top: 1.6.em, bottom: barH),
                  child: Column(
                    children: [
                      for (var i = 0; i < restaurantCategories.length; i++) ...[
                        _Category(
                          key: ValueKey('cat-$i'),
                          art: restaurantCategories[i].art,
                          label: restaurantCategories[i].name.pick(kx.isEnglish),
                          on: i == flow.category,
                          onTap: () => flow.pickCategory(i),
                        ),
                        SizedBox(height: .45.em),
                      ],
                      if (kx.b('hardware.scanner.enabled'))
                        _Category(art: '▦', label: kx.L('امسح', 'Scan'), on: false, scan: true, onTap: null),
                    ],
                  ),
                ),
              ),
              Expanded(
                child: Container(
                  decoration: BoxDecoration(
                    color: p.background,
                    borderRadius: BorderRadiusDirectional.only(topStart: Radius.circular(1.1.em)),
                    boxShadow: [drop(-.1.em, .65.em, const Color(0x12000000))],
                  ),
                  padding: EdgeInsets.fromLTRB(kWidePad.em, 1.6.em, kWidePad.em, 0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(cat.name.pick(kx.isEnglish), style: kx.f(KType.title.em, w: FontWeight.w700)),
                          ),
                          _SoundChip(flow: flow, tap: tap),
                        ],
                      ),
                      SizedBox(height: .45.em),
                      Expanded(
                        child: GridView.builder(
                          padding: EdgeInsets.only(bottom: barH + .6.em),
                          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: menuColumns(f, menuGridEm(f)),
                            crossAxisSpacing: .45.em,
                            mainAxisSpacing: .6.em,
                            childAspectRatio: 316 / 456,
                          ),
                          itemCount: items.length,
                          itemBuilder: (context, i) => RTile(
                            key: ValueKey('tile-${items[i].id}'),
                            product: items[i],
                            count: flow.cart.qtyOf(items[i].id),
                            onTap: () => flow.addProduct(items[i]),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              SizedBox(width: kWidePanel.em),
            ],
          ),
        ),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: bandH,
          child: _WideBand(flow: flow),
        ),
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          height: barH,
          child: RCartBar(flow: flow),
        ),
      ],
    );
  }
}

/// A category on a phone: its art over its name, in a grid of four across.
class _CatButton extends StatelessWidget {
  const _CatButton({
    super.key,
    required this.art,
    required this.label,
    required this.on,
    required this.minHeight,
    required this.onTap,
    this.scan = false,
  });
  final String art;
  final String label;
  final bool on;
  final bool scan;
  final double minHeight;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    return Tap(
      onTap: onTap,
      child: Container(
        constraints: BoxConstraints(minHeight: minHeight),
        padding: EdgeInsets.symmetric(horizontal: .2.em, vertical: .25.em),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(.5.em),
          gradient: on ? kbRed(kx) : null,
          color: on ? null : p.surface,
          border: on ? null : Border.all(width: .05.em, color: p.border),
          boxShadow: on ? [drop(.15.em, 0, cmix(p.primary, .3))] : null,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            scan ? Text(art, style: kx.f(.8.em, c: p.textMuted, height: 1)) : Emoji(art, .8.em),
            SizedBox(height: .1.em),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                label,
                maxLines: 1,
                style: kx.f(KType.caption.em, w: on ? FontWeight.w700 : FontWeight.w400, c: on ? p.onPrimary : p.textMuted, height: 1.2),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The sound on/off chip; [tap], when given, is its least side (outside the kiosk).
class _SoundChip extends StatelessWidget {
  const _SoundChip({required this.flow, this.tap});
  final KioskFlow flow;
  final double? tap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    return Tap(
      onTap: kx.b('kioskBehavior.tapSound') ? flow.toggleSound : null,
      child: _Chip(text: kx.b('kioskBehavior.tapSound') && flow.soundOn ? '🔊' : '🔇', tap: tap),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({required this.text, this.tap});
  final String text;
  final double? tap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final fs = .45.em;
    final side = tap;
    if (side != null) {
      return Container(
        constraints: BoxConstraints(minWidth: side, minHeight: side),
        decoration: BoxDecoration(
          color: kx.p.background,
          borderRadius: BorderRadius.circular(999),
          boxShadow: [drop(fs * .05, fs * .3, const Color(0x1A000000))],
        ),
        child: Center(widthFactor: 1, heightFactor: 1, child: Text(text, style: kx.f(fs))),
      );
    }
    return Container(
      padding: EdgeInsets.symmetric(horizontal: fs * .7, vertical: fs * .3),
      decoration: BoxDecoration(
        color: kx.p.background,
        borderRadius: BorderRadius.circular(999),
        boxShadow: [drop(fs * .05, fs * .3, const Color(0x1A000000))],
      ),
      child: Text(text, style: kx.f(fs)),
    );
  }
}

/// The band: the logo, "start over", the slogans and the featured meal, in turn.
class _Band extends StatelessWidget {
  const _Band({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    const white = Color(0xFFFFFFFF);
    final overFs = .42.em;
    final each = kx.seconds('userScreens.menu.bandSeconds');
    // Outside the kiosk: tappables at least kTap, the slogans stop before the
    // featured meal, and on a phone that meal is smaller and the slogan may wrap.
    final f = KFrameScope.of(context);
    final kiosk = f.layout == KLayout.kiosk;
    final tap = kiosk ? null : kTap(context);
    final artSide = f.compact ? 3.4.em : 5.9.em;
    return Container(
      decoration: BoxDecoration(
        gradient: cssLinear(135, [p.secondaryLift, p.secondary, p.secondaryDeep], const [0, .45, 1]),
        borderRadius: BorderRadius.vertical(bottom: Radius.elliptical(13.5.em, 1.75.em)),
        boxShadow: [drop(.35.em, .9.em, cmix(p.shadow, .28))],
      ),
      child: ValueListenableBuilder<int>(
        valueListenable: flow.clock,
        builder: (context, t, _) {
          final slide = (t ~/ each) % restaurantFeatured.length;
          final featured = productById(restaurantFeatured[slide]);
          return Stack(
            children: [
              PositionedDirectional(top: .55.em, start: .9.em, width: 2.3.em, height: 2.3.em, child: _bandLogo(kx)),
              PositionedDirectional(top: 1.3 * overFs, end: 1.15 * overFs, child: _startOver(kx, flow, tap)),
              PositionedDirectional(
                top: 3.25.em,
                start: .9.em,
                width: kiosk ? 14.em : null,
                end: kiosk ? null : artSide + (f.compact ? 1.3.em : 2.1.em),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      kx.t('userScreens.menu.sloganPrimary'),
                      maxLines: f.compact ? 2 : 1,
                      overflow: TextOverflow.ellipsis,
                      softWrap: false,
                      style: kx.f(KType.title.em, w: FontWeight.w900, c: white, height: 1.1),
                    ),
                    SizedBox(height: .2.em),
                    Text(
                      kx.t('userScreens.menu.sloganSecondary'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      softWrap: false,
                      style: kx.f(KType.small.em, c: p.accentSoft),
                    ),
                    SizedBox(height: .45.em),
                    _orderPill(kx, flow, featured, tap),
                    SizedBox(height: .45.em),
                    _dots(slide),
                  ],
                ),
              ),
              PositionedDirectional(
                top: f.compact ? 3.25.em : 2.4.em,
                end: f.compact ? .9.em : 1.2.em,
                child: _featuredArt(kx, featured, artSide, f.compact ? 1.85.em : 3.2.em),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// The band in wide: one row, low, over the rail, the stage and the cart panel.
class _WideBand extends StatelessWidget {
  const _WideBand({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    const white = Color(0xFFFFFFFF);
    final each = kx.seconds('userScreens.menu.bandSeconds');
    final tap = kTap(context);
    return Container(
      padding: EdgeInsetsDirectional.fromSTEB(.9.em, .35.em, .9.em, 1.em),
      decoration: BoxDecoration(
        gradient: cssLinear(135, [p.secondaryLift, p.secondary, p.secondaryDeep], const [0, .45, 1]),
        borderRadius: BorderRadius.vertical(bottom: Radius.elliptical(24.em, 1.em)),
        boxShadow: [drop(.35.em, .9.em, cmix(p.shadow, .28))],
      ),
      child: ValueListenableBuilder<int>(
        valueListenable: flow.clock,
        builder: (context, t, _) {
          final slide = (t ~/ each) % restaurantFeatured.length;
          final featured = productById(restaurantFeatured[slide]);
          return Row(
            children: [
              SizedBox(width: 2.3.em, height: 2.3.em, child: _bandLogo(kx)),
              SizedBox(width: .7.em),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      kx.t('userScreens.menu.sloganPrimary'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      softWrap: false,
                      style: kx.f(KType.title.em, w: FontWeight.w900, c: white, height: 1.1),
                    ),
                    SizedBox(height: .15.em),
                    Text(
                      kx.t('userScreens.menu.sloganSecondary'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      softWrap: false,
                      style: kx.f(KType.small.em, c: p.accentSoft),
                    ),
                    SizedBox(height: .3.em),
                    _dots(slide),
                  ],
                ),
              ),
              SizedBox(width: .6.em),
              _orderPill(kx, flow, featured, tap),
              SizedBox(width: .6.em),
              _featuredArt(kx, featured, 3.6.em, 2.em),
              SizedBox(width: .6.em),
              _startOver(kx, flow, tap),
            ],
          );
        },
      ),
    );
  }
}

/// The design's logo in the band, or its name on a light plate.
Widget _bandLogo(Kx kx) => MediaImage(
  kx.logo,
  fallback: Center(
    child: Container(
      padding: EdgeInsets.all(.4 * .4.em),
      decoration: BoxDecoration(color: kx.p.background, borderRadius: BorderRadius.circular(.6 * .4.em)),
      child: brandWord(kx, .4.em),
    ),
  ),
);

/// [text] centred in a box at least [tap] tall (as it is without [tap]).
Widget _tapText(double? tap, Widget text) => tap == null ? text : Center(widthFactor: 1, heightFactor: 1, child: text);

/// "Start over", outlined on the band.
Widget _startOver(Kx kx, KioskFlow flow, double? tap) {
  final overFs = .42.em;
  return Tap(
    key: const ValueKey('start-over'),
    onTap: flow.startOver,
    child: Container(
      constraints: tap == null ? null : BoxConstraints(minHeight: tap),
      padding: EdgeInsets.symmetric(horizontal: 1.2 * overFs, vertical: .55 * overFs),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        border: Border.all(width: .11 * overFs, color: const Color(0xB3FFFFFF)),
      ),
      child: _tapText(tap, Text('↻ ${kx.t('userScreens.menu.startOver')}', style: kx.f(overFs, c: const Color(0xFFFFFFFF)))),
    ),
  );
}

/// The featured meal's price and its "order" button, on a white pill.
Widget _orderPill(Kx kx, KioskFlow flow, Product featured, double? tap) {
  final overFs = .42.em;
  return Container(
    padding: EdgeInsetsDirectional.fromSTEB(.55.em, .15.em, .15.em, .15.em),
    decoration: BoxDecoration(color: const Color(0xFFFFFFFF), borderRadius: BorderRadius.circular(999)),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Money(featured.price, style: kbPrice(kx, .6.em)),
        SizedBox(width: .45.em),
        Tap(
          key: const ValueKey('band-order'),
          onTap: () => flow.addProduct(featured),
          child: Container(
            constraints: tap == null ? null : BoxConstraints(minHeight: tap),
            padding: EdgeInsets.symmetric(horizontal: 1.2 * overFs, vertical: .55 * overFs),
            decoration: BoxDecoration(gradient: kbRed(kx), borderRadius: BorderRadius.circular(999)),
            child: _tapText(
              tap,
              Text(
                '${kx.t('userScreens.menu.orderButton')} ${forward(kx)}',
                style: kx.f(overFs, w: FontWeight.w700, c: kx.p.onPrimary),
              ),
            ),
          ),
        ),
      ],
    ),
  );
}

/// Which featured meal is showing: a dash for it, a dot for each other.
Widget _dots(int slide) => Row(
  children: [
    for (var i = 0; i < restaurantFeatured.length; i++)
      Container(
        margin: EdgeInsetsDirectional.only(end: .2.em),
        width: i == slide ? .6.em : .2.em,
        height: .2.em,
        decoration: BoxDecoration(
          color: i == slide ? const Color(0xFFFFFFFF) : const Color(0x8CFFFFFF),
          borderRadius: BorderRadius.circular(.1.em),
        ),
      ),
  ],
);

/// The featured meal on its plate, [side] across, its art [art] tall.
Widget _featuredArt(Kx kx, Product featured, double side, double art) => AnimatedSwitcher(
  duration: const Duration(milliseconds: 400),
  child: Container(
    key: ValueKey(featured.id),
    width: side,
    height: side,
    alignment: Alignment.center,
    decoration: BoxDecoration(shape: BoxShape.circle, color: kx.p.surface2, boxShadow: [drop(.45.em, 1.em, cmix(kx.p.shadow, .35))]),
    child: Emoji(featured.art, art),
  ),
);

class _Category extends StatelessWidget {
  const _Category({super.key, required this.art, required this.label, required this.on, required this.onTap, this.scan = false});
  final String art;
  final String label;
  final bool on;
  final bool scan;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    return Tap(
      onTap: onTap,
      child: Container(
        width: 4.5.em,
        padding: EdgeInsets.only(top: .45.em, bottom: .55.em),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(.7.em),
          gradient: on ? kbRed(kx) : null,
          boxShadow: on ? [drop(.2.em, 0, cmix(p.primary, .3))] : null,
        ),
        child: Column(
          children: [
            Container(
              width: 2.15.em,
              height: 2.15.em,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: on ? const Color(0xFFFFFFFF) : (scan ? null : p.surface),
                border: on ? null : Border.all(width: .05.em, color: p.border),
              ),
              child: scan ? Text(art, style: kx.f(KType.title.em, c: p.textMuted, height: 1)) : Emoji(art, 1.05.em),
            ),
            SizedBox(height: .3.em),
            Text(
              label,
              textAlign: TextAlign.center,
              maxLines: 2,
              style: kx.f(KType.caption.em, w: on ? FontWeight.w700 : FontWeight.w400, c: on ? p.onPrimary : p.textMuted, height: 1.2),
            ),
          ],
        ),
      ),
    );
  }
}

/// A product tile (`.kb-tile`): the picture, the name, the calories, the price and the plus.
class RTile extends StatelessWidget {
  const RTile({super.key, required this.product, required this.onTap, this.count = 0, this.picked = false, this.addOn = false});
  final Product product;
  final VoidCallback onTap;
  final int count;
  final bool picked;
  final bool addOn;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final on = count > 0 || picked;
    final nameFs = .42.em;
    final priceFs = .5.em;
    final plusFs = .9.em;
    return Tap(
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          color: const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(.8.em),
          boxShadow: [drop(.2.em, .5.em, on ? cmix(p.primary, .22) : cmix(p.shadow, .13))],
        ),
        foregroundDecoration: ring(on ? .12.em : .03.em, on ? p.primary : p.edge, radius: BorderRadius.circular(.8.em)),
        clipBehavior: Clip.antiAlias,
        child: Stack(
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  flex: 58,
                  child: Container(
                    decoration: BoxDecoration(gradient: down(p.surface2, p.surface)),
                    alignment: Alignment.center,
                    child: Emoji(product.art, 2.3.em),
                  ),
                ),
                Expanded(
                  flex: 42,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: EdgeInsets.fromLTRB(.7 * nameFs, .55 * nameFs, .7 * nameFs, 0),
                        child: Text(
                          product.name.pick(kx.isEnglish),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: kx.f(nameFs, w: FontWeight.w600, height: 1.3),
                        ),
                      ),
                      if (kx.b('userScreens.menu.showCalories'))
                        Padding(
                          padding: EdgeInsetsDirectional.only(start: .7.em, top: .25.em),
                          child: Container(
                            padding: EdgeInsets.symmetric(horizontal: .32.em * .7, vertical: .32.em * .2),
                            decoration: BoxDecoration(color: p.surface2, borderRadius: BorderRadius.circular(999)),
                            child: Text(
                              '${kx.number(product.kcal)} kcal',
                              textDirection: TextDirection.ltr,
                              style: kx.f(KType.micro.em, c: p.textFaint, font: KFont.latin),
                            ),
                          ),
                        ),
                      const Spacer(),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Expanded(
                            child: Padding(
                              padding: EdgeInsets.fromLTRB(.8 * priceFs, 0, .8 * priceFs, .7 * priceFs),
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: AlignmentDirectional.centerStart,
                                child: Money(product.price, prefix: addOn ? '+' : '', style: kbPrice(kx, priceFs)),
                              ),
                            ),
                          ),
                          Container(
                            width: 1.6 * plusFs,
                            height: 1.45 * plusFs,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              gradient: kbRed(kx),
                              borderRadius: BorderRadiusDirectional.only(topStart: Radius.circular(.7 * plusFs)),
                            ),
                            child: Text(
                              picked ? '✓' : '+',
                              style: kx.f(plusFs, w: FontWeight.w600, c: p.onPrimary, height: 1),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (count > 0)
              PositionedDirectional(
                top: .3 * .4.em,
                start: .3 * .4.em,
                child: Container(
                  width: 1.5 * .4.em,
                  height: 1.5 * .4.em,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: p.primary,
                    border: Border.all(width: 1.3, color: const Color(0xFFFFFFFF)),
                  ),
                  child: Text(
                    kx.number(count),
                    style: kx.f(KType.caption.em, w: FontWeight.w800, c: p.onPrimary, font: KFont.latin, height: 1),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// The cart bar: the bag and its count, the total, "review order".
class RCartBar extends StatelessWidget {
  const RCartBar({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final empty = flow.cart.isEmpty;
    final badgeFs = .45.em;
    final compact = KFrameScope.of(context).compact;
    return Container(
      padding: compact ? EdgeInsets.fromLTRB(.6.em, .6.em, .6.em, 0) : EdgeInsets.fromLTRB(1.1.em, .9.em, 1.1.em, 0),
      decoration: BoxDecoration(
        gradient: down(p.background, p.surface),
        borderRadius: BorderRadius.vertical(top: Radius.elliptical(13.5.em, 1.15.em)),
        boxShadow: [drop(-.3.em, 1.em, cmix(p.shadow, .12))],
      ),
      child: Row(
        children: [
          SizedBox(
            width: 2.2.em,
            height: 2.2.em,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  alignment: Alignment.center,
                  decoration: BoxDecoration(shape: BoxShape.circle, gradient: kbRed(kx)),
                  child: Emoji('🛍', .9.em),
                ),
                PositionedDirectional(
                  top: -.15 * badgeFs,
                  start: -.15 * badgeFs,
                  child: Container(
                    constraints: BoxConstraints(minWidth: 1.5 * badgeFs),
                    height: 1.5 * badgeFs,
                    padding: EdgeInsets.symmetric(horizontal: .3 * badgeFs),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: p.text,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(width: .15 * badgeFs, color: const Color(0xFFFFFFFF)),
                    ),
                    child: Text(
                      kx.number(flow.cart.count),
                      style: kx.f(badgeFs, w: FontWeight.w800, c: const Color(0xFFFFFFFF), font: KFont.latin, height: 1),
                    ),
                  ),
                ),
              ],
            ),
          ),
          SizedBox(width: .45.em),
          // The total takes the room between the bag and "review order", and is the one part of the
          // bar that may give way: from three digits ("108.00") it no longer fits at its size, so it
          // shrinks rather than overflow. A total that fits keeps its size.
          Expanded(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Money(
                  flow.cart.total,
                  style: kx.f(KType.heading.em, w: FontWeight.w800, font: KFont.latin),
                ),
              ),
            ),
          ),
          Opacity(
            opacity: empty ? .45 : 1,
            child: Tap(
              key: const ValueKey('review-order'),
              onTap: empty ? null : flow.openCart,
              child: Container(
                height: 2.6.em,
                padding: EdgeInsetsDirectional.only(start: 1.1.em, end: .3.em),
                decoration: BoxDecoration(
                  gradient: kbRed(kx),
                  borderRadius: BorderRadius.circular(.9.em),
                  boxShadow: [drop(.2.em, 0, cmix(p.primary, .3))],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      kx.t('userScreens.menu.reviewOrder'),
                      style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, c: p.onPrimary),
                    ),
                    SizedBox(width: .45.em),
                    Container(
                      width: 1.7 * .9.em,
                      height: 1.7 * .9.em,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0x2EFFFFFF)),
                      child: Text(forward(kx), style: kx.f(KType.subtitle.em, c: p.onPrimary, height: 1)),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
