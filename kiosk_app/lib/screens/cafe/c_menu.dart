import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import 'c_parts.dart';
import '../../design/kiosk_type.dart';

const _white = Color(0xFFFFFFFF);
const _black = Color(0xFF000000);

/// The café menu: the head with the brand, the rail of categories at the
/// side, the cream stage of cup tiles, and the cart bar.
class CMenu extends StatelessWidget {
  const CMenu({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final f = KFrameScope.of(context);
    if (f.compact) return _CMenuCompact(flow: flow);
    if (f.wide) return _CMenuWide(flow: flow);
    // The kiosk, and a tablet in portrait: the stage beside the rail, two columns there.
    final kx = KxScope.of(context);
    final p = kx.p;
    final cat = cafeCategories[flow.category];
    final drinks = drinksIn(flow.category);
    final medium = f.layout == KLayout.medium;
    final stageW = medium ? f.canvas.width - 5.25.em : 21.75.em;
    final tileW = (stageW - 2 * 1.05.em - (medium ? 1 : 2) * .6.em) / (medium ? 2 : 3);
    final rail = Column(
      children: [
        for (var i = 0; i < cafeCategories.length; i++) ...[
          _Cat(
            key: ValueKey('cat-$i'),
            label: cafeCategories[i].name.pick(kx.isEnglish),
            on: i == flow.category,
            onTap: () => flow.pickCategory(i),
          ),
          SizedBox(height: .3.em),
        ],
        if (kx.b('hardware.scanner.enabled')) _Cat(label: '▦ ${kx.L('امسح', 'Scan')}', on: false, onTap: null),
      ],
    );
    return Stack(
      children: [
        const Positioned.fill(child: CField(frame: false)),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: 4.95.em,
          child: _Head(flow: flow),
        ),
        // A tablet in portrait is shorter than the kiosk: there the rail scrolls above the cart bar.
        if (medium)
          PositionedDirectional(
            top: 5.05.em,
            bottom: 5.4.em,
            end: .25.em,
            width: 4.55.em,
            child: SingleChildScrollView(child: rail),
          )
        else
          PositionedDirectional(top: 5.05.em, end: .25.em, width: 4.55.em, child: rail),
        PositionedDirectional(
          top: 4.95.em,
          bottom: 0,
          start: 0,
          width: stageW,
          child: Container(
            padding: EdgeInsets.fromLTRB(1.05.em, 1.4.em, 1.05.em, 0),
            decoration: BoxDecoration(
              gradient: down(cmix(_white, .6, p.background), p.menuGround),
              borderRadius: BorderRadiusDirectional.only(topEnd: Radius.circular(1.4.em)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(cat.name.pick(kx.isEnglish), style: kx.f(KType.title.em, w: FontWeight.w800, height: 1.1)),
                          Text(cat.name.pick(!kx.isEnglish), style: kx.f(KType.body.em, c: p.textMuted, other: true)),
                        ],
                      ),
                    ),
                    Padding(
                      padding: EdgeInsets.only(top: 1.4 * .4.em),
                      child: CChip('${kx.number(drinks.length)} ${kx.L('مشروبات', 'drinks')}'),
                    ),
                  ],
                ),
                SizedBox(height: .6.em),
                Expanded(
                  child: GridView.builder(
                    padding: EdgeInsets.only(bottom: 6.em),
                    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: medium ? 2 : 3,
                      crossAxisSpacing: .6.em,
                      mainAxisSpacing: .85.em,
                      childAspectRatio: tileW / 9.2.em,
                    ),
                    itemCount: drinks.length,
                    itemBuilder: (context, i) => _Tile(
                      key: ValueKey('tile-${drinks[i].id}'),
                      drink: drinks[i],
                      count: flow.cart.lines.where((l) => l.cafe?.drinkId == drinks[i].id).fold(0, (n, l) => n + l.qty),
                      onTap: () => flow.openDrink(drinks[i]),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          height: 5.4.em,
          child: CCartBar(flow: flow),
        ),
      ],
    );
  }
}

