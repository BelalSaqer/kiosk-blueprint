import 'package:flutter/widgets.dart';
import 'package:google_fonts/google_fonts.dart';

import 'catalog.dart';
import 'digits.dart';
import 'json_path.dart';
import '../widgets/kiosk_widgets.dart' show EmUnits;
import 'kiosk_design.dart';
import 'kiosk_type.dart';
import 'palette.dart';

/// The faces the kiosk sets text in.
enum KFont {
  /// The customer's language first (Arabic or Latin face), the other after it.
  main,

  /// Figures and prices: the Latin face.
  latin,

  /// The café's names and figures: a serif display face.
  display,

  /// The staff screens and the receipt: Almarai.
  plain,
}

/// Faces the system has for symbols and emoji (✓, ↻, ♿, 🔊…), tried last.
const kSymbolFaces = ['Segoe UI Symbol', 'Segoe UI Emoji', 'Noto Sans Symbols 2', 'Noto Color Emoji', 'Apple Color Emoji'];

/// Fonts from Google Fonts (downloaded once, then kept on the device);
/// without them (tests, or offline on the first run) the system's.
class KioskFonts {
  static bool online = true;
  static final Map<String, List<String>> _resolved = {};

  static TextStyle style(List<String> families, TextStyle base) {
    if (!online || families.isEmpty) {
      return base.copyWith(fontFamily: families.firstOrNull, fontFamilyFallback: [...families.skip(1), ...kSymbolFaces]);
    }
    final key = '${families.join(',')}|${base.fontWeight?.value ?? 400}|${base.fontStyle?.index ?? 0}';
    final names = _resolved[key] ??= _resolve(families, base);
    return base.copyWith(fontFamily: names.first, fontFamilyFallback: [...names.skip(1), ...kSymbolFaces]);
  }

  static List<String> _resolve(List<String> families, TextStyle base) {
    final out = <String>[];
    for (final f in families) {
      try {
        final s = GoogleFonts.getFont(f, fontWeight: base.fontWeight, fontStyle: base.fontStyle);
        if (s.fontFamily != null) out.add(s.fontFamily!);
        out.addAll(s.fontFamilyFallback ?? const []);
      } catch (_) {
        out.add(f);
      }
    }
    return out;
  }
}

/// Everything a kiosk screen reads from the design: values, texts in the
/// customer's language, colours and fonts (the simulator's `t`, `L`, `vars`).
class Kx {
  Kx({required this.design, required this.catalog, required this.isEnglish, this.compact = false});

  final KioskDesign design;
  final Catalog catalog;
  final bool isEnglish;

  /// A phone's layout: [f] keeps small text readable and titles a step down (see [KType.fit]).
  final bool compact;

  KioskPalette get p => design.palette;
  Map<String, Object?> get config => design.config;
  bool get isCafe => design.isCafe;
  TextDirection get dir => isEnglish ? TextDirection.ltr : TextDirection.rtl;

  // ── Values ──
  Object? v(String path) => getPath(config, path);
  bool b(String path) => v(path) == true;
  int n(String path, int fallback) {
    final x = v(path);
    return x is num ? x.toInt() : fallback;
  }

  /// A number of seconds from the design, within the catalog's limits (see catalogSeconds).
  int seconds(String path) => catalogSeconds(catalog, config, path);

  String s(String path, [String fallback = '']) {
    final x = v(path);
    return x is String ? x : fallback;
  }

  /// A text setting as the kiosk shows it: the shown language, else the other one, else the catalog's default.
  String t(String path) {
    final w = pickWords(v(path), isEnglish);
    return w.isNotEmpty ? w : pickWords(catalog.prop(path)?.defaultValue, isEnglish);
  }

  /// The kiosk's built-in words.
  // ignore: non_constant_identifier_names
  String L(String ar, String english) => isEnglish ? english : ar;

  /// A number as the customer reads it: Arabic-Indic digits in an Arabic screen.
  String number(int n) => isEnglish ? '$n' : arabicDigits('$n');

  /// A text in the other language (the café prints it smaller under the first).
  String other(String path) {
    final x = v(path);
    if (x is! Map) return '';
    return '${(isEnglish ? x['ar'] : x['en']) ?? ''}'.trim();
  }

  /// A text in one language only.
  String word(String path, String lang) {
    final x = v(path);
    return x is Map ? '${x[lang] ?? ''}'.trim() : '';
  }

  String brandName() => t('branding.brandName');
  DesignMedia? get logo => design.mediaOf(v('branding.logo'));
  DesignMedia? get printLogo => design.mediaOf(v('branding.logoPrint')) ?? logo;

  List<String> languages() {
    final l = v('localization.languages');
    final out = l is List
        ? [
            for (final x in l)
              if (x == 'ar' || x == 'en') x as String,
          ]
        : <String>[];
    return out.isEmpty ? const ['ar', 'en'] : out;
  }

  // ── Fonts ──
  String get latinFace => fontFamily(v('branding.fonts.latin'), 'Rubik');
  String get arabicFace => fontFamily(v('branding.fonts.arabic'), 'Almarai');

  List<String> families(KFont f) => switch (f) {
    KFont.main => isEnglish ? [latinFace, arabicFace] : [arabicFace, latinFace],
    KFont.latin => [latinFace, arabicFace],
    KFont.display => ['Bodoni Moda', latinFace, arabicFace],
    KFont.plain => ['Almarai', 'Rubik'],
  };

  /// Whether text in [font] is Latin: the Latin and display faces always; the
  /// others when the text is in English (the shown language, or the other one
  /// for an [other] line). [latin] says it outright for a text in a fixed language.
  bool latinText(KFont font, {bool other = false, bool? latin}) =>
      latin ?? (font == KFont.latin || font == KFont.display || (other ? !isEnglish : isEnglish));

  /// Whether [text] holds Arabic letters (for a face set by content, such as the brand name).
  static bool hasArabic(String text) => RegExp(r'[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]').hasMatch(text);

  /// A text style in the design's faces. Sizes are design pixels (1em = 40;
  /// use the [KType] scale). Without a [height], the line height follows the
  /// script and the size ([KLine]): Arabic gets more room than Latin. Letter
  /// spacing is kept for Latin text only: spacing Arabic breaks its joined letters.
  /// [other]: the text is in the other language (the café's second line).
  /// [stepTitles] false keeps a phone's title at its size (see [KType.fit]).
  TextStyle f(
    double size, {
    FontWeight w = FontWeight.w400,
    Color? c,
    KFont font = KFont.main,
    double? height,
    double? spacing,
    bool italic = false,
    bool other = false,
    bool? latinScript,
    bool stepTitles = true,
  }) {
    size = KType.fit(size, compact: compact, titles: stepTitles);
    final latin = latinText(font, other: other, latin: latinScript);
    final heading = size >= KType.title.em;
    final line = height ?? (heading ? (latin ? KLine.headingLatin : KLine.headingArabic) : (latin ? KLine.bodyLatin : KLine.bodyArabic));
    return KioskFonts.style(
      families(font),
      TextStyle(
        fontSize: size,
        fontWeight: w,
        color: c ?? p.text,
        height: line,
        letterSpacing: latin ? spacing : null,
        fontStyle: italic ? FontStyle.italic : FontStyle.normal,
      ),
    );
  }
}

/// Hands the [Kx] down the kiosk's widgets.
class KxScope extends InheritedWidget {
  const KxScope({super.key, required this.kx, required super.child});

  final Kx kx;

  static Kx of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<KxScope>()!.kx;

  @override
  bool updateShouldNotify(KxScope old) => old.kx.design != kx.design || old.kx.isEnglish != kx.isEnglish;
}
