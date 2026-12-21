// The restaurant's menu on the phone (the mockup's KMenu): one scrolling list
// of every category, under a header that shrinks to a bar and a category row
// that stays pinned. Tapping a category scrolls to it; scrolling moves the
// active one. The cart bar sits below the list, never over it.
// Long because the list's section offsets are computed here (the scroll-spy needs them exact).

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'list_jump.dart';
import 'phone_icons.dart';
import 'phone_parts.dart';

class PhoneMenu extends StatefulWidget {
  const PhoneMenu({super.key, required this.flow});
  final KioskFlow flow;

  /// How often the list was built, and the category row (tests check that
  /// scrolling redraws the row only).
  @visibleForTesting
  static int listBuilds = 0;
  @visibleForTesting
  static int barBuilds = 0;

  @override
  State<PhoneMenu> createState() => _PhoneMenuState();
}

class _PhoneMenuState extends State<PhoneMenu> with SingleTickerProviderStateMixin {
  final _scroll = ScrollController();
  late final _list = ListJump(this, _scroll);

  /// The category the list is at: only the category row listens to it.
  final _active = ValueNotifier<int>(0);

  /// A category tap is scrolling the list: the scroll-spy waits.
  bool _jumping = false;
  int _jumpRun = 0;

  /// What stays on top while the list scrolls (the collapsed header and the
  /// category row), in design pixels; set by build.
  double _pinned = 0;

  @override
  void initState() {
    super.initState();
    _active.value = widget.flow.category.clamp(0, restaurantCategories.length - 1);
    _scroll.addListener(_spy);
  }

  @override
  void dispose() {
    _list.dispose();
    _scroll.dispose();
    _active.dispose();
    super.dispose();
  }

  /// Where each section starts in the list's scroll extent (set by build:
  /// every height in the list is fixed, so this is exact).
  List<double> _starts = const [];

  void _spy() {
    if (_jumping || !_scroll.hasClients) return;
    final pos = _scroll.position;
    var at = 0;
    if (pos.pixels >= pos.maxScrollExtent - 1) {
      at = restaurantCategories.length - 1;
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
    // The first category is the top of the list (the header open again).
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
    PhoneMenu.listBuilds++;
    final flow = widget.flow;
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    // Sideways: the header scrolls away whole and the category row (with the
    // language and "Cancel order" at its end) is the one bar pinned; the
    // cards are smaller and as many across as fit.
    final landscape = kPhoneLandscape(context);
    final barH = landscape ? 0.0 : tap + .5.em;
    final headMax = landscape ? 3.4.em : barH + 2.9.em;
    final catsH = landscape ? tap + .3.em : math.max(2.em, tap) + .6.em;
    _pinned = barH + catsH;
    final titleH = 1.15.em * 1.3;
    final gap = .45.em;
    double topPad(int c) => c == 0 ? .2.em : .6.em;
    final canvasW = KFrameScope.of(context).canvas.width;
    final cols = landscape ? math.max(2, ((canvasW - 1.2.em + gap) / (7.2.em + gap)).floor()) : 2;
    final artH = landscape ? 3.4.em : _artH;
    final textW = (canvasW - 1.2.em - (cols - 1) * gap) / cols - .8.em - .08.em;
    final lines = [for (var c = 0; c < restaurantCategories.length; c++) _nameLines(kx, productsIn(c), textW)];
    final cardH = [for (final l in lines) _cardHeight(kx, tap, l, artH)];
    final starts = <double>[];
    var at = headMax + catsH;
    for (var c = 0; c < restaurantCategories.length; c++) {
      starts.add(at);
      final rows = (productsIn(c).length / cols).ceil();
      at += topPad(c) + titleH + gap + rows * cardH[c] + math.max(0, rows - 1) * gap;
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
                // A finger dragging the list ends a category tap's scroll where it is.
                onNotification: (n) {
                  if (n.dragDetails != null) _list.stop();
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
                      delegate: _CatsDelegate(
                        kx: kx,
                        flow: flow,
                        height: catsH,
                        active: _active,
                        onPick: _jump,
                        tap: tap,
                        landscape: landscape,
                      ),
                    ),
                    for (var c = 0; c < restaurantCategories.length; c++)
                      SliverMainAxisGroup(
                        slivers: [
                          SliverPadding(
                            padding: EdgeInsets.fromLTRB(.6.em, topPad(c), .6.em, gap),
                            sliver: SliverToBoxAdapter(
                              child: SizedBox(
                                height: titleH,
                                child: Align(
                                  alignment: AlignmentDirectional.centerStart,
                                  child: FittedBox(
                                    fit: BoxFit.scaleDown,
                                    child: Text(
                                      restaurantCategories[c].name.pick(kx.isEnglish),
                                      key: ValueKey('section-$c'),
                                      maxLines: 1,
                                      style: pf(kx, 1.15.em, w: FontWeight.w900, c: p.text, height: 1.2),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                          SliverPadding(
                            padding: EdgeInsets.symmetric(horizontal: .6.em),
                            sliver: SliverGrid(
                              gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: cols,
                                crossAxisSpacing: gap,
                                mainAxisSpacing: gap,
                                mainAxisExtent: cardH[c],
                              ),
                              delegate: SliverChildListDelegate([
                                for (final item in productsIn(c))
                                  _Card(
                                    key: ValueKey('tile-${item.id}'),
                                    product: item,
                                    count: flow.cart.qtyOf(item.id),
                                    onAdd: () => flow.addProduct(item),
                                    lines: lines[c],
                                    artH: artH,
                                  ),
                              ]),
                            ),
                          ),
                        ],
                      ),
                    // The end of the list: room for the last section to come up under the category row.
                    SliverToBoxAdapter(child: SizedBox(height: math.max(1.2.em, box.maxHeight - _pinned - lastExtent))),
                  ],
                ),
              ),
            ),
          ),
          if (!flow.cart.isEmpty) PhoneCartBar(flow: flow),
        ],
      ),
    );
  }
}

