import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../design/digits.dart';
import '../design/em_units.dart';
import '../design/kiosk_design.dart';
import '../order/cart.dart';

export '../design/digits.dart';
export '../design/em_units.dart';

/// CSS `linear-gradient(<deg>, …)` (0deg points up, 90deg right).
LinearGradient cssLinear(double deg, List<Color> colors, [List<double>? stops]) {
  final r = deg * math.pi / 180;
  final dx = math.sin(r), dy = -math.cos(r);
  final m = math.max(dx.abs(), dy.abs());
  return LinearGradient(begin: Alignment(-dx / m, -dy / m), end: Alignment(dx / m, dy / m), colors: colors, stops: stops);
}

/// Top to bottom.
LinearGradient down(Color a, Color b) => LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [a, b]);

/// A shadow below (CSS `0 y blur color`).
BoxShadow drop(double y, double blur, Color c, {double spread = 0}) =>
    BoxShadow(offset: Offset(0, y), blurRadius: blur, spreadRadius: spread, color: c);

/// A ring drawn over the box's edge (CSS `inset 0 0 0 w color`).
BoxDecoration ring(double width, Color color, {BorderRadiusGeometry? radius, BoxShape shape = BoxShape.rectangle}) => BoxDecoration(
  border: Border.all(width: width, color: color),
  borderRadius: radius,
  shape: shape,
);

/// Something to tap: it dips a little while pressed and plays the tap sound.
/// With a keyboard, Tab reaches it, Enter or Space presses it, and a ring shows
/// where the focus is; a mouse pointer over it becomes a hand.
class Tap extends StatefulWidget {
  const Tap({super.key, required this.child, this.onTap, this.onLongPress});

  /// Played on every tap (the shell sets it from the design's tap sound).
  static VoidCallback? sound;

  final Widget child;
  final VoidCallback? onTap;
  final VoidCallback? onLongPress;

  @override
  State<Tap> createState() => _TapState();
}

class _TapState extends State<Tap> {
  bool _down = false;
  bool _focused = false;

  void _set(bool v) {
    if (_down != v && mounted) setState(() => _down = v);
  }

  void _tap() {
    Tap.sound?.call();
    widget.onTap?.call();
  }

  @override
  Widget build(BuildContext context) {
    final active = widget.onTap != null || widget.onLongPress != null;
    return FocusableActionDetector(
      enabled: widget.onTap != null,
      mouseCursor: active ? SystemMouseCursors.click : MouseCursor.defer,
      onShowFocusHighlight: (on) => setState(() => _focused = on),
      actions: {
        // Enter and Space send one or the other, by platform.
        ActivateIntent: CallbackAction<ActivateIntent>(onInvoke: (_) => _tap()),
        ButtonActivateIntent: CallbackAction<ButtonActivateIntent>(onInvoke: (_) => _tap()),
      },
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: active ? (_) => _set(true) : null,
        onTapUp: active ? (_) => _set(false) : null,
        onTapCancel: active ? () => _set(false) : null,
        onTap: widget.onTap == null ? null : _tap,
        onLongPress: widget.onLongPress,
        child: CustomPaint(
          foregroundPainter: _focused ? const _FocusRing() : null,
          child: AnimatedScale(scale: _down ? 0.97 : 1, duration: const Duration(milliseconds: 90), child: widget.child),
        ),
      ),
    );
  }
}

/// Where the keyboard is: dark on white, so it shows on any colour.
class _FocusRing extends CustomPainter {
  const _FocusRing();

  @override
  void paint(Canvas canvas, Size size) {
    final box = RRect.fromRectAndRadius(Offset.zero & size, Radius.circular(.3.em));
    final line = Paint()..style = PaintingStyle.stroke;
    canvas.drawRRect(
      box,
      line
        ..color = const Color(0xFFFFFFFF)
        ..strokeWidth = .2.em,
    );
    canvas.drawRRect(
      box,
      line
        ..color = const Color(0xFF0B57D0)
        ..strokeWidth = .1.em,
    );
  }

  @override
  bool shouldRepaint(_FocusRing old) => false;
}

/// Its child, or the same room left empty: what is around it stays where it is.
class KeepSpace extends StatelessWidget {
  const KeepSpace({super.key, required this.visible, required this.child});
  final bool visible;
  final Widget child;

  @override
  Widget build(BuildContext context) =>
      Visibility(visible: visible, maintainSize: true, maintainAnimation: true, maintainState: true, child: child);
}

/// An emoji picture (the demo menu's art).
class Emoji extends StatelessWidget {
  const Emoji(this.art, this.size, {super.key});
  final String art;
  final double size;

  /// The system's colour emoji faces (Windows, Android, Apple).
  static const _emojiFaces = ['Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji', 'Apple Color Emoji'];

