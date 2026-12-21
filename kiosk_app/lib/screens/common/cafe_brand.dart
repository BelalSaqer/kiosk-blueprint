// The café's brand, shared by its kiosk screens (screens/cafe) and the phone's welcome.

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/kiosk_type.dart';
import '../../widgets/kiosk_widgets.dart';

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
      c: const Color(0xFFFFFFFF),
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
