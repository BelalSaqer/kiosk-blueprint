import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/design_source.dart';
import 'package:kiosk_app/design/json_path.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/design/palette.dart';

const _png1x1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const _logoId = '0f8fad5b-d9cb-469f-a165-70867728950e';

Map<String, Object?> _designFile({String name = 'Blue burger', String preset = 'demo'}) => {
  'format': 'kiosk-design',
  'version': 1,
  'name': name,
  'description': null,
  'basePreset': preset,
  'config': {
    'schemaVersion': 1,
    'branding': {
      'colors': {'primary': '#1E88E5'},
      'logo': {'mediaId': _logoId},
    },
    'notInTheCatalog': true,
  },
  'media': {
    _logoId: {'fileName': 'logo.png', 'contentType': 'image/png', 'data': 'data:image/png;base64,$_png1x1'},
    'not-an-id!': {'fileName': 'x.png', 'contentType': 'image/png', 'data': 'data:image/png;base64,$_png1x1'},
  },
};

/// A device store that cannot write the kiosk's settings file (a full or read-only disk).
class _NoSettingsStore extends MemoryStore {
  @override
  Future<void> write(String name, String content) async {
    if (name == KioskSettings.fileName) throw const FileSystemException('disk full');
    return super.write(name, content);
  }
}

