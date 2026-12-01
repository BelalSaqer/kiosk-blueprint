import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../design/kiosk_type.dart';

const _white = Color(0xFFFFFFFF);
const _black = Color(0xFF000000);

/// The café's crimson field (`.kc-field`): the gradient and its faint weave.
class CField extends StatelessWidget {
  const CField({super.key, this.frame = true});
  final bool frame;

  @override
  Widget build(BuildContext context) {
    final p = KxScope.of(context).p;
    return Stack(
      children: [
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(gradient: cssLinear(160, [p.highlightAccent, p.primary, p.secondary], const [0, .38, 1])),
          ),
        ),
        const Positioned.fill(child: CustomPaint(painter: WeavePainter())),
        if (frame)
          Positioned.fill(
            left: 1.5.em,
            top: 1.5.em,
            right: 1.5.em,
            bottom: 1.5.em,
            child: IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  border: Border.all(width: 1.5, color: const Color(0x38FFFFFF)),
                  borderRadius: BorderRadius.circular(.3.em),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// A round glass button (`.kc-round`): 1.9em at .9em text.
class CRound extends StatelessWidget {
  const CRound({super.key, required this.label, this.onTap, this.light = false, this.border = true, this.shadow = false});
  final String label;
  final VoidCallback? onTap;

  /// On the cream sheets: white, with the text colour.
  final bool light;
  final bool border;
  final bool shadow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final fs = .9.em;
    return Tap(
      onTap: onTap,
      child: Container(
        width: 1.9 * fs,
        height: 1.9 * fs,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: light ? _white : const Color(0x29FFFFFF),
          border: border ? Border.all(width: 1.5, color: light ? kx.p.border : const Color(0x4DFFFFFF)) : null,
          boxShadow: shadow ? [drop(.05.em, .2.em, const Color(0x0F000000))] : null,
        ),
        child: Text(
          label,
          style: kx.f(fs, w: FontWeight.w700, c: light ? kx.p.text : _white, height: 1),
        ),
      ),
    );
  }
}

enum CBtnKind { red, cream, white, ghost }

/// A café button (`.kc-btn`): 2.6em high at .7em text.
class CBtn extends StatelessWidget {
  const CBtn({super.key, required this.label, required this.onTap, this.kind = CBtnKind.red, this.font = .7 * kEm, this.height});
  final String label;
  final VoidCallback? onTap;
  final CBtnKind kind;
  final double font;
  final double? height;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final color = switch (kind) {
      CBtnKind.red => p.onPrimary,
      CBtnKind.cream => p.text,
      CBtnKind.white => p.secondary,
      CBtnKind.ghost => _white,
    };
    return Tap(
      onTap: onTap,
      child: Container(
        height: height ?? 2.6 * font,
        alignment: Alignment.center,
        padding: EdgeInsets.symmetric(horizontal: font * .6),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(1.3 * font),
          color: switch (kind) {
            CBtnKind.red => p.primary,
            CBtnKind.cream => p.surface,
            _ => null,
          },
          gradient: kind == CBtnKind.white ? down(_white, p.background) : null,
          border: switch (kind) {
            CBtnKind.cream => Border.all(width: 1.5, color: p.border),
            CBtnKind.ghost => Border.all(width: 1.5, color: const Color(0x80FFFFFF)),
            _ => null,
          },
          boxShadow: kind == CBtnKind.white ? [drop(.15.em, 0, cmix(p.secondary, .7, _black))] : null,
        ),
        child: Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: kx.f(font, w: FontWeight.w800, c: color),
        ),
      ),
    );
  }
}

/// A cup, narrower at the bottom, with a faded drink in it (`.kc-cup`).
class Cup extends StatelessWidget {
  const Cup({super.key, this.width = 3.6 * kEm, this.height = 4.2 * kEm, this.ringed = false});
  final double width;
  final double height;
  final bool ringed;

  @override
  Widget build(BuildContext context) {
    final p = KxScope.of(context).p;
    return SizedBox(
      width: width,
      height: height,
      child: CustomPaint(
        painter: TrapezoidPainter(
          inset: .08,
          gradient: down(_white, p.background),
          edge: ringed ? p.border : const Color(0x00000000),
          edgeWidth: ringed ? .08.em : 0,
        ),
        child: Center(child: Emoji('☕', 1.6.em, grey: true, opacity: .45)),
      ),
    );
  }
}

