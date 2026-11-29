import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import 'catalog.dart';
import 'kiosk_design.dart';

// ── Local files ──────────────────────────────────────────────────────────

/// Small named text files kept by the kiosk (settings, the cached design).
abstract class LocalStore {
  Future<String?> read(String name);
  Future<void> write(String name, String content);
}

/// Files in the app support folder.
class FileStore implements LocalStore {
  Directory? _dir;

  Future<Directory> _folder() async {
    final d = _dir ??= await getApplicationSupportDirectory();
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  @override
  Future<String?> read(String name) async {
    try {
      final f = File('${(await _folder()).path}${Platform.pathSeparator}$name');
      return await f.exists() ? await f.readAsString() : null;
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> write(String name, String content) async {
    final f = File('${(await _folder()).path}${Platform.pathSeparator}$name');
    final tmp = File('${f.path}.tmp');
    await tmp.writeAsString(content, flush: true);
    if (await f.exists()) await f.delete();
    await tmp.rename(f.path);
  }
}

/// Files in memory only (tests).
class MemoryStore implements LocalStore {
  final Map<String, String> files = {};
  @override
  Future<String?> read(String name) async => files[name];
  @override
  Future<void> write(String name, String content) async => files[name] = content;
}

// ── Settings ─────────────────────────────────────────────────────────────

/// The kiosk's own settings: which design to show, the designer server's
/// address, the staff PIN and the last order number.
class KioskSettings {
  KioskSettings(this._store);

  static const fileName = 'kiosk-settings.json';
  static const defaultPin = '1234';

  final LocalStore _store;

  /// "builtin:neutral|demo|cafe", or "cache" (the last design loaded from the server).
  String? design;
  String serverUrl = '';
  String pin = defaultPin;
  int lastOrder = 0;

  Future<void> load() async {
    try {
      final raw = await _store.read(fileName);
      if (raw == null) return;
      final j = jsonDecode(raw);
      if (j is! Map) return;
      design = j['design'] is String ? j['design'] as String : null;
      serverUrl = j['serverUrl'] is String ? j['serverUrl'] as String : '';
      final p = j['pin'];
      pin = p is String && RegExp(r'^\d{4,8}$').hasMatch(p) ? p : defaultPin;
      lastOrder = j['lastOrder'] is num ? (j['lastOrder'] as num).toInt() : 0;
    } catch (_) {
      // A broken settings file: start from the defaults.
    }
  }

  Future<void> save() => _store.write(
        fileName,
        jsonEncode({'design': design, 'serverUrl': serverUrl, 'pin': pin, 'lastOrder': lastOrder}),
      );

  /// The next order number (A-001 … A-999, then again), kept across runs.
  String nextOrderNumber() {
    lastOrder = lastOrder >= 999 ? 1 : lastOrder + 1;
    unawaited(save().catchError((Object _) {}));
    return 'A-${lastOrder.toString().padLeft(3, '0')}';
  }
}

// ── The designer server ──────────────────────────────────────────────────

/// A design on the designer server's list.
class DesignRow {
  DesignRow({
    required this.id,
    required this.name,
    this.description,
    this.basePreset = Preset.neutral,
    this.updatedAtUtc,
    this.colors = const [],
  });

  final String id;
  final String name;
  final String? description;
  final String basePreset;
  final DateTime? updatedAtUtc;
  final List<String> colors;

  factory DesignRow.fromJson(Map j) => DesignRow(
        id: '${j['id']}',
        name: '${j['name'] ?? j['id']}',
        description: j['description'] is String ? j['description'] as String : null,
        basePreset: Preset.of(j['basePreset']),
        updatedAtUtc: j['updatedAtUtc'] is String ? DateTime.tryParse(j['updatedAtUtc'] as String) : null,
        colors: [for (final c in (j['colors'] as List? ?? const [])) '$c'],
      );
}

/// The server could not be reached or answered something else.
class DesignServerException implements Exception {
  DesignServerException(this.message);
  final String message;
  @override
  String toString() => message;
}

/// The designer server: its list of designs and their files.
class DesignServer {
  DesignServer(String baseUrl, {http.Client? client})
      : base = normalizeServerUrl(baseUrl),
        _client = client ?? http.Client();

  final String base;
  final http.Client _client;

  /// "host:5080" → "http://host:5080"; no trailing slash.
  static String normalizeServerUrl(String url) {
    var u = url.trim();
    if (u.isEmpty) return u;
    if (!RegExp(r'^[a-zA-Z][a-zA-Z0-9+.-]*://').hasMatch(u)) u = 'http://$u';
    while (u.endsWith('/')) {
      u = u.substring(0, u.length - 1);
    }
    return u;
  }

  Uri _uri(String path) {
    final u = Uri.tryParse('$base$path');
    if (base.isEmpty || u == null || !(u.scheme == 'http' || u.scheme == 'https') || u.host.isEmpty) {
      throw DesignServerException('The server address is not valid.');
    }
    return u;
  }

  Future<Object?> _getJson(String path, Duration timeout) async {
    final http.Response r;
    try {
      r = await _client.get(_uri(path), headers: {'Accept': 'application/json'}).timeout(timeout);
    } on DesignServerException {
      rethrow;
    } on TimeoutException {
      throw DesignServerException('The server did not answer in time.');
    } catch (_) {
      throw DesignServerException('The server could not be reached.');
    }
    if (r.statusCode != 200) throw DesignServerException('The server answered ${r.statusCode}.');
    try {
      return jsonDecode(utf8.decode(r.bodyBytes));
    } catch (_) {
      throw DesignServerException('The server did not send JSON.');
    }
  }

  Future<List<DesignRow>> list() async {
    final j = await _getJson('/api/designs', const Duration(seconds: 15));
    if (j is! List) throw DesignServerException('The server did not send a list of designs.');
    return [for (final x in j) if (x is Map && x['id'] != null) DesignRow.fromJson(x)];
  }

  /// The design file's JSON (the caller checks and caches it).
  Future<Object?> file(String id) => _getJson('/api/designs/${Uri.encodeComponent(id)}/file', const Duration(minutes: 3));

  void close() => _client.close();
}

// ── Where the shown design comes from ────────────────────────────────────

/// Picks the design at start-up and keeps the last one loaded from the server.
class DesignLibrary {
  DesignLibrary({required this.catalog, required this.store, required this.settings});

  static const cacheFile = 'design-cache.kiosk-design.json';

  final Catalog catalog;
  final LocalStore store;
  final KioskSettings settings;

  /// The design chosen before; nothing chosen (or the cache gone): Restaurant.
  Future<KioskDesign> startup() async {
    final d = settings.design ?? '';
    if (d.startsWith('builtin:')) return KioskDesign.builtIn(catalog, Preset.of(d.substring(8)));
    if (d == 'cache') {
      final cached = await _readCache();
      if (cached != null) return cached;
    }
    return KioskDesign.builtIn(catalog, Preset.restaurant);
  }

  Future<KioskDesign?> _readCache() async {
    try {
      final raw = await store.read(cacheFile);
      if (raw == null) return null;
      final j = jsonDecode(raw);
      final id = j is Map && j['_serverId'] is String ? j['_serverId'] as String : null;
      return KioskDesign.fromFile(catalog, j, origin: DesignOrigin.cache, serverId: id);
    } catch (_) {
      return null;
    }
  }

  Future<KioskDesign> useBuiltIn(String preset) async {
    settings.design = 'builtin:${Preset.of(preset)}';
    await settings.save();
    return KioskDesign.builtIn(catalog, Preset.of(preset));
  }

  /// Downloads a design from the server, checks it, caches it and keeps it as the choice.
  Future<KioskDesign> download(DesignServer server, DesignRow row) async {
    final j = await server.file(row.id);
    final design = KioskDesign.fromFile(catalog, j, origin: DesignOrigin.server, serverId: row.id);
    if (j is Map) {
      final copy = Map<String, Object?>.from(j)..['_serverId'] = row.id;
      await store.write(cacheFile, jsonEncode(copy));
    }
    settings.design = 'cache';
    settings.serverUrl = server.base;
    await settings.save();
    return design;
  }
}
