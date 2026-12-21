import 'json_path.dart';

/// The design presets a configuration starts from.
class Preset {
  static const neutral = 'neutral';
  static const restaurant = 'demo';
  static const cafe = 'cafe';
  static const all = [neutral, restaurant, cafe];

  /// An unknown preset is read as neutral, as the designer does.
  static String of(Object? v) => v == restaurant || v == cafe ? v as String : neutral;
}

/// Arabic and English words from the catalog ({"ar", "en"}).
class Words {
  const Words(this.ar, this.en);
  final String ar;
  final String en;

  factory Words.of(Object? v) {
    if (v is Map) return Words('${v['ar'] ?? ''}', '${v['en'] ?? ''}');
    return const Words('', '');
  }

  String pick(bool english) => english ? (en.isNotEmpty ? en : ar) : (ar.isNotEmpty ? ar : en);
}

/// One setting a design may set: its path, type, and preset values.
class CatalogProperty {
  CatalogProperty({
    required this.path,
    required this.type,
    required this.section,
    required this.group,
    required this.label,
    this.defaultValue,
    this.demo,
    this.cafe,
    this.screens = const [],
    this.min,
    this.max,
    this.options = const [],
  });

  final String path;
  final String type;
  final String section;
  final String group;
  final Words label;
  final Object? defaultValue;
  final Object? demo;
  final Object? cafe;
  final List<String> screens;

  /// The lowest and highest value a number setting takes (null: no bound).
  final num? min;
  final num? max;

  /// The values a choice setting offers (empty for other settings).
  final List<Object?> options;

  factory CatalogProperty.fromJson(Map<String, Object?> j) => CatalogProperty(
    path: '${j['path']}',
    type: '${j['type']}',
    section: '${j['section'] ?? ''}',
    group: '${j['group'] ?? ''}',
    label: Words.of(j['label']),
    defaultValue: j['default'],
    demo: j['demo'],
    cafe: j['cafe'],
    screens: [for (final s in (j['screens'] as List? ?? const [])) '$s'],
    min: j['min'] is num ? j['min'] as num : null,
    max: j['max'] is num ? j['max'] as num : null,
    options: [
      for (final o in (j['options'] as List? ?? const []))
        if (o is Map) o['value'],
    ],
  );
}

/// The catalog (assets/catalog.json): everything a design may set.
class Catalog {
  Catalog({required this.schemaVersion, required this.properties, required this.ledConditions, required this.adapters})
    : _byPath = {for (final p in properties) p.path: p};

  final int schemaVersion;
  final List<CatalogProperty> properties;
  final List<String> ledConditions;

  /// Adapter id → its name in both languages.
  final Map<String, Words> adapters;
  final Map<String, CatalogProperty> _byPath;

  CatalogProperty? prop(String path) => _byPath[path];

  factory Catalog.fromJson(Map<String, Object?> j) => Catalog(
    schemaVersion: (j['schemaVersion'] as num?)?.toInt() ?? 1,
    properties: [
      for (final p in (j['properties'] as List? ?? const []))
        if (p is Map) CatalogProperty.fromJson(asObject(p)),
    ],
    ledConditions: [for (final c in (j['ledConditions'] as List? ?? const [])) '$c'],
    adapters: {
      for (final a in (j['adapters'] as List? ?? const []))
        if (a is Map) '${a['id']}': Words.of(a['label']),
    },
  );
}

/// A number of seconds from a design, as the catalog allows it: the catalog's default when the
/// design's value is missing or not a number, a fraction cut to its whole part, then kept between
/// the catalog's min and max. The catalog is the one place these limits live (the designer checks
/// the same ones).
int catalogSeconds(Catalog catalog, Map<String, Object?> config, String path) {
  final p = catalog.prop(path);
  if (p == null) throw StateError('$path is not in the catalog');
  final v = getPath(config, path);
  final d = p.defaultValue;
  var n = v is num ? v.toInt() : (d is num ? d.toInt() : 0);
  if (p.min != null && n < p.min!) n = p.min!.ceil();
  if (p.max != null && n > p.max!) n = p.max!.floor();
  return n;
}

/// A setting's value in a preset: Restaurant's ("demo"), Café's ("cafe"), else the neutral default.
Object? presetValue(CatalogProperty p, String preset) {
  switch (preset) {
    case Preset.restaurant:
      return p.demo ?? p.defaultValue;
    case Preset.cafe:
      return p.cafe ?? p.defaultValue;
    default:
      return p.defaultValue;
  }
}

/// A design brought up to the catalog: missing settings get the preset's
/// value, unknown ones are dropped, and a font the catalog no longer offers takes the preset's.
Map<String, Object?> normalize(Catalog catalog, Map<String, Object?> draft, String preset) {
  final o = <String, Object?>{'schemaVersion': catalog.schemaVersion};
  for (final p in catalog.properties) {
    final own = getPath(draft, p.path);
    // A saved font the catalog no longer offers takes the preset's, as in the designer (core/design.ts).
    final badFont = p.group == 'fonts' && own != null && !p.options.contains(own);
    final v = own == null || badFont ? presetValue(p, preset) : own;
    if (v != null) setPath(o, p.path, deepCopy(v));
  }
  return o;
}

/// {ar, en}: the shown language, else the other one. A plain string is itself.
String pickWords(Object? v, bool isEnglish) {
  if (v is String) return v;
  if (v is! Map) return '';
  final a = '${v['ar'] ?? ''}'.trim();
  final e = '${v['en'] ?? ''}'.trim();
  return isEnglish ? (e.isNotEmpty ? e : a) : (a.isNotEmpty ? a : e);
}

/// The font family for one of the kiosk's faces (the catalog names Cairo "cairo").
String fontFamily(Object? name, String fallback) {
  final n = name is String && name.isNotEmpty ? name : fallback;
  const names = {'cairo': 'Cairo'};
  return names[n] ?? n;
}
