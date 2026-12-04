// The kiosk's real faces for the golden tests, from the TTFs in fonts/.
//
// The app fetches its fonts from Google Fonts at run time; tests are offline,
// so these static instances (SIL Open Font License, see fonts/OFL-*.txt) stand in.
// Emoji and symbols (kSymbolFaces) have no face here and draw as boxes.

import 'dart:io';

import 'package:flutter/services.dart';

/// Each family, as the kiosk names it, and its files in test/goldens/fonts.
const _families = {
  'Rubik': ['Rubik-400', 'Rubik-500', 'Rubik-600', 'Rubik-700', 'Rubik-800', 'Rubik-900'],
  'Outfit': ['Outfit-400', 'Outfit-500', 'Outfit-600', 'Outfit-700', 'Outfit-800', 'Outfit-900'],
  'Almarai': ['Almarai-400', 'Almarai-700', 'Almarai-800'],
  'Bodoni Moda': [
    'BodoniModa-400',
    'BodoniModa-500',
    'BodoniModa-600',
    'BodoniModa-700',
    'BodoniModa-800',
    'BodoniModa-900',
    'BodoniModa-400Italic',
  ],
};

/// Registers the kiosk's faces with the engine: call once, in setUpAll.
Future<void> loadGoldenFonts() async {
  for (final MapEntry(key: family, value: files) in _families.entries) {
    final loader = FontLoader(family);
    for (final f in files) {
      final bytes = File('test/goldens/fonts/$f.ttf').readAsBytesSync();
      loader.addFont(Future.value(ByteData.sublistView(bytes)));
    }
    await loader.load();
  }
}