/// The café stage's heading: the category in both languages and how many drinks it has.
Widget _stageHeading(Kx kx, MenuCategory cat, int count) => Row(
  crossAxisAlignment: CrossAxisAlignment.start,
  children: [
    Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(cat.name.pick(kx.isEnglish), style: kx.f(KType.title.em, w: FontWeight.w800, height: 1.1)),
          Text(cat.name.pick(!kx.isEnglish), style: kx.f(KType.body.em, c: kx.p.textMuted, other: true)),
        ],
      ),
    ),
    Padding(
      padding: EdgeInsets.only(top: 1.4 * .4.em),
      child: CChip('${kx.number(count)} ${kx.L('مشروبات', 'drinks')}'),
    ),
  ],
);

/// The café stage's grid of cups: [columns] across the room it gets, tiles [tileH] tall.
Widget _cupGrid(
  KioskFlow flow,
  List<Drink> drinks, {
  required int columns,
  required double gap,
  required double tileH,
  required double bottom,
}) => LayoutBuilder(
  builder: (context, box) {
    final tileW = (box.maxWidth - (columns - 1) * gap) / columns;
    return GridView.builder(
      padding: EdgeInsets.only(bottom: bottom),
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: columns,
        crossAxisSpacing: gap,
        mainAxisSpacing: .85.em,
        childAspectRatio: tileW / tileH,
      ),
      itemCount: drinks.length,
      itemBuilder: (context, i) => _Tile(
        key: ValueKey('tile-${drinks[i].id}'),
        drink: drinks[i],
        count: flow.cart.lines.where((l) => l.cafe?.drinkId == drinks[i].id).fold(0, (n, l) => n + l.qty),
        onTap: () => flow.openDrink(drinks[i]),
      ),
    );
  },
);

/// The cream stage, rounded at both top corners (outside the kiosk).
BoxDecoration _stage(Kx kx) => BoxDecoration(
  gradient: down(cmix(_white, .6, kx.p.background), kx.p.menuGround),
  borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
);

