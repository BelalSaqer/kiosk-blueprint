import 'dart:ui' show Locale;

/// Whether a new customer starts in English, else Arabic.
///
/// The kiosk's only language, when [languages] has one. Otherwise the language
/// [asked] for in the web page's address ("ar" or "en"), else the design's
/// [setting] (`localization.defaultLanguage`): "en", "ar", or "device", which
/// follows the [device]'s language (the system's, or the browser's on the web):
/// Arabic for Arabic, English for anything else.
bool startsInEnglish({required List<String> languages, required String? asked, required Object? setting, required Locale device}) {
  if (languages.length == 1) return languages.first == 'en';
  if (asked != null) return asked == 'en';
  if (setting == 'device') return device.languageCode != 'ar';
  return setting == 'en';
}
