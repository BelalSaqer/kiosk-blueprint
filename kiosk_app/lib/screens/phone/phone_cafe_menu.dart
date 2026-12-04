// The café's menu on the phone (the mockup's KCafeMenu): one scrolling list of
// every category under a light header that shrinks to a bar, and one row of
// chips that stays pinned and scrolls sideways (five chips would take two rows
// at 360). Tapping a chip scrolls to its section; scrolling moves the active
// chip (and brings it into view). The café bar sits below the list.

import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'phone_art.dart';
import 'phone_icons.dart';
import 'phone_parts.dart';

class PhoneCafeMenu extends StatefulWidget {
  const PhoneCafeMenu({super.key, required this.flow});
  final KioskFlow flow;

  /// How often the list was built (tests check scrolling never rebuilds it).
  @visibleForTesting
  static int listBuilds = 0;

  @override
  State<PhoneCafeMenu> createState() => _PhoneCafeMenuState();
}

class _PhoneCafeMenuState extends State<PhoneCafeMenu> {
  final _scroll = ScrollController();
  final _chipScroll = ScrollController();
  final _active = ValueNotifier<int>(0);
  final _chipKeys = [for (var i = 0; i < cafeCategories.length; i++) GlobalKey()];
  bool _jumping = false;
  double _pinned = 0;
  List<double> _starts = const [];

  @override
  void initState() {
    super.initState();
    _active.value = widget.flow.category.clamp(0, cafeCategories.length - 1);
    _scroll.addListener(_spy);
    _active.addListener(_showChip);
  }

  @override
  void dispose() {
    _scroll.dispose();
    _chipScroll.dispose();
    _active.dispose();
    super.dispose();
  }

  /// The active chip comes into view in its row (the row only: Scrollable.ensureVisible
  /// would scroll the list too).
  void _showChip() {
    final box = _chipKeys[_active.value].currentContext?.findRenderObject();
    if (box == null || !_chipScroll.hasClients) return;
    final target = RenderAbstractViewport.of(box).getOffsetToReveal(box, .5).offset;
    final pos = _chipScroll.position;
    _chipScroll.animateTo(
      target.clamp(pos.minScrollExtent, pos.maxScrollExtent),
      duration: const Duration(milliseconds: 250),
      curve: Curves.easeOut,
    );
  }

  void _spy() {
    if (_jumping || !_scroll.hasClients) return;
    final pos = _scroll.position;
    var at = 0;
    if (pos.pixels >= pos.maxScrollExtent - 1) {
      at = cafeCategories.length - 1;
    } else {
      final line = pos.pixels + _pinned + 1.em;
      for (var i = 0; i < _starts.length; i++) {
        if (_starts[i] <= line) at = i;
      }
    }
    if (_active.value != at) _active.value = at;
  }

