// Parts the phone's screens share (table ordering: see KioskFlow.tableOrdering).
// Sizes are the mockups' em values: the phone canvas is 15 em wide, so 1 em of
// a 390 px mockup is 1 em here. Colours come from the design's palette, text
// from its faces; every tappable is at least kTap (48 real px).
// Long because it is the phone's shared kit: buttons, links, sheets, the cart bars and the header pills.

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'phone_icons.dart';

/// A text style for the phone: [Kx.f] with titles kept at the mockup's size.
TextStyle pf(Kx kx, double size, {FontWeight w = FontWeight.w400, Color? c, KFont font = KFont.main, double? height}) =>
    kx.f(size, w: w, c: c, font: font, height: height, stepTitles: false);

/// A price on the phone: the riyal sign on its left, Latin, heavy.
Widget phonePrice(Kx kx, int amount, double size, {Color? c, FontWeight w = FontWeight.w800, String prefix = ''}) => Money(
  amount,
  prefix: prefix,
  style: pf(kx, size, w: w, c: c ?? kx.p.primary, font: KFont.latin, height: 1.2),
);

enum PhoneButtonKind { primary, secondary, outline }

/// The phone's main button: a full-width pill, min max(1.9 em, tap), .55 em
/// heavy text, with an optional [trailing] (an arrow or a price chip).
class PhoneButton extends StatelessWidget {
  const PhoneButton({
    super.key,
    required this.label,
    required this.onTap,
    this.kind = PhoneButtonKind.primary,
    this.trailing,
    this.expand = true,
    this.minHeight,
  });
  final String label;
  final VoidCallback? onTap;
  final PhoneButtonKind kind;
  final Widget? trailing;

  /// Full width (else as wide as its label).
  final bool expand;

  /// The least height (default max(1.9 em, tap); never under tap).
  final double? minHeight;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final (Color bg, Color ink) = switch (kind) {
      PhoneButtonKind.primary => (p.primary, p.onPrimary),
      PhoneButtonKind.secondary => (p.secondary, const Color(0xFFFFFFFF)),
      PhoneButtonKind.outline => (p.background, p.text),
    };
    final text = Text(
      label,
      maxLines: 2,
      textAlign: TextAlign.center,
      style: pf(kx, .55.em, w: kind == PhoneButtonKind.outline ? FontWeight.w700 : FontWeight.w800, c: ink, height: 1.15),
    );
    final body = Container(
      constraints: BoxConstraints(minHeight: math.max(minHeight ?? 1.9.em, kTap(context))),
      padding: EdgeInsets.symmetric(horizontal: .9.em, vertical: .2.em),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: kind == PhoneButtonKind.outline ? Border.all(width: .06.em, color: p.secondary) : null,
      ),
      child: Row(
        mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (expand) Flexible(child: text) else text,
          if (trailing != null) ...[SizedBox(width: .4.em), trailing!],
        ],
      ),
    );
    // Nothing to do yet (a step with no choice, a payment under way): it looks it.
    return Tap(
      onTap: onTap,
      child: onTap == null ? Opacity(opacity: .45, child: body) : body,
    );
  }
}

/// A price chip inside a button (`Continue to payment  ⃁ 57.00`).
Widget phonePriceChip(Kx kx, int amount, {required Color bg, required Color ink}) => Container(
  padding: EdgeInsets.symmetric(horizontal: .4.em, vertical: .1.em),
  decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
  child: phonePrice(kx, amount, .5.em, c: ink),
);

/// A text link at least tap-sized.
class PhoneLink extends StatelessWidget {
  const PhoneLink({
    super.key,
    required this.label,
    required this.onTap,
    this.color,
    this.size,
    this.underline = false,
    this.shrink = false,
  });
  final String label;
  final VoidCallback? onTap;
  final Color? color;
  final double? size;
  final bool underline;

  /// Whether the words shrink to the width they are given; the touch area keeps its tap size.
  final bool shrink;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final c = color ?? kx.p.primary;
    final style = pf(kx, size ?? .5.em, w: FontWeight.w700, c: c);
    final text = Text(
      label,
      textAlign: TextAlign.center,
      style: underline ? style.copyWith(decoration: TextDecoration.underline, decorationColor: c) : style,
    );
    return Tap(
      onTap: onTap,
      child: tapBox(
        kTap(context),
        Padding(
          padding: EdgeInsets.symmetric(horizontal: .3.em),
          child: shrink ? FittedBox(fit: BoxFit.scaleDown, child: text) : text,
        ),
      ),
    );
  }
}

/// A round button with an icon (back, close), tap-sized, the circle [side] across.
class PhoneCircleButton extends StatelessWidget {
  const PhoneCircleButton({super.key, required this.icon, required this.onTap, required this.bg, required this.ink, this.side});
  final PhoneIcons icon;
  final VoidCallback? onTap;
  final Color bg;
  final Color ink;
  final double? side;

