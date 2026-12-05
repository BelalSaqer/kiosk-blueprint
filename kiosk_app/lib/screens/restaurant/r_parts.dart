import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';

/// The restaurant's price text (`.kb-price`): primary, Latin, heavy.
TextStyle kbPrice(Kx kx, double size, {Color? c}) => kx.f(size, w: FontWeight.w800, c: c ?? kx.p.primary, font: KFont.latin);

/// The restaurant's primary gradient (buttons, the bag, the plus).
LinearGradient kbRed(Kx kx) => down(kx.p.primary, kx.p.primaryShade);

enum RBtnKind { red, line, cream }

/// A restaurant button (`.kb-btn`): a pill 2.6em high at .62em text.
class RBtn extends StatelessWidget {
  const RBtn({
    super.key,
    required this.label,
    required this.onTap,
    this.kind = RBtnKind.red,
    this.font = .62 * kEm,
    this.height,
    this.arrow,
  });

  final String label;
  final VoidCallback? onTap;
  final RBtnKind kind;
  final double font;
  final double? height;
  final String? arrow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final color = kind == RBtnKind.red ? p.onPrimary : p.text;
    final label = Text(
      this.label,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      softWrap: false,
      style: kx.f(font, w: kind == RBtnKind.cream ? FontWeight.w600 : FontWeight.w800, c: color),
    );
    return Tap(
      onTap: onTap,
      child: Container(
        height: height ?? font * 2.6,
        padding: EdgeInsets.symmetric(horizontal: font),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          gradient: kind == RBtnKind.red ? kbRed(kx) : null,
          color: switch (kind) {
            RBtnKind.red => null,
            RBtnKind.line => p.background,
            RBtnKind.cream => p.surface2,
          },
          border: kind == RBtnKind.line ? Border.all(width: font * .1, color: p.secondary) : null,
          boxShadow: kind == RBtnKind.red ? [drop(font * .25, 0, cmix(p.primary, .28))] : null,
        ),
        child: arrow == null
            ? Center(child: label)
            : Row(
                children: [
                  Expanded(child: label),
                  Container(
                    width: font * 1.7,
                    height: font * 1.7,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0x33FFFFFF)),
                    child: Text(
                      arrow!,
                      style: kx.f(font, w: FontWeight.w800, c: color, height: 1),
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}

/// The brand's name written in place of a missing logo.
Widget brandWord(Kx kx, double size, {Color? c}) => FittedBox(
  fit: BoxFit.scaleDown,
  child: Text(
    kx.brandName(),
    textAlign: TextAlign.center,
    style: kx.f(size, w: FontWeight.w900, c: c ?? kx.p.primary, font: KFont.latin, height: 1.05),
  ),
);

/// A scrim over the screen below a pop-up (`.kx-scrim`).
class Scrim extends StatelessWidget {
  const Scrim({super.key, this.share = .62, this.onTap});
  final double share;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    // BlockSemantics: the dimmed page under it is hidden from screen readers too, so only the
    // sheet or pop-up drawn after it can be reached while it is open.
    return Positioned.fill(
      child: BlockSemantics(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: ColoredBox(color: cmix(kx.p.shadow, share)),
        ),
      ),
    );
  }
}

/// The arrow that points forward in the customer's language.
String forward(Kx kx) => kx.isEnglish ? '→' : '←';
String backward(Kx kx) => kx.isEnglish ? '←' : '→';