/// The café menu on a phone: a two-row head, the categories as wrapping chips,
/// two columns of cups, the cart bar. No rail.
class _CMenuCompact extends StatelessWidget {
  const _CMenuCompact({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final cat = cafeCategories[flow.category];
    final drinks = drinksIn(flow.category);
    final tap = kTap(context);
    final headH = 5.em + tap;
    final barH = 5.4.em;
    return Stack(
      children: [
        const Positioned.fill(child: CField(frame: false)),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: headH,
          child: _Head(flow: flow),
        ),
        Positioned(
          top: headH,
          bottom: 0,
          left: 0,
          right: 0,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: EdgeInsets.fromLTRB(.6.em, 0, .6.em, .5.em),
                child: Wrap(
                  spacing: .25.em,
                  runSpacing: .25.em,
                  children: [
                    for (var i = 0; i < cafeCategories.length; i++)
                      _CatChip(
                        key: ValueKey('cat-$i'),
                        label: cafeCategories[i].name.pick(kx.isEnglish),
                        on: i == flow.category,
                        minHeight: tap,
                        onTap: () => flow.pickCategory(i),
                      ),
                    if (kx.b('hardware.scanner.enabled'))
                      _CatChip(label: '▦ ${kx.L('امسح', 'Scan')}', on: false, minHeight: tap, onTap: null),
                  ],
                ),
              ),
              Expanded(
                child: Container(
                  padding: EdgeInsets.fromLTRB(.6.em, 1.em, .6.em, 0),
                  decoration: _stage(kx),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _stageHeading(kx, cat, drinks.length),
                      SizedBox(height: .5.em),
                      Expanded(
                        child: _cupGrid(flow, drinks, columns: 2, gap: .45.em, tileH: 9.8.em, bottom: barH + .5.em),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          height: barH,
          child: CCartBar(flow: flow),
        ),
      ],
    );
  }
}

/// The café menu in wide: the head across, the rail at the start, 3 to 5
/// columns of cups, and the cart panel at the end.
class _CMenuWide extends StatelessWidget {
  const _CMenuWide({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final f = KFrameScope.of(context);
    final cat = cafeCategories[flow.category];
    final drinks = drinksIn(flow.category);
    final headH = 4.95.em;
    final barH = 5.4.em;
    return Stack(
      children: [
        const Positioned.fill(child: CField(frame: false)),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: headH,
          child: _Head(flow: flow),
        ),
        Positioned(
          top: headH,
          bottom: 0,
          left: 0,
          right: 0,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(
                width: kWideRail.em,
                child: SingleChildScrollView(
                  padding: EdgeInsetsDirectional.fromSTEB(.25.em, .1.em, .2.em, barH),
                  child: Column(
                    children: [
                      for (var i = 0; i < cafeCategories.length; i++) ...[
                        _Cat(
                          key: ValueKey('cat-$i'),
                          label: cafeCategories[i].name.pick(kx.isEnglish),
                          on: i == flow.category,
                          onTap: () => flow.pickCategory(i),
                        ),
                        SizedBox(height: .3.em),
                      ],
                      if (kx.b('hardware.scanner.enabled')) _Cat(label: '▦ ${kx.L('امسح', 'Scan')}', on: false, onTap: null),
                    ],
                  ),
                ),
              ),
              Expanded(
                child: Container(
                  padding: EdgeInsets.fromLTRB(kWidePad.em, 1.4.em, kWidePad.em, 0),
                  decoration: _stage(kx),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _stageHeading(kx, cat, drinks.length),
                      SizedBox(height: .6.em),
                      Expanded(
                        child: _cupGrid(
                          flow,
                          drinks,
                          columns: menuColumns(f, menuGridEm(f)),
                          gap: .6.em,
                          tileH: 9.2.em,
                          bottom: barH + .5.em,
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
          bottom: 0,
          left: 0,
          right: 0,
          height: barH,
          child: CCartBar(flow: flow),
        ),
      ],
    );
  }
}

/// A category on a phone: a pill in a wrapping row, at least [minHeight] tall.
class _CatChip extends StatelessWidget {
  const _CatChip({super.key, required this.label, required this.on, required this.minHeight, required this.onTap});
  final String label;
  final bool on;
  final double minHeight;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final fs = .5.em;
    return Tap(
      onTap: onTap,
      child: Container(
        constraints: BoxConstraints(minHeight: minHeight),
        padding: EdgeInsets.symmetric(horizontal: 1.1 * fs),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          color: on ? null : const Color(0x1FFFFFFF),
          gradient: on ? down(_white, p.surface) : null,
          border: on ? null : Border.all(width: 1.5, color: const Color(0x24FFFFFF)),
          boxShadow: on ? [drop(.3 * fs, 0, cmix(p.secondary, .6, _black))] : null,
        ),
        child: Center(
          widthFactor: 1,
          heightFactor: 1,
          child: Text(
            label,
            maxLines: 1,
            style: kx.f(fs, w: on ? FontWeight.w800 : FontWeight.w400, c: on ? p.secondary : _white),
          ),
        ),
      ),
    );
  }
}

class _Head extends StatelessWidget {
  const _Head({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final fs = .45.em;
    // Outside the kiosk every tool is at least kTap; on a phone the head has two rows.
    final f = KFrameScope.of(context);
    final tap = f.layout == KLayout.kiosk ? null : kTap(context);
    final toolSide = tap == null ? 3.2 * fs : math.max(3.2 * fs, tap);
    Widget tool(String text, {bool on = false, VoidCallback? onTap, Key? key}) => Tap(
      key: key,
      onTap: onTap,
      child: Container(
        height: toolSide,
        constraints: BoxConstraints(minWidth: toolSide),
        padding: EdgeInsets.symmetric(horizontal: fs),
        alignment: Alignment.center,
        decoration: BoxDecoration(color: on ? _white : const Color(0x29FFFFFF), borderRadius: BorderRadius.circular(1.6 * fs)),
        child: Text(
          text,
          style: kx.f(fs, w: on ? FontWeight.w800 : FontWeight.w400, c: on ? p.secondary : _white),
        ),
      ),
    );
    final canSwitch = flow.canSwitchLanguage && kx.b('userScreens.welcome.showLanguageSwitch');
    final startOver = Tap(
      key: const ValueKey('start-over'),
      onTap: flow.startOver,
      child: Container(
        constraints: tap == null ? null : BoxConstraints(minHeight: tap),
        padding: EdgeInsets.symmetric(horizontal: fs, vertical: .6 * fs),
        decoration: BoxDecoration(color: const Color(0x1FFFFFFF), borderRadius: BorderRadius.circular(1.4 * fs)),
        child: tap == null
            ? Text('↻ ${kx.t('userScreens.menu.startOver')}', style: kx.f(fs, c: _white))
            : Center(
                widthFactor: 1,
                heightFactor: 1,
                child: Text('↻ ${kx.t('userScreens.menu.startOver')}', style: kx.f(fs, c: _white)),
              ),
      ),
    );
    final brand = Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        cBrand(kx, size: 1.6.em, maxLogoHeight: 2.em, maxLogoWidth: 9.em),
        SizedBox(height: .4 * fs),
        Text(
          kx.t('userScreens.menu.sloganPrimary').toUpperCase(),
          style: kx.f(fs, c: const Color(0xBFFFFFFF), spacing: .35 * fs),
        ),
      ],
    );
    final tools = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        tool(kx.isEnglish ? 'English' : 'العربية', on: true),
        if (canSwitch) ...[
          SizedBox(width: .3.em),
          tool(kx.isEnglish ? 'ع' : 'EN', key: const ValueKey('menu-lang'), onTap: () => flow.setLanguage(!kx.isEnglish)),
        ],
        SizedBox(width: .3.em),
        tool(kx.b('kioskBehavior.tapSound') && flow.soundOn ? '🔊' : '🔇', onTap: kx.b('kioskBehavior.tapSound') ? flow.toggleSound : null),
      ],
    );
    if (f.compact) {
      return Padding(
        padding: EdgeInsets.fromLTRB(.6.em, .45.em, .6.em, 0),
        child: Column(
          children: [
            Row(
              children: [
                Flexible(child: startOver),
                const Spacer(),
                tools,
              ],
            ),
            SizedBox(height: .45.em),
            brand,
          ],
        ),
      );
    }
    return Padding(
      padding: EdgeInsets.symmetric(horizontal: 1.1.em),
      child: Row(
        children: [
          Expanded(
            child: Align(alignment: AlignmentDirectional.centerStart, child: startOver),
          ),
          brand,
          Expanded(
            child: Align(alignment: AlignmentDirectional.centerEnd, child: tools),
          ),
        ],
      ),
    );
  }
}

class _Cat extends StatelessWidget {
  const _Cat({super.key, required this.label, required this.on, required this.onTap});
  final String label;
  final bool on;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final fs = .5.em;
    return Tap(
      onTap: onTap,
      child: Container(
        height: 5.9 * fs,
        padding: EdgeInsets.symmetric(horizontal: .4 * fs),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(1.2 * fs),
          color: on ? null : const Color(0x1FFFFFFF),
          gradient: on ? down(_white, p.surface) : null,
          border: on ? null : Border.all(width: 1.5, color: const Color(0x24FFFFFF)),
          boxShadow: on ? [drop(.3 * fs, 0, cmix(p.secondary, .6, _black))] : null,
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          maxLines: 3,
          style: kx.f(fs, w: on ? FontWeight.w800 : FontWeight.w400, c: on ? p.secondary : _white),
        ),
      ),
    );
  }
}