/// A café price: the riyal sign, then the serif figures (`.kc-price`).
class CPrice extends StatelessWidget {
  const CPrice(this.amount, {super.key, this.size = .75 * kEm, this.color, this.prefix = ''});

  /// In halalas.
  final int amount;
  final double size;
  final Color? color;
  final String prefix;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    return Money(
      amount,
      prefix: prefix,
      style: kx.f(size, w: FontWeight.w600, c: color ?? kx.p.primary, font: KFont.display),
      signColor: kx.p.textMuted,
    );
  }
}

/// A small tinted label (`.kc-chip`).
class CChip extends StatelessWidget {
  const CChip(this.text, {super.key, this.wide = false});
  final String text;
  final bool wide;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final fs = .4.em;
    return Container(
      width: wide ? double.infinity : null,
      padding: EdgeInsets.symmetric(horizontal: .9 * fs, vertical: .35 * fs),
      decoration: BoxDecoration(color: cmix(kx.p.primary, .1, kx.p.background), borderRadius: BorderRadius.circular(fs)),
      child: Text(
        text,
        textAlign: TextAlign.center,
        style: kx.f(fs, c: kx.p.secondary),
      ),
    );
  }
}

/// The café's "continue"/"pay" bar (`.kc-go`).
class CGo extends StatelessWidget {
  const CGo({
    super.key,
    required this.label,
    required this.amount,
    this.lead = '',
    required this.onTap,
    this.height = 2.2 * kEm,
    this.centered = false,
    this.labelSize = .55 * kEm,
    this.radius = .6 * kEm,
  });
  final String label;

  /// The amount at the bar's end in halalas, and what goes before it ("· ").
  final int amount;
  final String lead;
  final VoidCallback? onTap;
  final double height;
  final bool centered;
  final double labelSize;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final label = Text(
      this.label,
      style: kx.f(labelSize, w: FontWeight.w800, c: p.onPrimary),
    );
    final style = kx.f(KType.bodyLarge.em, c: p.onPrimary, font: KFont.display);
    final trail = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (lead.isNotEmpty) Text(lead, style: style),
        Money(amount, style: style),
      ],
    );
    return Opacity(
      opacity: onTap == null ? .5 : 1,
      child: Tap(
        onTap: onTap,
        child: Container(
          height: height,
          padding: EdgeInsets.symmetric(horizontal: .75.em),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(radius),
            gradient: cssLinear(90, [p.highlightAccent, p.primaryDeep]),
          ),
          child: Row(
            mainAxisAlignment: centered ? MainAxisAlignment.center : MainAxisAlignment.spaceBetween,
            children: [
              label,
              if (centered) SizedBox(width: .4.em),
              trail,
            ],
          ),
        ),
      ),
    );
  }
}

/// The tagline set in the serif, in italics (`.kc-tagline`), with a line each side.
Widget cTagline(Kx kx, String text, {double size = .85 * kEm, bool lines = true}) {
  final style = kx.f(size, c: cmix(_white, .85, kx.p.accent), font: KFont.display, italic: true, latinScript: !Kx.hasArabic(text));
  final line = Container(width: 1.9 * size, height: 1.5, color: const Color(0x59FFFFFF));
  return Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      if (lines) ...[line, SizedBox(width: .6 * size)],
      Flexible(
        child: Text(text, textAlign: TextAlign.center, style: style),
      ),
      if (lines) ...[SizedBox(width: .6 * size), line],
    ],
  );
}

/// The brand in the serif, in capitals, or its logo.
Widget cBrand(Kx kx, {required double size, required double maxLogoHeight, required double maxLogoWidth}) {
  final name = kx.brandName().toUpperCase();
  final arabic = Kx.hasArabic(name);
  final word = Text(
    name,
    textAlign: TextAlign.center,
    maxLines: 2,
    // Spaced capitals in Latin; Arabic is never spaced, and gets the Arabic line height.
    style: kx.f(
      size,
      w: FontWeight.w500,
      c: _white,
      font: KFont.display,
      spacing: .12 * size,
      height: arabic ? null : KLine.none,
      latinScript: !arabic,
    ),
  );
  final logo = kx.logo;
  if (logo == null) return word;
  return ConstrainedBox(
    constraints: BoxConstraints(maxHeight: maxLogoHeight, maxWidth: maxLogoWidth),
    child: MediaImage(logo, fallback: word),
  );
}
