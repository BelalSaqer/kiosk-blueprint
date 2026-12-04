import 'package:flutter/widgets.dart';

/// The kiosk's layouts, picked from the window's size and shape.
///
/// - [compact]: a phone (portrait under 600 wide, or any phone on its side).
/// - [medium]: a small tablet in portrait (600–899 wide).
/// - [kiosk]: the 1080×1920 portrait kiosk, and anything portrait from 900 wide.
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
/// 1080×1920 kiosk gets exactly 1080×1920). Landscape from 600 tall is 1080
/// tall and 1440–2560 wide; a phone on its side gets the phone's portrait
/// canvas, letterboxed.
KFrame kFrameFor(Size s) {
  final portrait = s.height >= s.width;
  if (!portrait && s.shortestSide >= 600) {
    final w = (1080 * s.width / s.height).clamp(1440.0, 2560.0);
    return KFrame(KLayout.wide, Size(w, 1080));
  }
  if (!portrait) return const KFrame(KLayout.compact, Size(600, 1067));
  final cw = s.width < 600 ? 600.0 : (s.width < 900 ? 860.0 : 1080.0);
  final layout = s.width < 600 ? KLayout.compact : (s.width < 900 ? KLayout.medium : KLayout.kiosk);
  return KFrame(layout, Size(cw, cw * s.height / s.width));
}

/// Hands the shell's [KFrame] to the screens below it.
class KFrameScope extends InheritedWidget {
  const KFrameScope({super.key, required this.frame, required super.child});
  final KFrame frame;

  static KFrame of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<KFrameScope>()!.frame;

  @override
  bool updateShouldNotify(KFrameScope oldWidget) => frame != oldWidget.frame;
}
