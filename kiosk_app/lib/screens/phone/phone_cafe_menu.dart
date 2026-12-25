// The café's menu on the phone (the mockup's KCafeMenu): one scrolling list of
// every category under a light header that shrinks to a bar, and one row of
// chips that stays pinned and scrolls sideways (five chips would take two rows
// at 360). Tapping a chip scrolls to its section; scrolling moves the active
// chip (and brings it into view). The café bar sits below the list.
// Long because the list's section offsets are computed here (the scroll-spy needs them exact).

import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../common/drink_art.dart';
import '../kiosk_layout.dart';
import 'list_jump.dart';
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

class _PhoneCafeMenuState extends State<PhoneCafeMenu> with TickerProviderStateMixin {
  final _scroll = ScrollController();
  late final _list = ListJump(this, _scroll);
  late final _chips = ListJump(this, _chipScroll, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
  final _chipScroll = ScrollController();
  final _active = ValueNotifier<int>(0);
  final _chipKeys = [for (var i = 0; i < cafeCategories.length; i++) GlobalKey()];
  bool _jumping = false;
  int _jumpRun = 0;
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
    _list.dispose();
    _chips.dispose();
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
    _chips.to(target.clamp(pos.minScrollExtent, pos.maxScrollExtent));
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
    // Only the latest jump ends the wait: one that another jump cut short must not wake the
    // scroll-spy while the other still scrolls.
    final run = ++_jumpRun;
    _jumping = true;
    try {
      await _list.to(target);
    } finally {
      if (run == _jumpRun) _jumping = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    PhoneCafeMenu.listBuilds++;
    final flow = widget.flow;
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    // Sideways: the header scrolls away whole and the chips (with the language
    // and "Cancel order" at the row's end) are the one bar pinned; the cards
    // are smaller and as many across as fit.
    final landscape = kPhoneLandscape(context);
    final barH = landscape ? 0.0 : tap + .5.em;
    final hasTag = kx.t('branding.tagline').isNotEmpty;
    final headMax = landscape ? (hasTag ? 2.4.em : 1.8.em) : barH + (hasTag ? 1.2.em : .5.em);
    final chipsH = landscape ? tap + .3.em : tap + .5.em;
    _pinned = barH + chipsH;
    final titleH = 1.15.em * 1.3;
    final gap = .45.em;
    double topPad(int c) => c == 0 ? .2.em : .6.em;
    final canvasW = KFrameScope.of(context).canvas.width;
    final cols = landscape ? math.max(2, ((canvasW - 1.4.em + gap) / (7.2.em + gap)).floor()) : 2;
    final artH = landscape ? 3.6.em : _artH;
    final cardH = _cardHeight(tap, artH);
    final starts = <double>[];
    var at = headMax + chipsH;
    for (var c = 0; c < cafeCategories.length; c++) {
      starts.add(at);
      final rows = (drinksIn(c).length / cols).ceil();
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
              builder: (context, box) => NotificationListener<ScrollStartNotification>(
                // A finger dragging the list, or the chip row, ends its scroll where it is.
                onNotification: (n) {
                  if (n.dragDetails != null) (n.metrics.axis == Axis.horizontal ? _chips : _list).stop();
                  return false;
                },
                child: CustomScrollView(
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
                        flow: flow,
                        landscape: landscape,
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
                                crossAxisCount: cols,
                                crossAxisSpacing: gap,
                                mainAxisSpacing: gap,
                                mainAxisExtent: cardH,
                              ),
                              delegate: SliverChildListDelegate([
                                for (final d in drinksIn(c))
                                  _Card(
                                    key: ValueKey('tile-${d.id}'),
                                    drink: d,
                                    count: flow.cart.drinkCount(d.id),
                                    onOpen: () => flow.openDrink(d),
                                    artH: artH,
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
double _cardHeight(double tap, double artH) => artH + .35.em + _nameH + .2.em + math.max(tap, 1.2.em) + .45.em + .08.em;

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
    final cancel = PhoneHeaderPill(key: const ValueKey('cancel-order'), label: kx.L('إلغاء الطلب', 'Cancel order'), onTap: flow.askCancel);
    if (min == 0) {
      // Sideways: the brand and the tagline, scrolling away whole.
      return ClipRect(
        child: OverflowBox(
          alignment: Alignment.bottomCenter,
          minHeight: max,
          maxHeight: max,
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: .7.em),
            color: p.background,
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    kx.brandName(),
                    key: const ValueKey('menu-brand'),
                    maxLines: 1,
                    style: pf(kx, 1.15.em, w: FontWeight.w800, c: p.primary, height: 1.15),
                  ),
                ),
                if (tag.isNotEmpty)
                  Text(
                    tag,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: kx.f(.55.em, c: p.textMuted, font: KFont.display, italic: true, stepTitles: false),
                  ),
              ],
            ),
          ),
        ),
      );
    }
    return Container(
      padding: EdgeInsets.symmetric(horizontal: .7.em),
      decoration: BoxDecoration(
        color: p.background,
        border: Border(
          bottom: BorderSide(width: .04.em, color: p.border),
        ),
      ),
      // The brand and the two pills on one line; the tagline under them while open.
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    kx.brandName(),
                    key: const ValueKey('menu-brand'),
                    maxLines: 1,
                    style: pf(kx, (.8 + .35 * open).em, w: FontWeight.w800, c: p.primary, height: 1.15),
                  ),
                ),
              ),
              if (flow.showsLanguageSwitch) ...[PhoneLangSwitch(flow: flow, short: true), SizedBox(width: .3.em)],
              cancel,
            ],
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
    required this.flow,
    required this.landscape,
  });
  final Kx kx;
  final KioskFlow flow;

  /// Sideways: the language and "Cancel order" at the row's end.
  final bool landscape;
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
      child: landscape
          ? Padding(
              padding: EdgeInsetsDirectional.only(end: .7.em),
              child: Row(
                children: [
                  Expanded(child: _chips(.15.em)),
                  SizedBox(width: .3.em),
                  if (flow.showsLanguageSwitch) ...[PhoneLangSwitch(flow: flow, short: true), SizedBox(width: .3.em)],
                  PhoneHeaderPill(key: const ValueKey('cancel-order'), label: kx.L('إلغاء الطلب', 'Cancel order'), onTap: flow.askCancel),
                ],
              ),
            )
          : _chips(.25.em),
    );
  }

  /// The chips, in a row that scrolls sideways, [vertical] above and below.
  Widget _chips(double vertical) {
    final p = kx.p;
    return ValueListenableBuilder<int>(
      valueListenable: active,
      builder: (context, at, _) => ListView(
        key: const ValueKey('cafe-chips'),
        controller: controller,
        scrollDirection: Axis.horizontal,
        padding: EdgeInsets.symmetric(horizontal: .7.em, vertical: vertical),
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
    );
  }

  @override
  bool shouldRebuild(_ChipsDelegate old) =>
      old.kx.isEnglish != kx.isEnglish ||
      old.kx.design != kx.design ||
      old.height != height ||
      old.tap != tap ||
      old.landscape != landscape ||
      old.flow != flow;
}

/// A drink card: the art box, the name (two lines), the price and a round +.
class _Card extends StatelessWidget {
  const _Card({super.key, required this.drink, required this.count, required this.onOpen, required this.artH});
  final Drink drink;
  final int count;
  final VoidCallback onOpen;

  /// The art box's height.
  final double artH;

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
              height: artH,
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
