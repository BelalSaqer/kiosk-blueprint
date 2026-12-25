import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../widgets/kiosk_widgets.dart' show kEm, EmUnits;

/// The kiosk's layouts, picked from the window's size and shape.
///
/// - [compact]: a phone (portrait under 600 wide, or any phone on its side).
/// - [medium]: a tablet in portrait (600–899 wide, or wider but not as tall as a kiosk).
/// - [kiosk]: the 1080×1920 portrait kiosk, and any portrait window from 900 wide with its shape.
/// - [wide]: a landscape screen whose short side is 600 or more.
enum KLayout { compact, medium, kiosk, wide }

/// The layout and the canvas it is drawn on, in design pixels; the shell
/// scales the canvas to fit the window.
class KFrame {
  const KFrame(this.layout, this.canvas);
  final KLayout layout;
  final Size canvas;

  bool get wide => layout == KLayout.wide;
  bool get compact => layout == KLayout.compact;

  /// A phone on its side: compact on a canvas wider than tall.
  bool get phoneLandscape => compact && canvas.width > canvas.height;

  @override
  bool operator ==(Object other) => other is KFrame && other.layout == layout && other.canvas == canvas;

  @override
  int get hashCode => Object.hash(layout, canvas);

  @override
  String toString() => 'KFrame(${layout.name}, ${canvas.width}×${canvas.height})';
}

/// The frame for a window of [s] logical pixels.
///
/// Portrait keeps the window's shape on a canvas 600, 860 or 1080 wide (so a
/// 1080×1920 kiosk gets exactly 1080×1920; the 1080 canvas needs about that
/// height, see [_kioskShape]). Landscape from 600 tall is 1080
/// tall and 1440–2560 wide. A phone on its side (landscape under 600 tall) is
/// compact on a landscape canvas 600 tall: the density of the same phone held
/// upright (600 across its short side), so text keeps its size; the phone
/// screens lay themselves out for it (see [kPhoneLandscape]).
KFrame kFrameFor(Size s) {
  final portrait = s.height >= s.width;
  if (!portrait && s.shortestSide >= 600) {
    final w = (1080 * s.width / s.height).clamp(1440.0, 2560.0);
    return KFrame(KLayout.wide, Size(w, 1080));
  }
  if (!portrait) return KFrame(KLayout.compact, Size(s.width * 600 / s.height, 600));
  final (layout, cw) = s.width < 600
      ? (KLayout.compact, 600.0)
      : s.width < 900 || s.height < s.width * _kioskShape
      ? (KLayout.medium, 860.0)
      : (KLayout.kiosk, 1080.0);
  return KFrame(layout, Size(cw, cw * s.height / s.width));
}

/// How tall the kiosk layout must be for its width: its welcome places the order
/// buttons from the top of 1920, so a shorter window would cut them off.
const _kioskShape = 1.74;

/// The portrait kiosk's frame: what a screen gets when no shell is above it (a test drawing one widget).
const kKioskFrame = KFrame(KLayout.kiosk, Size(1080, 1920));

/// Hands the shell's [KFrame] to the screens below it, with [scale]: real
/// pixels per design pixel (the shell's FittedBox scale).
class KFrameScope extends InheritedWidget {
  const KFrameScope({super.key, required this.frame, this.scale = 1, required super.child});
  final KFrame frame;
  final double scale;

  /// The frame, or the portrait kiosk's without a shell.
  static KFrame of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<KFrameScope>()?.frame ?? kKioskFrame;

  /// Real pixels per design pixel (1 without a shell).
  static double scaleOf(BuildContext context) => context.dependOnInheritedWidgetOfExactType<KFrameScope>()?.scale ?? 1;

  @override
  bool updateShouldNotify(KFrameScope oldWidget) => frame != oldWidget.frame || scale != oldWidget.scale;
}

/// The side of a tappable, in design pixels, so it is at least 48 real pixels
/// on the screen: 1.2 em on the kiosk, about 1.85 em on a 390 px phone.
double kTap(BuildContext context) => tapSize(KFrameScope.scaleOf(context));

/// Whether the phone screens are on a phone held sideways (see [KFrame.phoneLandscape]):
/// they then keep one slim pinned bar, and every sheet scrolls with its buttons pinned.
bool kPhoneLandscape(BuildContext context) => KFrameScope.of(context).phoneLandscape;

/// [kTap] at [scale] real pixels per design pixel.
double tapSize(double scale) => math.max(1.2.em, 48 / scale);

/// [child] in a box at least [side] by [side], placed by [alignment]: a small
/// tappable (a text link, a round button) made big enough to touch.
Widget tapBox(double side, Widget child, {AlignmentGeometry alignment = Alignment.center}) => ConstrainedBox(
  constraints: BoxConstraints(minWidth: side, minHeight: side),
  child: Align(alignment: alignment, widthFactor: 1, heightFactor: 1, child: child),
);

/// The wide menu's rail and cart panel (em), and the stage's side padding.
const kWideRail = 5.0;
const kWidePanel = 11.0;
const kWidePad = .8;

/// The width of the menu's product grid in em: in wide, the canvas less the rail,
/// the cart panel and the stage's padding.
double menuGridEm(KFrame f) => f.canvas.width / kEm - kWideRail - kWidePanel - 2 * kWidePad;

/// How many columns the menu's product grid has: 2 on a phone or a tablet in
/// portrait, 3 on the kiosk, and in wide one per 6 em of grid, 3 to 5.
int menuColumns(KFrame f, double gridWidthEm) => switch (f.layout) {
  KLayout.compact || KLayout.medium => 2,
  KLayout.kiosk => 3,
  KLayout.wide => (gridWidthEm / 6).floor().clamp(3, 5),
};

/// A pop-up in a [Stack]: a sheet along the bottom in portrait ([height] tall,
/// or as tall as [child]), a dialog in the middle in wide, at most [maxWidth]
/// wide and 92 % of the canvas tall.
Widget kOverlay({required KFrame f, required Widget child, double? height, double maxWidth = 26 * kEm}) {
  if (!f.wide) return Positioned(left: 0, right: 0, bottom: 0, height: height, child: child);
  return Positioned.fill(
    child: Center(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth, maxHeight: f.canvas.height * .92),
        child: child,
      ),
    ),
  );
}