  @override
  Widget build(BuildContext context) {
    return Text(
      art,
      textAlign: TextAlign.center,
      textDirection: TextDirection.ltr,
      style: TextStyle(fontSize: size, height: 1.1, color: const Color(0xFF000000), fontFamilyFallback: _emojiFaces),
    );
  }
}

/// A countdown in a ring (`.kx-ring`).
class CountRing extends StatelessWidget {
  const CountRing(this.value, {super.key, required this.ring, required this.text, required this.style, this.size = 34});
  final int value;
  final Color ring;
  final Color text;
  final TextStyle style;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size * 2.1,
    height: size * 2.1,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      border: Border.all(width: size * .18, color: ring),
    ),
    child: Builder(
      builder: (context) {
        // Arabic-Indic digits in an Arabic screen.
        final digits = Directionality.maybeOf(context) == TextDirection.rtl ? arabicDigits('$value') : '$value';
        return Text(
          digits,
          textDirection: TextDirection.ltr,
          style: style.copyWith(color: text, fontSize: size, height: 1),
        );
      },
    ),
  );
}

/// A design picture (logo); when it cannot be shown, [fallback].
class MediaImage extends StatelessWidget {
  const MediaImage(this.media, {super.key, required this.fallback, this.fit = BoxFit.contain, this.grey = false});
  final DesignMedia? media;
  final Widget fallback;
  final BoxFit fit;
  final bool grey;

  static const _greyMatrix = <double>[
    0.2126, 0.7152, 0.0722, 0, 0, //
    0.2126, 0.7152, 0.0722, 0, 0, //
    0.2126, 0.7152, 0.0722, 0, 0, //
    0, 0, 0, 1, 0,
  ];

  @override
  Widget build(BuildContext context) {
    final m = media;
    if (m == null || !m.isImage) return fallback;
    Widget img = Image.memory(m.bytes, fit: fit, gaplessPlayback: true, errorBuilder: (_, _, _) => fallback);
    if (grey) img = ColorFiltered(colorFilter: const ColorFilter.matrix(_greyMatrix), child: img);
    return img;
  }
}

// ── The Saudi riyal sign ─────────────────────────────────────────────────

const _sarPath =
    'M699.62,1113.02h0c-20.06,44.48-33.32,92.75-38.4,143.37l424.51-90.24c20.06-44.47,33.31-92.75,38.4-143.37l-424.51,90.24Z'
    'M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37'
    'l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99'
    'v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37'
    'l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4'
    'l424.53-90.28Z';
const _sarBox = Size(1124.14, 1256.39);

/// An SVG path's "d" (M, L, H, V, C and Z, absolute or relative) as a [Path].
Path parseSvgPath(String d) {
  final tokens = RegExp(r'[MmLlHhVvCcZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?').allMatches(d).map((m) => m.group(0)!).toList();
  final path = Path();
  var i = 0;
  var cmd = '';
  double x = 0, y = 0, sx = 0, sy = 0;
  bool isCmd(String t) => RegExp(r'^[A-Za-z]$').hasMatch(t);
  double next() => double.parse(tokens[i++]);
  while (i < tokens.length) {
    if (isCmd(tokens[i])) cmd = tokens[i++];
    switch (cmd) {
      case 'M':
        x = next();
        y = next();
        path.moveTo(x, y);
        sx = x;
        sy = y;
        cmd = 'L';
      case 'm':
        x += next();
        y += next();
        path.moveTo(x, y);
        sx = x;
        sy = y;
        cmd = 'l';
      case 'L':
        x = next();
        y = next();
        path.lineTo(x, y);
      case 'l':
        x += next();
        y += next();
        path.lineTo(x, y);
      case 'H':
        x = next();
        path.lineTo(x, y);
      case 'h':
        x += next();
        path.lineTo(x, y);
      case 'V':
        y = next();
        path.lineTo(x, y);
      case 'v':
        y += next();
        path.lineTo(x, y);
      case 'C':
        final a = [next(), next(), next(), next(), next(), next()];
        path.cubicTo(a[0], a[1], a[2], a[3], a[4], a[5]);
        x = a[4];
        y = a[5];
      case 'c':
        final a = [next(), next(), next(), next(), next(), next()];
        path.cubicTo(x + a[0], y + a[1], x + a[2], y + a[3], x + a[4], y + a[5]);
        x += a[4];
        y += a[5];
      case 'Z' || 'z':
        path.close();
        x = sx;
        y = sy;
        cmd = '';
      default:
        i++;
    }
  }
  return path;
}

final Path _sar = parseSvgPath(_sarPath);

class _SarPainter extends CustomPainter {
  _SarPainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final s = math.min(size.width / _sarBox.width, size.height / _sarBox.height);
    canvas.save();
    canvas.translate((size.width - _sarBox.width * s) / 2, (size.height - _sarBox.height * s) / 2);
    canvas.scale(s);
    canvas.drawPath(_sar, Paint()..color = color);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_SarPainter old) => old.color != color;
}