  @override
  Widget build(BuildContext context) {
    final s = side ?? 1.9.em;
    return Tap(
      onTap: onTap,
      child: tapBox(
        kTap(context),
        Container(
          width: s,
          height: s,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, color: bg),
          child: PhoneIcon(icon, size: s * .45, color: ink),
        ),
      ),
    );
  }
}

/// The calories on a small chip (`660 kcal`).
class KcalChip extends StatelessWidget {
  const KcalChip(this.kcal, {super.key});
  final int kcal;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: .25.em, vertical: .04.em),
      decoration: BoxDecoration(color: kx.p.surface, borderRadius: BorderRadius.circular(.2.em)),
      child: Text(
        '${kx.number(kcal)} ${kx.L('سعرة', 'kcal')}',
        maxLines: 1,
        style: pf(kx, .32.em, w: FontWeight.w700, c: kx.p.textMuted, height: 1.25),
      ),
    );
  }
}

/// Takes no taps for [duration] after it first appears: what just opened (a
/// sheet, the drink steps) can't catch a quick second tap meant for what
/// opened it (a + on the menu). It draws nothing of its own.
class PhoneTapGuard extends StatefulWidget {
  const PhoneTapGuard({super.key, this.duration = PhoneSheetEntrance.duration, required this.child});
  final Duration duration;
  final Widget child;

  @override
  State<PhoneTapGuard> createState() => _PhoneTapGuardState();
}

class _PhoneTapGuardState extends State<PhoneTapGuard> {
  late final Timer _open;

  @override
  void initState() {
    super.initState();
    _open = Timer(widget.duration, () {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _open.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AbsorbPointer(absorbing: _open.isActive, child: widget.child);
}

/// A sheet coming up from the bottom (220 ms), behind a [PhoneTapGuard] for as long.
class PhoneSheetEntrance extends StatefulWidget {
  const PhoneSheetEntrance({super.key, required this.child});
  final Widget child;

  /// How long the sheet takes to come up.
  static const duration = Duration(milliseconds: 220);

  @override
  State<PhoneSheetEntrance> createState() => _PhoneSheetEntranceState();
}

class _PhoneSheetEntranceState extends State<PhoneSheetEntrance> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: PhoneSheetEntrance.duration)..forward();
  late final Animation<Offset> _slide = Tween(
    begin: const Offset(0, 1),
    end: Offset.zero,
  ).animate(CurvedAnimation(parent: _c, curve: Curves.easeOutCubic));

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  // BlockSemantics: the page under the sheet is hidden from screen readers while it is open.
  Widget build(BuildContext context) => BlockSemantics(
    child: PhoneTapGuard(
      child: SlideTransition(position: _slide, child: widget.child),
    ),
  );
}

/// A sheet on a phone held sideways: at most [maxWidth] wide, centred along the
/// bottom, and at most the screen's height less a margin, so its own column can
/// scroll and keep its buttons on screen. Upright, [sheet] as it is.
Widget phoneSheetFrame(BuildContext context, Widget sheet, {double? maxWidth}) {
  final f = KFrameScope.of(context);
  if (!f.phoneLandscape) return sheet;
  return Align(
    alignment: Alignment.bottomCenter,
    heightFactor: 1,
    child: ConstrainedBox(
      constraints: BoxConstraints(maxWidth: maxWidth ?? 22.em, maxHeight: f.canvas.height - .6.em),
      child: sheet,
    ),
  );
}

/// A bottom sheet: the handle, a rounded top, its [content] stacked, then its [actions].
class PhoneSheet extends StatelessWidget {
  const PhoneSheet({super.key, required this.content, this.actions = const [], this.padding});
  final List<Widget> content;

  /// The buttons under [content]: on a phone held sideways they stay on
  /// screen while [content] scrolls.
  final List<Widget> actions;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final landscape = kPhoneLandscape(context);
    final handle = Center(
      child: Container(
        width: 1.6.em,
        height: .16.em,
        margin: EdgeInsets.only(bottom: .5.em),
        decoration: BoxDecoration(color: kx.p.border, borderRadius: BorderRadius.circular(999)),
      ),
    );
    return phoneSheetFrame(
      context,
      PhoneSheetEntrance(
        child: Container(
          width: double.infinity,
          padding: padding ?? EdgeInsets.fromLTRB(.9.em, .4.em, .9.em, .9.em),
          decoration: BoxDecoration(
            color: kx.p.background,
            borderRadius: BorderRadius.vertical(top: Radius.circular(1.em)),
            boxShadow: [drop(-.1.em, .6.em, cmix(kx.p.shadow, .18))],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: landscape
                ? [
                    handle,
                    Flexible(
                      child: SingleChildScrollView(
                        key: const ValueKey('sheet-scroll'),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: content),
                      ),
                    ),
                    ...actions,
                  ]
                : [handle, ...content, ...actions],
          ),
        ),
      ),
    );
  }
}