/// A card's art box.
final _artH = 3.2 * 1.6.em;

/// A name line, and the calories chip (its text at the phone's 12 px floor).
final _nameLine = .5.em * 1.25;
final _chipH = .46.em * 1.25 + .08.em;

/// A card's height with [lines] of name: the art, the name, the calories, the
/// price row (the mockup's spacing), and the border.
double _cardHeight(Kx kx, double tap, int lines, double artH) {
  final kcal = kx.b('userScreens.menu.showCalories') ? .15.em + _chipH : 0.0;
  return artH + .35.em + lines * _nameLine + kcal + .3.em + math.max(tap, 1.2.em) + .4.em + .1.em;
}

/// Lines the names of [items] need on a card [width] wide: 1, or 2 if any wraps.
int _nameLines(Kx kx, List<Product> items, double width) {
  for (final item in items) {
    final tp = TextPainter(
      text: TextSpan(
        text: item.name.pick(kx.isEnglish),
        style: pf(kx, .5.em, w: FontWeight.w700, height: 1.25),
      ),
      textDirection: kx.dir,
      maxLines: 1,
    )..layout(maxWidth: width);
    final wraps = tp.didExceedMaxLines;
    tp.dispose();
    if (wraps) return 2;
  }
  return 1;
}

/// The header: expanded, the mockup's (brand, slogan, featured meal); scrolled,
/// a bar with the brand, the language switch and "Cancel order".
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
    final open = 1 - (shrinkOffset / (max - min)).clamp(0.0, 1.0);
    final featured = productById(restaurantFeatured.first);
    final slogan = kx.t('userScreens.menu.sloganPrimary');
    final sub = kx.t('userScreens.menu.sloganSecondary');
    final cancel = PhoneHeaderPill(
      key: const ValueKey('cancel-order'),
      label: kx.L('إلغاء الطلب', 'Cancel order'),
      onDark: true,
      onTap: flow.askCancel,
    );
    final brand = Container(
      key: const ValueKey('menu-brand'),
      padding: EdgeInsets.symmetric(horizontal: .25.em, vertical: .06.em),
      decoration: BoxDecoration(color: const Color(0xFFFFFFFF), borderRadius: BorderRadius.circular(.15.em)),
      child: Text(
        kx.brandName(),
        maxLines: 1,
        style: pf(kx, .32.em, w: FontWeight.w900, c: p.primary, font: KFont.latin, height: 1.2),
      ),
    );
    if (min == 0) {
      // Sideways: the brand, the slogan and the featured meal, scrolling away whole.
      return ClipRect(
        child: OverflowBox(
          alignment: Alignment.bottomCenter,
          minHeight: max,
          maxHeight: max,
          child: Container(
            color: p.secondary,
            padding: EdgeInsets.symmetric(horizontal: .7.em, vertical: .4.em),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      brand,
                      SizedBox(height: .2.em),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: AlignmentDirectional.centerStart,
                        child: Text(
                          slogan,
                          maxLines: 1,
                          style: pf(kx, .9.em, w: FontWeight.w900, c: const Color(0xFFFFFFFF), height: 1.1),
                        ),
                      ),
                      if (sub.isNotEmpty)
                        Text(
                          sub,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: pf(kx, .42.em, c: const Color(0xD9FFFFFF)),
                        ),
                    ],
                  ),
                ),
                SizedBox(width: .6.em),
                Container(
                  width: 2.2.em,
                  height: 2.2.em,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(shape: BoxShape.circle, color: p.surface),
                  child: Emoji(featured.art, 1.2.em),
                ),
              ],
            ),
          ),
        ),
      );
    }
    return Container(
      color: p.secondary,
      padding: EdgeInsets.symmetric(horizontal: .7.em),
      child: Column(
        children: [
          SizedBox(
            height: min,
            child: Row(
              children: [
                Expanded(
                  child: Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: FittedBox(fit: BoxFit.scaleDown, child: brand),
                  ),
                ),
                if (flow.showsLanguageSwitch) ...[PhoneLangSwitch(flow: flow, short: true, onDark: true), SizedBox(width: .3.em)],
                cancel,
              ],
            ),
          ),
          Expanded(
            child: ClipRect(
              child: OverflowBox(
                alignment: Alignment.topCenter,
                minHeight: 0,
                maxHeight: max - min,
                child: Opacity(
                  opacity: open,
                  child: Padding(
                    padding: EdgeInsets.only(bottom: .7.em),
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
                                  slogan,
                                  maxLines: 1,
                                  style: pf(kx, .9.em, w: FontWeight.w900, c: const Color(0xFFFFFFFF), height: 1.1),
                                ),
                              ),
                              if (sub.isNotEmpty) ...[
                                SizedBox(height: .2.em),
                                Text(
                                  sub,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: pf(kx, .42.em, c: const Color(0xD9FFFFFF)),
                                ),
                              ],
                            ],
                          ),
                        ),
                        SizedBox(width: .6.em),
                        Container(
                          width: 2.2.em,
                          height: 2.2.em,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(shape: BoxShape.circle, color: p.surface),
                          child: Emoji(featured.art, 1.2.em),
                        ),
                      ],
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

  @override
  bool shouldRebuild(_HeaderDelegate old) =>
      old.kx.isEnglish != kx.isEnglish || old.kx.design != kx.design || old.min != min || old.max != max || old.flow != flow;
}