/// The riyal sign at a text size, in the text's colour (`.kb-sar`).
class SarSign extends StatelessWidget {
  const SarSign({super.key, required this.size, required this.color});
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) => CustomPaint(size: Size(size * .82, size * .92), painter: _SarPainter(color));
}

/// An amount on a screen: the riyal sign to its LEFT with a space between, in
/// either language (the Saudi Central Bank's symbol guidelines), and the digits
/// as the screen's language writes them (see screenAmount). [prefix] goes
/// between the sign and the number ("⃁ +3.00"); [signColor] tints the sign only.
class Money extends StatelessWidget {
  const Money(this.amount, {super.key, required this.style, this.prefix = '', this.sign = true, this.signColor});

  /// In halalas.
  final int amount;
  final TextStyle style;
  final String prefix;
  final bool sign;
  final Color? signColor;

  @override
  Widget build(BuildContext context) {
    final fs = style.fontSize ?? 14;
    final arabic = Directionality.maybeOf(context) == TextDirection.rtl;
    return Text.rich(
      TextSpan(
        style: style,
        children: [
          if (sign)
            WidgetSpan(
              alignment: PlaceholderAlignment.middle,
              child: Padding(
                padding: EdgeInsets.only(right: fs * .25),
                child: SarSign(size: fs, color: signColor ?? style.color ?? const Color(0xFF000000)),
              ),
            ),
          TextSpan(text: '$prefix${screenAmount(amount, arabic: arabic)}'),
        ],
      ),
      // Left to right in both languages, so the sign stays on the number's left.
      textDirection: TextDirection.ltr,
      maxLines: 1,
      softWrap: false,
    );
  }
}

// ── Shapes ────────────────────────────────────────────────────────────────

/// A box narrower at the bottom (the café's cups and tiles).
class TrapezoidClipper extends CustomClipper<Path> {
  const TrapezoidClipper(this.inset);

  /// Each bottom corner's inset, as a share of the width.
  final double inset;

  @override
  Path getClip(Size s) => Path()
    ..moveTo(0, 0)
    ..lineTo(s.width, 0)
    ..lineTo(s.width * (1 - inset), s.height)
    ..lineTo(s.width * inset, s.height)
    ..close();

  @override
  bool shouldReclip(TrapezoidClipper old) => old.inset != inset;
}

/// Paints a trapezoid tile: its fill and its edge.
class TrapezoidPainter extends CustomPainter {
  TrapezoidPainter({required this.inset, required this.gradient, required this.edge, this.edgeWidth = 1});
  final double inset;
  final Gradient gradient;
  final Color edge;
  final double edgeWidth;

  @override
  void paint(Canvas canvas, Size size) {
    final path = TrapezoidClipper(inset).getClip(size);
    canvas.drawPath(path, Paint()..shader = gradient.createShader(Offset.zero & size));
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = edgeWidth
        ..color = edge,
    );
  }

  @override
  bool shouldRepaint(TrapezoidPainter old) =>
      old.gradient != gradient || old.edge != edge || old.edgeWidth != edgeWidth || old.inset != inset;
}

/// A paper edge: half circles bitten out of the bottom.
class ScallopClipper extends CustomClipper<Path> {
  const ScallopClipper({required this.radius, required this.step});
  final double radius;
  final double step;

  @override
  Path getClip(Size s) {
    final body = Path()..addRect(Offset.zero & s);
    final bites = Path();
    for (var x = step / 2; x < s.width + step; x += step) {
      bites.addOval(Rect.fromCircle(center: Offset(x, s.height), radius: radius));
    }
    return Path.combine(PathOperation.difference, body, bites);
  }

  @override
  bool shouldReclip(ScallopClipper old) => old.radius != radius || old.step != step;
}

/// The café field's faint diagonal weave.
class WeavePainter extends CustomPainter {
  const WeavePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final light = Paint()
      ..color = const Color(0x06FFFFFF)
      ..strokeWidth = 4;
    final dark = Paint()
      ..color = const Color(0x08000000)
      ..strokeWidth = 4;
    const step = 20.0 * 1.4142;
    final n = ((size.width + size.height) / step).ceil();
    for (var i = -n; i <= n; i++) {
      final o = i * step;
      canvas.drawLine(Offset(o, size.height), Offset(o + size.height, 0), light);
      canvas.drawLine(Offset(o, 0), Offset(o + size.height, size.height), dark);
    }
  }

  @override
  bool shouldRepaint(WeavePainter old) => false;
}

/// "Step {n} of {total}" with its numbers.
String fillStep(String pattern, int n, int total, {bool arabic = false}) {
  String d(int x) => arabic ? arabicDigits('$x') : '$x';
  return pattern.replaceAll('{n}', d(n)).replaceAll('{total}', d(total));
}