/// "Cancel this order?": the cart is emptied only after this asks.
class ConfirmCancelSheet extends StatelessWidget {
  const ConfirmCancelSheet({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    return Positioned(
      left: 0,
      right: 0,
      bottom: 0,
      child: PhoneSheet(
        content: [
          Text(
            kx.L('إلغاء هذا الطلب؟', 'Cancel this order?'),
            textAlign: TextAlign.center,
            style: pf(kx, 1.em, w: FontWeight.w900, c: p.text),
          ),
          SizedBox(height: .25.em),
          Text(
            kx.L('ستُفرَّغ سلتك.', 'Your cart will be emptied.'),
            textAlign: TextAlign.center,
            style: pf(kx, .5.em, c: p.textMuted),
          ),
          SizedBox(height: .7.em),
        ],
        actions: [
          PhoneButton(key: const ValueKey('keep-ordering'), label: kx.L('متابعة الطلب', 'Keep ordering'), onTap: flow.keepOrdering),
          SizedBox(height: .2.em),
          Center(
            child: PhoneLink(
              key: const ValueKey('cancel-confirm'),
              label: kx.L('إلغاء الطلب', 'Cancel order'),
              color: p.textMuted,
              onTap: flow.cancelOrder,
            ),
          ),
        ],
      ),
    );
  }
}

/// The cart bar (the mockup's footer): the bag with its count, the total and
/// "Review order". Part of the layout, below the list, never over it.
class PhoneCartBar extends StatelessWidget {
  const PhoneCartBar({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final count = flow.cart.count;
    return Container(
      // Sideways, one slim row.
      padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: kPhoneLandscape(context) ? .2.em : .5.em),
      decoration: BoxDecoration(
        color: p.background,
        boxShadow: [BoxShadow(offset: Offset(0, -.05.em), blurRadius: .4.em, color: cmix(p.secondary, .10))],
      ),
      child: Row(
        children: [
          SizedBox(
            width: 1.9.em,
            height: 1.9.em,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  alignment: Alignment.center,
                  decoration: BoxDecoration(shape: BoxShape.circle, color: p.primary),
                  child: PhoneIcon(PhoneIcons.bag, size: .9.em, color: p.onPrimary),
                ),
                PositionedDirectional(
                  top: -.25.em,
                  end: -.25.em,
                  child: Container(
                    constraints: BoxConstraints(minWidth: .95.em),
                    height: .95.em,
                    padding: EdgeInsets.symmetric(horizontal: .15.em),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: p.accent, borderRadius: BorderRadius.circular(999)),
                    child: Text(
                      kx.number(count),
                      key: const ValueKey('cart-count'),
                      style: pf(kx, .42.em, w: FontWeight.w800, c: p.secondary, font: KFont.latin, height: 1),
                    ),
                  ),
                ),
              ],
            ),
          ),
          SizedBox(width: .5.em),
          Expanded(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: phonePrice(kx, flow.cart.total, 1.em, c: p.text, w: FontWeight.w900),
              ),
            ),
          ),
          SizedBox(width: .4.em),
          PhoneButton(
            key: const ValueKey('review-order'),
            label: kx.L('مراجعة الطلب', 'Review order'),
            expand: false,
            onTap: flow.openCart,
            trailing: PhoneIcon(PhoneIcons.forward, size: .55.em, color: p.onPrimary),
          ),
        ],
      ),
    );
  }
}

/// A pill in the menu header (the language and "Cancel order"): one tap tall,
/// a hairline outline (light on a dark header, the border colour on a light
/// one, filled white there), the words centred.
class PhoneHeaderPill extends StatelessWidget {
  const PhoneHeaderPill({super.key, required this.label, required this.onTap, this.onDark = false, this.faces});
  final String label;
  final VoidCallback onTap;
  final bool onDark;

  /// The faces for [label] when it is in the other language; null: the design's.
  final List<String>? faces;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    final ink = onDark ? const Color(0xFFFFFFFF) : p.text;
    final size = .44.em;
    final style = faces == null
        ? pf(kx, size, w: FontWeight.w700, c: ink, height: 1.2)
        : KioskFonts.style(faces!, TextStyle(fontSize: size, fontWeight: FontWeight.w700, color: ink, height: 1.2));
    return Tap(
      onTap: onTap,
      child: Container(
        height: tap,
        constraints: BoxConstraints(minWidth: tap),
        padding: EdgeInsets.symmetric(horizontal: .42.em),
        decoration: BoxDecoration(
          color: onDark ? null : const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(width: .04.em, color: onDark ? const Color(0x66FFFFFF) : p.border),
        ),
        child: Center(widthFactor: 1, child: Text(label, maxLines: 1, style: style)),
      ),
    );
  }
}

