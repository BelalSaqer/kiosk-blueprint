// The kiosk's type and spacing scale. Sizes are in em of the 1080×1920
// canvas (1em = 40 design pixels; see `EmUnits` in widgets/kiosk_widgets.dart),
// so `KType.body.em` is a size in design pixels. The designer's preview uses
// the same values as CSS custom properties (`--kt-*` on `.kx-canvas`).

/// Text sizes, smallest to largest.
abstract final class KType {
  /// 13 px: tiny chips and counters (kcal, step counters).
  static const micro = .32;

  /// 16 px: captions and small print.
  static const caption = .4;

  /// 20 px: secondary text, labels.
  static const small = .5;

  /// 24 px: body text.
  static const body = .6;

  /// 30 px: large body, buttons.
  static const bodyLarge = .75;

  /// 36 px: subtitles.
  static const subtitle = .9;

  /// 46 px: titles.
  static const title = 1.15;

  /// 56 px: screen headings and large figures.
  static const heading = 1.4;

  /// 80 px: display text (the welcome item, totals, the order number).
  static const display = 2.0;

  /// 128 px: hero figures (the café's amount and order number).
  static const hero = 3.2;

  /// [px] (design pixels) as drawn: unchanged, except on a phone ([compact]),
  /// where nothing is smaller than 0.46 em (about 12 real px on a 390 px phone)
  /// and screen titles are one step down (heading → title, display → heading)
  /// unless [titles] is false (the phone's own screens, drawn at their sizes).
  static double fit(double px, {required bool compact, bool titles = true}) {
    if (!compact) return px;
    const em = 40.0; // kEm, kept here so this file stays free of widgets
    if (px < .46 * em) return .46 * em;
    if (!titles) return px;
    if (px == heading * em) return title * em;
    if (px == display * em) return heading * em;
    return px;
  }
}

/// Line heights. Arabic gets more room than Latin; numbers and one-line labels sit tight.
abstract final class KLine {
  static const none = 1.0;
  static const headingLatin = 1.15;
  static const headingArabic = 1.35;
  static const bodyLatin = 1.3;
  static const bodyArabic = 1.5;
}

/// Gaps between texts and blocks (em; 4, 8, 12, 16, 24 and 32 design px).
abstract final class KGap {
  static const xs = .1;
  static const s = .2;
  static const m = .3;
  static const l = .4;
  static const xl = .6;
  static const xxl = .8;
}
