// The phone's line icons, drawn from the mockups' SVG paths (a 24 × 24 grid,
// round caps). On the phone the interface uses these, never emoji; emoji stay
// for the menu's food art only.

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

enum PhoneIcons {
  /// The cart bag.
  bag(2),
  plus(3),
  minus(3),

  /// Forward in the reading direction (flips in Arabic).
  forward(2.6),

  /// Back in the reading direction (flips in Arabic).
  back(2.4),
  chevronDown(2.4),
  close(2.4),
  check(2.6),

  /// A payment card.
  card(2);

  const PhoneIcons(this.stroke);

  /// The SVG's stroke width on the 24 grid.
  final double stroke;

  /// Whether the icon points along the reading direction.
  bool get flips => this == forward || this == back;
}

/// One of [PhoneIcons], [size] across, in [color].
class PhoneIcon extends StatelessWidget {
  const PhoneIcon(this.icon, {super.key, required this.size, required this.color});
  final PhoneIcons icon;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.maybeOf(context) == TextDirection.rtl;
    return CustomPaint(
      size: Size.square(size),
      painter: _IconPainter(icon, color, flip: rtl && icon.flips),
    );
  }
}

class _IconPainter extends CustomPainter {
  _IconPainter(this.icon, this.color, {required this.flip});
  final PhoneIcons icon;
  final Color color;
  final bool flip;

  static Path _path(PhoneIcons icon) {
    final p = Path();
    void line(List<double> pts) {
      p.moveTo(pts[0], pts[1]);
      for (var i = 2; i < pts.length; i += 2) {
        p.lineTo(pts[i], pts[i + 1]);
      }
    }

    switch (icon) {
      case PhoneIcons.bag:
        // M5 8h14l-1.2 12H6.2z · M9 8a3 3 0 0 1 6 0
        line([5, 8, 19, 8, 17.8, 20, 6.2, 20]);
        p.close();
        p.addArc(Rect.fromCircle(center: const Offset(12, 8), radius: 3), math.pi, math.pi);
      case PhoneIcons.plus:
        line([12, 5, 12, 19]);
        line([5, 12, 19, 12]);
      case PhoneIcons.minus:
        line([5, 12, 19, 12]);
      case PhoneIcons.forward:
        // M5 12h14 · M13 6l6 6-6 6
        line([5, 12, 19, 12]);
        line([13, 6, 19, 12, 13, 18]);
      case PhoneIcons.back:
        // M15 5l-7 7 7 7
        line([15, 5, 8, 12, 15, 19]);
      case PhoneIcons.chevronDown:
        // M6 9l6 6 6-6
        line([6, 9, 12, 15, 18, 9]);
      case PhoneIcons.close:
        line([6, 6, 18, 18]);
        line([18, 6, 6, 18]);
      case PhoneIcons.check:
        // M5 12.5l4.5 4.5L19 7.5
        line([5, 12.5, 9.5, 17, 19, 7.5]);
      case PhoneIcons.card:
        p.addRRect(RRect.fromLTRBR(3, 6, 21, 18, const Radius.circular(2)));
        line([3, 10, 21, 10]);
        line([6.5, 14.5, 10, 14.5]);
    }
    return p;
  }

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.shortestSide / 24;
    canvas.save();
    if (flip) {
      canvas.translate(size.width, 0);
      canvas.scale(-1, 1);
    }
    canvas.scale(s);
    canvas.drawPath(
      _path(icon),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = icon.stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..color = color,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_IconPainter old) => old.icon != icon || old.color != color || old.flip != flip;
}