/// The language switch: a pill per language; [short], one small pill naming the other language (a header).
class PhoneLangSwitch extends StatelessWidget {
  const PhoneLangSwitch({super.key, required this.flow, this.short = false, this.onDark = false});
  final KioskFlow flow;
  final bool short;

  /// On a dark header: a light outline and white text.
  final bool onDark;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    if (short) {
      // The header pill naming the other language ("عربي" in English, "EN" in Arabic),
      // the same size and outline as "Cancel order" beside it.
      final english = !kx.isEnglish;
      return PhoneHeaderPill(
        key: const ValueKey('menu-lang'),
        label: english ? 'EN' : 'عربي',
        faces: english ? [kx.latinFace] : [kx.arabicFace],
        onDark: onDark,
        onTap: () => flow.setLanguage(english),
      );
    }
    final fs = .46.em;
    Widget item(bool english) {
      final on = kx.isEnglish == english;
      final ink = on ? (onDark ? p.secondary : p.onPrimary) : (onDark ? const Color(0xFFFFFFFF) : p.text);
      return Tap(
        key: ValueKey(english ? 'lang-en' : 'lang-ar'),
        onTap: on ? null : () => flow.setLanguage(english),
        child: Container(
          constraints: BoxConstraints(minHeight: tap, minWidth: 2.6.em),
          alignment: Alignment.center,
          padding: EdgeInsets.symmetric(horizontal: .8 * fs),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999),
            color: on ? (onDark ? const Color(0xFFFFFFFF) : p.primary) : null,
          ),
          child: Text(
            english ? 'English' : 'العربية',
            style: KioskFonts.style(
              english ? [kx.latinFace] : [kx.arabicFace],
              TextStyle(fontSize: fs, fontWeight: FontWeight.w700, color: ink, height: 1.2),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: EdgeInsets.all(.1.em),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        color: onDark ? null : p.background,
        border: Border.all(width: .04.em, color: onDark ? const Color(0x66FFFFFF) : p.border),
      ),
      // The order stays Arabic then English in both directions.
      child: Row(mainAxisSize: MainAxisSize.min, children: [item(false), item(true)]),
    );
  }
}

/// "3 items", in Arabic with its number forms (صنف واحد، صنفان، ٣ أصناف، ١١ صنفًا).
String phoneItems(Kx kx, int n) {
  if (kx.isEnglish) return n == 1 ? '1 item' : '$n items';
  if (n == 1) return 'صنف واحد';
  if (n == 2) return 'صنفان';
  return '${kx.number(n)} ${n <= 10 ? 'أصناف' : 'صنفًا'}';
}

/// "2 drinks", in Arabic with its number forms (مشروب واحد، مشروبان، ٣ مشروبات، ١١ مشروبًا).
String phoneDrinks(Kx kx, int n) {
  if (kx.isEnglish) return n == 1 ? '1 drink' : '$n drinks';
  if (n == 1) return 'مشروب واحد';
  if (n == 2) return 'مشروبان';
  return '${kx.number(n)} ${n <= 10 ? 'مشروبات' : 'مشروبًا'}';
}

/// The café's bar (the mockup's KCafeMenu footer): how many drinks, the total and
/// "View order", in the secondary colour. Part of the layout, below the list.
class PhoneCafeBar extends StatelessWidget {
  const PhoneCafeBar({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    const white = Color(0xFFFFFFFF);
    return Container(
      color: p.secondary,
      padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: kPhoneLandscape(context) ? .2.em : .5.em),
      child: Row(
        children: [
          Text(
            phoneDrinks(kx, flow.cart.count),
            key: const ValueKey('cart-count'),
            style: pf(kx, .45.em, c: const Color(0xD9FFFFFF)),
          ),
          SizedBox(width: .5.em),
          Expanded(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: phonePrice(kx, flow.cart.total, .9.em, c: white),
              ),
            ),
          ),
          SizedBox(width: .4.em),
          Tap(
            key: const ValueKey('review-order'),
            onTap: flow.openCart,
            child: Container(
              constraints: BoxConstraints(minHeight: math.max(1.8.em, kTap(context))),
              alignment: Alignment.center,
              padding: EdgeInsets.symmetric(horizontal: 1.3 * .55.em),
              decoration: BoxDecoration(color: p.accent, borderRadius: BorderRadius.circular(999)),
              child: Text(
                kx.L('عرض الطلب', 'View order'),
                style: pf(kx, .55.em, w: FontWeight.w700, c: white, height: 1.2),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