  Future<void> _jump(int i) async {
    _active.value = i;
    widget.flow.noteCategory(i);
    if (!_scroll.hasClients || i >= _starts.length) return;
    final pos = _scroll.position;
    final target = i == 0 ? 0.0 : (_starts[i] - _pinned).clamp(0.0, pos.maxScrollExtent);
    _jumping = true;
    try {
      await _scroll.animateTo(target, duration: const Duration(milliseconds: 350), curve: Curves.easeOutCubic);
    } finally {
      _jumping = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    PhoneCafeMenu.listBuilds++;
    final flow = widget.flow;
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    final barH = tap + .5.em;
    final hasTag = kx.t('branding.tagline').isNotEmpty;
    final headMax = barH + (hasTag ? 1.2.em : .5.em);
    final chipsH = tap + .5.em;
    _pinned = barH + chipsH;
    final titleH = 1.15.em * 1.3;
    final gap = .45.em;
    double topPad(int c) => c == 0 ? .2.em : .6.em;
    final cardH = _cardHeight(tap);
    final starts = <double>[];
    var at = headMax + chipsH;
    for (var c = 0; c < cafeCategories.length; c++) {
      starts.add(at);
      final rows = (drinksIn(c).length / 2).ceil();
      at += topPad(c) + titleH + gap + rows * cardH + math.max(0, rows - 1) * gap;
    }
    _starts = starts;
    final lastExtent = at - starts.last;
    return ColoredBox(
      color: p.background,
      child: Column(
        children: [
          Expanded(
            child: LayoutBuilder(
              builder: (context, box) => CustomScrollView(
                key: const ValueKey('phone-menu-list'),
                controller: _scroll,
                slivers: [
                  SliverPersistentHeader(
                    pinned: true,
                    delegate: _HeaderDelegate(flow: flow, kx: kx, min: barH, max: headMax),
                  ),
                  SliverPersistentHeader(
                    pinned: true,
                    delegate: _ChipsDelegate(
                      kx: kx,
                      height: chipsH,
                      active: _active,
                      onPick: _jump,
                      tap: tap,
                      keys: _chipKeys,
                      controller: _chipScroll,
                    ),
                  ),
                  for (var c = 0; c < cafeCategories.length; c++)
                    SliverMainAxisGroup(
                      slivers: [
                        SliverPadding(
                          padding: EdgeInsets.fromLTRB(.7.em, topPad(c), .7.em, gap),
                          sliver: SliverToBoxAdapter(
                            child: SizedBox(
                              height: titleH,
                              child: Align(
                                alignment: AlignmentDirectional.centerStart,
                                child: FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(
                                    cafeCategories[c].name.pick(kx.isEnglish),
                                    key: ValueKey('section-$c'),
                                    maxLines: 1,
                                    style: pf(kx, 1.15.em, w: FontWeight.w800, c: p.text, height: 1.2),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                        SliverPadding(
                          padding: EdgeInsets.symmetric(horizontal: .7.em),
                          sliver: SliverGrid(
                            gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              crossAxisSpacing: gap,
                              mainAxisSpacing: gap,
                              mainAxisExtent: cardH,
                            ),
                            delegate: SliverChildListDelegate([
                              for (final d in drinksIn(c))
                                _Card(
                                  key: ValueKey('tile-${d.id}'),
                                  drink: d,
                                  count: flow.cart.lines.where((l) => l.cafe?.drinkId == d.id).fold(0, (n, l) => n + l.qty),
                                  onOpen: () => flow.openDrink(d),
                                ),
                            ]),
                          ),
                        ),
                      ],
                    ),
                  SliverToBoxAdapter(child: SizedBox(height: math.max(1.2.em, box.maxHeight - _pinned - lastExtent))),
                ],
              ),
            ),
          ),
          if (!flow.cart.isEmpty) PhoneCafeBar(flow: flow),
        ],
      ),
    );
  }
}

/// The art box: the mockup's "3.4em" on the art's 1.7 em font.
final _artH = 3.4 * 1.7.em;

/// The name: two lines of .5 em at 1.2 (the mockup's min-height 2.4em on it).
final _nameH = 2 * .5.em * 1.2;

/// A card: the art, the padding (.35 / .45), the name, a .2 em gap, the price row and the border.
double _cardHeight(double tap) => _artH + .35.em + _nameH + .2.em + math.max(tap, 1.2.em) + .45.em + .08.em;

/// The header: open, the brand and the italic tagline; scrolled, a bar with the
/// brand, the language pill and "Cancel order". Light, with a line under it.
class _HeaderDelegate extends SliverPersistentHeaderDelegate {
  _HeaderDelegate({required this.flow, required this.kx, required this.min, required this.max});
  final KioskFlow flow;
  final Kx kx;
  final double min;
  final double max;

  @override
  double get minExtent => min;
  @override
  double get maxExtent => max;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    final p = kx.p;
    final open = max == min ? 0.0 : 1 - (shrinkOffset / (max - min)).clamp(0.0, 1.0);
    final tag = kx.t('branding.tagline');
    final cancel = Tap(
      key: const ValueKey('cancel-order'),
      onTap: flow.askCancel,
      child: Container(
        constraints: BoxConstraints(minHeight: kTap(context)),
        padding: EdgeInsets.symmetric(horizontal: .42.em),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(width: .04.em, color: p.border),
        ),
        child: Center(
          widthFactor: 1,
          heightFactor: 1,
          child: Text(
            kx.L('إلغاء الطلب', 'Cancel order'),
            style: pf(kx, .42.em, w: FontWeight.w700, c: p.text, height: 1.2),
          ),
        ),
      ),
    );
    return Container(
      padding: EdgeInsets.symmetric(horizontal: .7.em),
      decoration: BoxDecoration(
        color: p.background,
        border: Border(
          bottom: BorderSide(width: .04.em, color: p.border),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    kx.brandName(),
                    maxLines: 1,
                    style: pf(kx, (.8 + .35 * open).em, w: FontWeight.w800, c: p.primary, height: 1.15),
                  ),
                ),
                if (tag.isNotEmpty && open > 0)
                  ClipRect(
                    child: Align(
                      alignment: AlignmentDirectional.topStart,
                      heightFactor: open,
                      child: Opacity(
                        opacity: open,
                        child: Padding(
                          padding: EdgeInsets.only(top: .1.em),
                          child: Text(
                            tag,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: kx.f(.55.em, c: p.textMuted, font: KFont.display, italic: true, stepTitles: false),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          if (flow.canSwitchLanguage) ...[PhoneLangSwitch(flow: flow, short: true), SizedBox(width: .3.em)],
          Center(heightFactor: 1, child: cancel),
        ],
      ),
    );
  }

  @override
  bool shouldRebuild(_HeaderDelegate old) =>
      old.kx.isEnglish != kx.isEnglish || old.kx.design != kx.design || old.min != min || old.max != max || old.flow != flow;
}

/// The chips, pinned under the header: one row that scrolls sideways, the active one filled.
class _ChipsDelegate extends SliverPersistentHeaderDelegate {
  _ChipsDelegate({
    required this.kx,
    required this.height,
    required this.active,
    required this.onPick,
    required this.tap,
    required this.keys,
    required this.controller,
  });
  final Kx kx;
  final double height;
  final ValueNotifier<int> active;
  final void Function(int) onPick;
  final double tap;
  final List<GlobalKey> keys;
  final ScrollController controller;

  @override
  double get minExtent => height;
  @override
  double get maxExtent => height;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    final p = kx.p;
    return Container(
      decoration: BoxDecoration(color: p.background, boxShadow: overlapsContent ? [drop(.05.em, .3.em, cmix(p.secondary, .10))] : null),
      child: ValueListenableBuilder<int>(
        valueListenable: active,
        builder: (context, at, _) => ListView(
          key: const ValueKey('cafe-chips'),
          controller: controller,
          scrollDirection: Axis.horizontal,
          padding: EdgeInsets.symmetric(horizontal: .7.em, vertical: .25.em),
          children: [
            for (var i = 0; i < cafeCategories.length; i++) ...[
              if (i > 0) SizedBox(width: .3.em),
              KeyedSubtree(
                key: keys[i],
                child: Tap(
                  key: ValueKey('cat-$i'),
                  onTap: () => onPick(i),
                  child: Container(
                    constraints: BoxConstraints(minHeight: tap, minWidth: tap),
                    alignment: Alignment.center,
                    padding: EdgeInsets.symmetric(horizontal: .9 * .45.em),
                    decoration: BoxDecoration(
                      color: i == at ? p.primary : const Color(0xFFFFFFFF),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(width: .04.em, color: i == at ? p.primary : p.border),
                    ),
                    child: Text(
                      cafeCategories[i].name.pick(kx.isEnglish),
                      maxLines: 1,
                      style: pf(kx, .45.em, w: FontWeight.w700, c: i == at ? p.onPrimary : p.textMuted, height: 1.2),
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  bool shouldRebuild(_ChipsDelegate old) =>
      old.kx.isEnglish != kx.isEnglish || old.kx.design != kx.design || old.height != height || old.tap != tap;
}

/// A drink card: the art box, the name (two lines), the price and a round +.
class _Card extends StatelessWidget {
  const _Card({super.key, required this.drink, required this.count, required this.onOpen});
  final Drink drink;
  final int count;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final side = math.max(kTap(context), 1.2.em);
    return Tap(
      onTap: onOpen,
      child: Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(.7.em),
          border: Border.all(width: .04.em, color: p.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              height: _artH,
              color: p.surface,
              child: Stack(
                children: [
                  Center(child: Emoji(drinkArt(drink), 1.7.em)),
                  if (count > 0)
                    PositionedDirectional(
                      top: .25.em,
                      end: .25.em,
                      child: Container(
                        key: ValueKey('count-${drink.id}'),
                        padding: EdgeInsets.symmetric(horizontal: .22.em, vertical: .04.em),
                        decoration: BoxDecoration(color: p.accent, borderRadius: BorderRadius.circular(999)),
                        child: Text(
                          '× ${kx.number(count)}',
                          style: pf(kx, .4.em, w: FontWeight.w800, c: const Color(0xFFFFFFFF), font: KFont.latin, height: 1.2),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(.45.em, .35.em, .45.em, .45.em),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    height: _nameH,
                    child: Text(
                      drink.name.pick(kx.isEnglish),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: pf(kx, .5.em, w: FontWeight.w700, c: p.text, height: 1.2),
                    ),
                  ),
                  SizedBox(height: .2.em),
                  SizedBox(
                    height: side,
                    child: Row(
                      children: [
                        Expanded(
                          child: Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: phonePrice(kx, drink.price, .5.em, w: FontWeight.w700),
                            ),
                          ),
                        ),
                        Tap(
                          key: ValueKey('add-${drink.id}'),
                          onTap: onOpen,
                          child: Container(
                            width: side,
                            height: side,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(shape: BoxShape.circle, color: p.primary),
                            child: PhoneIcon(PhoneIcons.plus, size: side * .5, color: p.onPrimary),
                          ),
                        ),
                      ],
                    ),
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