/// The category row, pinned under the header: four buttons, the active one filled.
class _CatsDelegate extends SliverPersistentHeaderDelegate {
  _CatsDelegate({
    required this.kx,
    required this.flow,
    required this.height,
    required this.active,
    required this.onPick,
    required this.tap,
    required this.landscape,
  });
  final Kx kx;
  final KioskFlow flow;

  /// Sideways: each category on one line (art beside its name), and the
  /// language and "Cancel order" at the row's end.
  final bool landscape;
  final double height;
  final ValueNotifier<int> active;
  final void Function(int) onPick;
  final double tap;

  @override
  double get minExtent => height;
  @override
  double get maxExtent => height;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    final p = kx.p;
    return Container(
      padding: EdgeInsets.symmetric(horizontal: .6.em, vertical: landscape ? .15.em : .3.em),
      decoration: BoxDecoration(color: p.background, boxShadow: overlapsContent ? [drop(.05.em, .3.em, cmix(p.secondary, .10))] : null),
      child: ValueListenableBuilder<int>(
        valueListenable: active,
        builder: (context, at, _) {
          PhoneMenu.barBuilds++;
          if (landscape) return _sideways(at);
          return Row(
            children: [
              for (var i = 0; i < restaurantCategories.length; i++) ...[
                if (i > 0) SizedBox(width: .3.em),
                Expanded(
                  child: Tap(
                    key: ValueKey('cat-$i'),
                    onTap: () => onPick(i),
                    child: Container(
                      constraints: BoxConstraints(minHeight: math.max(2.em, tap)),
                      padding: EdgeInsets.symmetric(horizontal: .1.em, vertical: .2.em),
                      decoration: BoxDecoration(color: i == at ? p.primary : null, borderRadius: BorderRadius.circular(.5.em)),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Emoji(restaurantCategories[i].art, .8.em),
                          SizedBox(height: .06.em),
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              restaurantCategories[i].name.pick(kx.isEnglish),
                              maxLines: 1,
                              style: pf(kx, .45.em, w: FontWeight.w700, c: i == at ? p.onPrimary : p.textMuted, height: 1.2),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ],
          );
        },
      ),
    );
  }

  /// The sideways row: the categories, then the language and "Cancel order".
  Widget _sideways(int at) {
    final p = kx.p;
    return Row(
      children: [
        for (var i = 0; i < restaurantCategories.length; i++) ...[
          if (i > 0) SizedBox(width: .25.em),
          Expanded(
            child: Tap(
              key: ValueKey('cat-$i'),
              onTap: () => onPick(i),
              child: Container(
                height: tap,
                padding: EdgeInsets.symmetric(horizontal: .2.em),
                decoration: BoxDecoration(color: i == at ? p.primary : null, borderRadius: BorderRadius.circular(.5.em)),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Emoji(restaurantCategories[i].art, .6.em),
                      SizedBox(width: .2.em),
                      Text(
                        restaurantCategories[i].name.pick(kx.isEnglish),
                        maxLines: 1,
                        style: pf(kx, .45.em, w: FontWeight.w700, c: i == at ? p.onPrimary : p.textMuted, height: 1.2),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
        SizedBox(width: .4.em),
        if (flow.showsLanguageSwitch) ...[PhoneLangSwitch(flow: flow, short: true), SizedBox(width: .3.em)],
        PhoneHeaderPill(key: const ValueKey('cancel-order'), label: kx.L('إلغاء الطلب', 'Cancel order'), onTap: flow.askCancel),
      ],
    );
  }

  @override
  bool shouldRebuild(_CatsDelegate old) =>
      old.kx.isEnglish != kx.isEnglish ||
      old.kx.design != kx.design ||
      old.height != height ||
      old.tap != tap ||
      old.landscape != landscape ||
      old.flow != flow;
}

/// A product card: the art, the name, the calories, the price and +.
class _Card extends StatelessWidget {
  const _Card({super.key, required this.product, required this.count, required this.onAdd, required this.lines, required this.artH});
  final Product product;
  final int count;
  final VoidCallback onAdd;

  /// Lines given to the name: 1, or 2 when a name in the section needs them.
  final int lines;

  /// The art box's height.
  final double artH;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    final name = product.name.pick(kx.isEnglish);
    return Tap(
      onTap: onAdd,
      child: Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(.55.em),
          border: Border.all(width: .04.em, color: p.border),
          boxShadow: [drop(.08.em, .3.em, cmix(p.secondary, .08))],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              // The mockup's "3.2em" is set on the art's 1.6em font: 5.12 em.
              height: artH,
              color: p.surface,
              child: Stack(
                children: [
                  Center(child: Emoji(product.art, 1.6.em)),
                  if (count > 0)
                    PositionedDirectional(
                      top: .25.em,
                      end: .25.em,
                      child: Container(
                        key: ValueKey('count-${product.id}'),
                        padding: EdgeInsets.symmetric(horizontal: .22.em, vertical: .04.em),
                        decoration: BoxDecoration(color: p.accent, borderRadius: BorderRadius.circular(999)),
                        child: Text(
                          '× ${kx.number(count)}',
                          style: pf(kx, .4.em, w: FontWeight.w800, c: p.secondary, font: KFont.latin, height: 1.2),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(.4.em, .35.em, .4.em, .4.em),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    height: lines * _nameLine,
                    child: Text(
                      name,
                      maxLines: lines,
                      overflow: TextOverflow.ellipsis,
                      style: pf(kx, .5.em, w: FontWeight.w700, c: p.text, height: 1.25),
                    ),
                  ),
                  if (kx.b('userScreens.menu.showCalories')) ...[
                    SizedBox(height: .15.em),
                    SizedBox(height: _chipH, child: KcalChip(product.kcal)),
                  ],
                  // The mockup: .15 em gap and .15 em margin above the price row.
                  SizedBox(height: .3.em),
                  SizedBox(
                    height: math.max(tap, 1.2.em),
                    child: Row(
                      children: [
                        Expanded(
                          child: Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: FittedBox(fit: BoxFit.scaleDown, child: phonePrice(kx, product.price, .5.em)),
                          ),
                        ),
                        Tap(
                          key: ValueKey('add-${product.id}'),
                          onTap: onAdd,
                          child: Container(
                            width: math.max(tap, 1.2.em),
                            height: math.max(tap, 1.2.em),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(color: p.primary, borderRadius: BorderRadius.circular(.4.em)),
                            child: PhoneIcon(PhoneIcons.plus, size: math.max(tap, 1.2.em) * .55, color: p.onPrimary),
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