void main() {
  final catalog = Catalog.fromJson(jsonDecode(File('assets/catalog.json').readAsStringSync()) as Map<String, Object?>);

  group('normalize', () {
    test('fills missing settings from the preset and keeps the design\'s own', () {
      final n = normalize(catalog, {
        'branding': {
          'colors': {'primary': '#123456'},
        },
      }, Preset.restaurant);
      expect(n['schemaVersion'], catalog.schemaVersion);
      expect(getPath(n, 'branding.colors.primary'), '#123456');
      expect(getPath(n, 'branding.colors.secondary'), '#17323A');
      expect(getPath(n, 'userScreens.welcome.title'), {'ar': 'وين حاب تاكل اليوم؟', 'en': 'Where are you eating today?'});
      expect(getPath(n, 'localization.defaultLanguage'), 'device');
      // The restaurant has no value of its own here: the neutral default.
      expect(getPath(n, 'kioskBehavior.idleSeconds'), 30);
    });

    test('a font the catalog no longer offers takes the preset\'s, as in the designer; an offered one stays', () {
      final n = normalize(catalog, {
        'branding': {
          'fonts': {'latin': 'Comic Sans', 'arabic': 'cairo'},
        },
      }, Preset.cafe);
      expect(getPath(n, 'branding.fonts.latin'), 'Outfit');
      expect(getPath(n, 'branding.fonts.arabic'), 'cairo');
    });

    test('a design that has chosen its language keeps it', () {
      for (final lang in ['ar', 'en']) {
        final n = normalize(catalog, {
          'localization': {'defaultLanguage': lang},
        }, Preset.restaurant);
        expect(getPath(n, 'localization.defaultLanguage'), lang);
      }
    });

    test('drops what the catalog does not know', () {
      final n = normalize(catalog, {
        'unknown': {'x': 1},
        'branding': {'nope': 2},
      }, Preset.neutral);
      expect(n.containsKey('unknown'), isFalse);
      expect(getPath(n, 'branding.nope'), isNull);
    });

    test('each preset gives its own values; empty advanced colours stay empty', () {
      final cafe = normalize(catalog, const {}, Preset.cafe);
      expect(getPath(cafe, 'branding.layout'), 'cafe');
      expect(getPath(cafe, 'branding.fonts.latin'), 'Outfit');
      expect(getPath(cafe, 'localization.defaultLanguage'), 'device');
      final neutral = normalize(catalog, const {}, Preset.neutral);
      expect(getPath(neutral, 'branding.colors.primary'), '#111111');
      expect(getPath(neutral, 'branding.advancedColors.primaryDeep'), isNull);
      expect(getPath(neutral, 'branding.layout'), 'restaurant');
      expect(getPath(neutral, 'localization.defaultLanguage'), 'ar');
    });

    test('a null setting is filled; the result does not share the catalog\'s objects', () {
      final n = normalize(catalog, {
        'localization': {'languages': null},
      }, Preset.neutral);
      expect(getPath(n, 'localization.languages'), ['ar', 'en']);
      (getPath(n, 'localization.languages') as List).add('fr');
      expect(catalog.prop('localization.languages')!.defaultValue, ['ar', 'en']);
    });

    test('presetValue falls back to the default', () {
      final p = catalog.prop('userScreens.cart.title')!;
      expect(presetValue(p, Preset.cafe), {'ar': 'طلبك', 'en': 'Your order'});
      expect(presetValue(p, Preset.restaurant), {'ar': 'طلبي', 'en': 'My Order'});
      expect(presetValue(p, 'anything'), {'ar': 'طلبي', 'en': 'My Order'});
    });
  });

  group('palette', () {
    test('works out the advanced colours as the designer does', () {
      final p = paletteOf(const {});
      expect(p['primary'], '#0F6B6B');
      expect(p['primaryDeep'], '#0B5151');
      expect(p['primaryShade'], '#0D5B5B');
      expect(p['accentSoft'], '#F2D5A7');
      expect(p['secondaryDeep'], '#11262C');
      expect(p['surface2'], '#EEE9DF');
      expect(p['surface3'], '#E8E1D3');
      expect(p['menuGround'], '#FAF9F6');
      expect(p['textFaint'], '#616D73');
      expect(p['edge'], '#D9D3C6');
      expect(p['decoration'], '#F4DAB1');
      expect(p['glow'], '#FBFAF7');
      expect(p['shadow'], '#091417');
      expect(p['secondaryLift'], '#214753');
      expect(p['secondaryLift2'], '#26525F');
    });

    test('uses the given colours; a broken one is worked out instead', () {
      final p = paletteOf({
        'branding': {
          'colors': {'primary': '#1E88E5', 'secondary': '#00897B', 'surface': '#FAFAFA', 'accent': '#FDD835'},
          'advancedColors': {'glow': '#123456', 'edge': 'bad'},
        },
      });
      expect(p['primaryDeep'], '#1468B0');
      expect(p['primaryShade'], '#1774C5');
      expect(p['accentSoft'], '#FEEDA4');
      expect(p['secondaryDeep'], '#00675C');
      expect(p['surface2'], '#F0F0F0');
      expect(p['glow'], '#123456');
      expect(p['edge'], '#D9D3C6');
      expect(p['shadow'], '#003731');
      expect(p['secondaryLift'], '#00A796');
    });

    test('shade and mix', () {
      expect(shade('#808080', .5), '#C0C0C0');
      expect(shade('#808080', -.5), '#404040');
      expect(shade('#3366CC', .2), '#5C85D6');
      expect(shade('not a colour', .2), 'not a colour');
      expect(mix('#000000', '#FFFFFF', .5), '#808080');
      expect(mix('#FF0000', '#0000FF', .25), '#BF0040');
      expect(parseHex('#abc'), isNull);
      expect(hexColor('#FF8000').toARGB32(), 0xFFFF8000);
    });
  });

  group('words and fonts', () {
    test('pickWords: the shown language, else the other one', () {
      expect(pickWords({'ar': 'مرحبا', 'en': 'Hello'}, true), 'Hello');
      expect(pickWords({'ar': 'مرحبا', 'en': 'Hello'}, false), 'مرحبا');
      expect(pickWords({'ar': '', 'en': 'Hello'}, false), 'Hello');
      expect(pickWords({'ar': ' مرحبا ', 'en': '   '}, true), 'مرحبا');
      expect(pickWords('plain', true), 'plain');
      expect(pickWords(null, true), '');
      expect(pickWords(42, false), '');
    });

    test('fontFamily', () {
      expect(fontFamily('cairo', 'Almarai'), 'Cairo');
      expect(fontFamily('Outfit', 'Rubik'), 'Outfit');
      expect(fontFamily(null, 'Rubik'), 'Rubik');
      expect(fontFamily('', 'Almarai'), 'Almarai');
    });
  });

  group('design files', () {
    test('reads the config (normalized) and the media it carries', () {
      final d = KioskDesign.fromFile(catalog, _designFile(), origin: DesignOrigin.server);
      expect(d.name, 'Blue burger');
      expect(d.basePreset, Preset.restaurant);
      expect(getPath(d.config, 'branding.colors.primary'), '#1E88E5');
      expect(getPath(d.config, 'branding.colors.secondary'), '#17323A');
      expect(d.config.containsKey('notInTheCatalog'), isFalse);
      expect(d.media.keys, [_logoId]);
      final logo = d.mediaOf(getPath(d.config, 'branding.logo'));
      expect(logo, isNotNull);
      expect(logo!.isImage, isTrue);
      expect(logo.bytes.take(4), [0x89, 0x50, 0x4E, 0x47]);
      expect(d.palette.primary, hexColor('#1E88E5'));
    });

    test('built-in designs come from the catalog', () {
      final cafe = KioskDesign.builtIn(catalog, Preset.cafe);
      expect(cafe.isCafe, isTrue);
      expect(cafe.origin, DesignOrigin.builtIn);
      expect(KioskDesign.builtIn(catalog, Preset.restaurant).isCafe, isFalse);
    });

    test('anything else is refused', () {
      expect(() => KioskDesign.fromFile(catalog, {'format': 'other'}, origin: DesignOrigin.server), throwsA(isA<DesignFileException>()));
      expect(() => KioskDesign.fromFile(catalog, 'text', origin: DesignOrigin.server), throwsA(isA<DesignFileException>()));
    });
  });

  group('designs from the server', () {
    test('the address is tidied', () {
      expect(DesignServer.normalizeServerUrl(' 192.168.1.5:5080/ '), 'http://192.168.1.5:5080');
      expect(DesignServer.normalizeServerUrl('https://designer.test/'), 'https://designer.test');
    });

    test('lists, downloads, caches and starts from the cache next time', () async {
      final client = MockClient((req) async {
        if (req.url.path == '/api/designs') {
          return http.Response(
            jsonEncode([
              {
                'id': 'abc',
                'name': 'Blue burger',
                'description': 'Test',
                'basePreset': 'demo',
                'updatedAtUtc': '2026-10-30T10:00:00Z',
                'colors': ['#1E88E5'],
              },
            ]),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        if (req.url.path == '/api/designs/abc/file') return http.Response(jsonEncode(_designFile()), 200);
        return http.Response('no', 404);
      });
      final store = MemoryStore();
      final settings = KioskSettings(store);
      final library = DesignLibrary(catalog: catalog, store: store, settings: settings);
      expect((await library.startup()).basePreset, Preset.restaurant);

      final server = DesignServer('designer.test:5080', client: client);
      final rows = await server.list();
      expect(rows.single.name, 'Blue burger');
      expect(rows.single.updatedAtUtc, DateTime.utc(2026, 10, 30, 10));
      final d = await library.download(server, rows.single);
      expect(d.origin, DesignOrigin.server);
      expect(store.files.containsKey(DesignLibrary.cacheFile), isTrue);

      final settings2 = KioskSettings(store);
      await settings2.load();
      expect(settings2.design, 'cache');
      expect(settings2.serverUrl, 'http://designer.test:5080');
      final again = await DesignLibrary(catalog: catalog, store: store, settings: settings2).startup();
      expect(again.origin, DesignOrigin.cache);
      expect(again.name, 'Blue burger');
      expect(again.serverId, 'abc');
      expect(again.media.length, 1);
    });

    test('a settings file that cannot be written still shows the chosen design, and says so', () async {
      final client = MockClient((req) async => http.Response(jsonEncode(_designFile()), 200));
      final store = _NoSettingsStore();
      final settings = KioskSettings(store);
      final notes = <String>[];
      final library = DesignLibrary(catalog: catalog, store: store, settings: settings)..note = notes.add;

      final cafe = await library.useBuiltIn(Preset.cafe);
      expect(cafe.basePreset, Preset.cafe);
      final row = DesignRow.fromJson({'id': 'abc', 'name': 'Blue burger', 'basePreset': 'demo'});
      final fromServer = await library.download(DesignServer('designer.test', client: client), row);
      expect(fromServer.name, 'Blue burger');
      expect(store.files.containsKey(DesignLibrary.cacheFile), isTrue);
      expect(notes, hasLength(2));
      expect(notes.first, startsWith('Settings not saved'));
    });

    test('a server error is said plainly', () async {
      final server = DesignServer('http://designer.test', client: MockClient((_) async => http.Response('', 500)));
      await expectLater(server.list(), throwsA(isA<DesignServerException>()));
      await expectLater(DesignServer('').list(), throwsA(isA<DesignServerException>()));
    });
  });

  test('order numbers go on across runs', () async {
    final store = MemoryStore();
    final s = KioskSettings(store);
    await s.load();
    expect(s.nextOrderNumber(), 'A-001');
    expect(s.nextOrderNumber(), 'A-002');
    await Future<void>.delayed(Duration.zero);
    final s2 = KioskSettings(store);
    await s2.load();
    expect(s2.nextOrderNumber(), 'A-003');
    expect(s2.pin, KioskSettings.defaultPin);
  });
}