/// A cup tile (`.kc-tile`): the cup, the names in both languages, the price.
class _Tile extends StatelessWidget {
  const _Tile({super.key, required this.drink, required this.count, required this.onTap});
  final Drink drink;
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final on = count > 0;
    final badgeFs = .55.em;
    return Tap(
      onTap: onTap,
      child: CustomPaint(
        painter: TrapezoidPainter(
          inset: .04,
          gradient: down(_white, on ? cmix(p.primary, .1, p.background) : p.background),
          edge: on ? p.primary : p.border,
          edgeWidth: on ? .08.em : 1.5,
        ),
        child: Stack(
          children: [
            Positioned.fill(
              child: Padding(
                padding: EdgeInsets.fromLTRB(.4.em, .5.em, .4.em, .45.em),
                child: Column(
                  children: [
                    SizedBox(height: .4.em),
                    const Cup(),
                    SizedBox(height: .5.em),
                    Text(
                      drink.name.pick(kx.isEnglish),
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: kx.f(KType.small.em, w: FontWeight.w700, height: 1.25),
                    ),
                    SizedBox(height: .32 * .3.em),
                    Text(
                      drink.name.pick(!kx.isEnglish),
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: kx.f(KType.micro.em, c: p.textMuted, other: true, height: 1.25),
                    ),
                    if (kx.b('userScreens.menu.showCalories'))
                      Text(
                        '${kx.number(drink.kcal)} kcal',
                        textDirection: TextDirection.ltr,
                        style: kx.f(KType.micro.em, c: p.textFaint, font: KFont.latin, height: 1.25),
                      ),
                    const Spacer(),
                    CPrice(drink.price),
                  ],
                ),
              ),
            ),
            if (on)
              PositionedDirectional(
                top: .45 * badgeFs,
                start: .45 * badgeFs,
                child: Container(
                  width: 1.25 * badgeFs,
                  height: 1.25 * badgeFs,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(shape: BoxShape.circle, color: p.primary),
                  child: Text(
                    kx.number(count),
                    style: kx.f(badgeFs, w: FontWeight.w800, c: p.onPrimary, height: 1),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// The café cart bar: the bag, the sum in the cart, "review order".
class CCartBar extends StatelessWidget {
  const CCartBar({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final bagFs = .9.em;
    final countFs = .45 * bagFs;
    final empty = flow.cart.isEmpty;
    // On a phone the sum gives way (it shrinks) rather than overflow.
    final compact = KFrameScope.of(context).compact;
    final sum = Column(
      mainAxisAlignment: MainAxisAlignment.center,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Text(kx.t('userScreens.menu.inCart'), style: kx.f(KType.small.em, c: const Color(0xBFFFFFFF))),
        Money(
          flow.cart.total,
          style: kx.f(KType.heading.em, w: FontWeight.w500, c: _white, font: KFont.display, height: 1),
          signColor: const Color(0xCCFFFFFF),
        ),
      ],
    );
    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? .6.em : 1.1.em),
      decoration: BoxDecoration(
        gradient: cssLinear(160, [p.primary, p.secondary]),
        borderRadius: BorderRadiusDirectional.only(topStart: Radius.circular(1.4.em)),
        boxShadow: [drop(-.2.em, .6.em, const Color(0x2E000000))],
      ),
      child: Row(
        children: [
          SizedBox(
            width: 2.2 * bagFs,
            height: 2.2 * bagFs,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0x29FFFFFF)),
                  child: Emoji('🛍', bagFs),
                ),
                PositionedDirectional(
                  top: -.35 * countFs,
                  end: -.35 * countFs,
                  child: Container(
                    width: 1.6 * countFs,
                    height: 1.6 * countFs,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(shape: BoxShape.circle, color: _white),
                    child: Text(
                      kx.number(flow.cart.count),
                      style: kx.f(countFs, w: FontWeight.w800, c: p.secondary, font: KFont.latin, height: 1),
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (compact)
            Expanded(
              child: Align(
                alignment: AlignmentDirectional.centerEnd,
                child: FittedBox(fit: BoxFit.scaleDown, child: sum),
              ),
            )
          else ...[
            const Spacer(),
            sum,
          ],
          SizedBox(width: .6.em),
          Opacity(
            opacity: empty ? .5 : 1,
            child: Tap(
              key: const ValueKey('review-order'),
              onTap: empty ? null : flow.openCart,
              child: Container(
                height: 2.6.em,
                padding: EdgeInsets.symmetric(horizontal: compact ? .7.em : 1.2.em),
                decoration: BoxDecoration(
                  gradient: down(_white, p.background),
                  borderRadius: BorderRadius.circular(1.3.em),
                  boxShadow: [drop(.15.em, 0, cmix(p.secondary, .7, _black))],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      kx.t('userScreens.menu.reviewOrder'),
                      style: kx.f(KType.bodyLarge.em, w: FontWeight.w800, c: p.secondary),
                    ),
                    SizedBox(width: .8.em),
                    Text(kx.isEnglish ? '›' : '‹', style: kx.f(KType.subtitle.em, c: p.secondary, height: 1)),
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
