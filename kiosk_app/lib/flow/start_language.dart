import 'dart:ui' show Locale;

/// Whether a new customer starts in English, else Arabic.
///
/// The kiosk's only language, when [languages] has one. Otherwise the design's
/// [setting] (`localization.defaultLanguage`): "en", "ar", or "device", which
/// follows the [device]'s language (the system's, or the browser's on the web):
/// Arabic for Arabic, English for anything else.
bool startsInEnglish({required List<String> languages, required Object? setting, required Locale device}) {
  if (languages.length == 1) return languages.first == 'en';
  if (setting == 'device') return device.languageCode != 'ar';
  return setting == 'en';
}
