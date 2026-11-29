import 'dart:math' as math;
import 'dart:ui' show Color;

import 'json_path.dart';

/// A colour as red, green and blue (0–255; may hold fractions while worked on).
class Rgb {
  const Rgb(this.r, this.g, this.b);
  final double r;
  final double g;
  final double b;
}

final _hex = RegExp(r'^#([0-9a-fA-F]{6})$');

/// "#RRGGBB" as a colour, else null.
Rgb? parseHex(Object? v) {
  if (v is! String) return null;
  final m = _hex.firstMatch(v.trim());
  if (m == null) return null;
  final n = int.parse(m.group(1)!, radix: 16);
  return Rgb(((n >> 16) & 255).toDouble(), ((n >> 8) & 255).toDouble(), (n & 255).toDouble());
}

String _toHex(Rgb c) {
  String h(double x) => x.clamp(0, 255).round().toRadixString(16).padLeft(2, '0');
  return '#${h(c.r)}${h(c.g)}${h(c.b)}'.toUpperCase();
}

List<double> _toHsl(Rgb c) {
  final r = c.r / 255, g = c.g / 255, b = c.b / 255;
  final mx = math.max(r, math.max(g, b)), mn = math.min(r, math.min(g, b));
  final l = (mx + mn) / 2;
  if (mx == mn) return [0, 0, l];
  final d = mx - mn;
  final s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  final double h;
  if (mx == r) {
    h = (g - b) / d + (g < b ? 6 : 0);
  } else if (mx == g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  return [h * 60, s, l];
}

Rgb _fromHsl(double h, double s, double l) {
  final c = (1 - (2 * l - 1).abs()) * s;
  final x = c * (1 - (((h / 60) % 2) - 1).abs());
  final m = l - c / 2;
  final List<double> v = h < 60
      ? [c, x, 0]
      : h < 120
          ? [x, c, 0]
          : h < 180
              ? [0, c, x]
              : h < 240
                  ? [0, x, c]
                  : h < 300
                      ? [x, 0, c]
                      : [c, 0, x];
  return Rgb((v[0] + m) * 255, (v[1] + m) * 255, (v[2] + m) * 255);
}

/// Lighter (amount > 0) or darker (amount < 0), as a share of the way to white or black.
String shade(String hex, double amount) {
  final c = parseHex(hex);
  if (c == null) return hex;
  final hsl = _toHsl(c);
  final l = hsl[2];
  final next = amount < 0 ? l + amount * l : l + amount * (1 - l);
  return _toHex(_fromHsl(hsl[0], hsl[1], next.clamp(0.0, 1.0)));
}

/// a moved t of the way towards b.
String mix(String a, String b, double t) {
  final x = parseHex(a), y = parseHex(b);
  if (x == null || y == null) return a;
  return _toHex(Rgb(x.r + (y.r - x.r) * t, x.g + (y.g - x.g) * t, x.b + (y.b - x.b) * t));
}

/// The kiosk's colour tokens from a design: the main colours, and each
/// advanced one given or worked out (the same rules as the designer).
Map<String, String> paletteOf(Object? config) {
  String col(String k, String fb) {
    final v = getPath(config, 'branding.colors.$k');
    return parseHex(v) != null ? (v as String).trim() : fb;
  }

  String adv(String k, String derived) {
    final v = getPath(config, 'branding.advancedColors.$k');
    return parseHex(v) != null ? (v as String).trim() : derived;
  }

  final primary = col('primary', '#0F6B6B');
  final onPrimary = col('onPrimary', '#FFFFFF');
  final secondary = col('secondary', '#17323A');
  final accent = col('accent', '#E3A23B');
  final background = col('background', '#FFFFFF');
  final surface = col('surface', '#F5F2EC');
  final textMuted = col('textMuted', '#4C5960');
  final border = col('border', '#E2DDD3');
  return {
    'primary': primary,
    'onPrimary': onPrimary,
    'secondary': secondary,
    'accent': accent,
    'background': background,
    'surface': surface,
    'textMuted': textMuted,
    'border': border,
    'text': col('text', '#1E2B31'),
    'success': col('success', '#2C7A51'),
    'highlightAccent': col('highlightAccent', '#E07A5F'),
    'primaryDeep': adv('primaryDeep', shade(primary, -0.24)),
    'primaryShade': adv('primaryShade', shade(primary, -0.15)),
    'accentSoft': adv('accentSoft', mix(accent, '#FFFFFF', 0.55)),
    'secondaryDeep': adv('secondaryDeep', shade(secondary, -0.25)),
    'surface2': adv('surface2', shade(surface, -0.04)),
    'surface3': adv('surface3', shade(surface, -0.08)),
    'menuGround': adv('menuGround', mix(surface, background, 0.5)),
    'textFaint': adv('textFaint', mix(textMuted, background, 0.12)),
    'edge': adv('edge', shade(border, -0.05)),
    'decoration': adv('decoration', mix(accent, '#FFFFFF', 0.6)),
    'glow': adv('glow', mix(surface, '#FFFFFF', 0.6)),
    'shadow': adv('shadow', shade(secondary, -0.6)),
    'secondaryLift': adv('secondaryLift', shade(secondary, 0.08)),
    'secondaryLift2': adv('secondaryLift2', shade(secondary, 0.12)),
  };
}

/// "#RRGGBB" as a Flutter colour (black when it is not one).
Color hexColor(String hex) {
  final c = parseHex(hex);
  if (c == null) return const Color(0xFF000000);
  return Color.fromARGB(255, c.r.round(), c.g.round(), c.b.round());
}

const _transparent = Color(0x00000000);

/// CSS `color-mix(in srgb, a share, b)`; b transparent keeps a at that opacity.
Color cmix(Color a, double share, [Color b = _transparent]) {
  if (b.a == 0) return a.withValues(alpha: a.a * share);
  return Color.lerp(b, a, share)!;
}

/// The design's colours as Flutter colours.
class KioskPalette {
  KioskPalette(this.hex)
      : primary = hexColor(hex['primary']!),
        onPrimary = hexColor(hex['onPrimary']!),
        secondary = hexColor(hex['secondary']!),
        accent = hexColor(hex['accent']!),
        background = hexColor(hex['background']!),
        surface = hexColor(hex['surface']!),
        textMuted = hexColor(hex['textMuted']!),
        border = hexColor(hex['border']!),
        text = hexColor(hex['text']!),
        success = hexColor(hex['success']!),
        highlightAccent = hexColor(hex['highlightAccent']!),
        primaryDeep = hexColor(hex['primaryDeep']!),
        primaryShade = hexColor(hex['primaryShade']!),
        accentSoft = hexColor(hex['accentSoft']!),
        secondaryDeep = hexColor(hex['secondaryDeep']!),
        surface2 = hexColor(hex['surface2']!),
        surface3 = hexColor(hex['surface3']!),
        menuGround = hexColor(hex['menuGround']!),
        textFaint = hexColor(hex['textFaint']!),
        edge = hexColor(hex['edge']!),
        decoration = hexColor(hex['decoration']!),
        glow = hexColor(hex['glow']!),
        shadow = hexColor(hex['shadow']!),
        secondaryLift = hexColor(hex['secondaryLift']!),
        secondaryLift2 = hexColor(hex['secondaryLift2']!);

  factory KioskPalette.of(Object? config) => KioskPalette(paletteOf(config));

  final Map<String, String> hex;
  final Color primary, onPrimary, secondary, accent, background, surface, textMuted, border, text, success;
  final Color highlightAccent, primaryDeep, primaryShade, accentSoft, secondaryDeep, surface2, surface3;
  final Color menuGround, textFaint, edge, decoration, glow, shadow, secondaryLift, secondaryLift2;
}
