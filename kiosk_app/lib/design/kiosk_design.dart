import 'dart:convert';
import 'dart:typed_data';

import 'catalog.dart';
import 'json_path.dart';
import 'palette.dart';

/// What a design file says it is.
const designFileFormat = 'kiosk-design';

/// A picture or video carried inside a design file.
class DesignMedia {
  DesignMedia({required this.id, required this.fileName, required this.contentType, required this.bytes});

  final String id;
  final String fileName;
  final String contentType;
  final Uint8List bytes;

  bool get isVideo =>
      contentType.startsWith('video/') || RegExp(r'\.(mp4|m4v|mov|webm)$', caseSensitive: false).hasMatch(fileName);
  bool get isImage => !isVideo;

  /// The file extension to use when the video is written out for the player.
  String get extension {
    final m = RegExp(r'\.([A-Za-z0-9]{1,5})$').firstMatch(fileName);
    if (m != null) return m.group(1)!.toLowerCase();
    return isVideo ? 'mp4' : 'png';
  }
}

/// Where the shown design came from.
enum DesignOrigin { builtIn, server, cache }

/// A design file could not be read.
class DesignFileException implements Exception {
  DesignFileException(this.message);
  final String message;
  @override
  String toString() => message;
}

/// The mediaId of an asset value ({"mediaId": "…"}), or null.
String? mediaIdOf(Object? v) {
  if (v is Map && v['mediaId'] is String) return (v['mediaId'] as String).toLowerCase();
  return null;
}

final _mediaIdPattern = RegExp(r'^[0-9a-fA-F-]{8,64}$');

/// The bytes of a `data:<type>;base64,<data>` address, or null.
Uint8List? decodeDataUrl(String data) {
  if (!data.startsWith('data:')) return null;
  final comma = data.indexOf(',');
  if (comma < 0) return null;
  final head = data.substring(5, comma);
  final body = data.substring(comma + 1);
  try {
    if (head.endsWith(';base64')) return base64.decode(body.replaceAll(RegExp(r'\s'), ''));
    return Uint8List.fromList(utf8.encode(Uri.decodeComponent(body)));
  } catch (_) {
    return null;
  }
}

/// The design the kiosk shows: its configuration brought up to the catalog,
/// its media, and where it came from.
class KioskDesign {
  KioskDesign({
    required this.name,
    required this.basePreset,
    required this.config,
    required this.origin,
    this.description,
    this.serverId,
    Map<String, DesignMedia>? media,
    DateTime? loadedAt,
  })  : media = media ?? const {},
        loadedAt = loadedAt ?? DateTime.now(),
        palette = KioskPalette.of(config);

  final String name;
  final String? description;
  final String basePreset;
  final Map<String, Object?> config;
  final Map<String, DesignMedia> media;
  final DesignOrigin origin;
  final String? serverId;
  final DateTime loadedAt;
  final KioskPalette palette;

  /// The built-in starting designs, worked out from the catalog's preset values.
  static KioskDesign builtIn(Catalog catalog, String preset) => KioskDesign(
        name: builtInName(preset).en,
        basePreset: preset,
        config: normalize(catalog, const {}, preset),
        origin: DesignOrigin.builtIn,
      );

  static Words builtInName(String preset) => switch (preset) {
        Preset.restaurant => const Words('مطعم', 'Restaurant'),
        Preset.cafe => const Words('كافيه', 'Café'),
        _ => const Words('محايد', 'Neutral'),
      };

  /// A design from a ".kiosk-design.json" file's JSON.
  static KioskDesign fromFile(Catalog catalog, Object? json, {required DesignOrigin origin, String? serverId}) {
    if (json is! Map || json['format'] != designFileFormat || json['config'] is! Map) {
      throw DesignFileException('This file is not a kiosk design.');
    }
    final preset = Preset.of(json['basePreset']);
    final media = <String, DesignMedia>{};
    final rawMedia = json['media'];
    if (rawMedia is Map) {
      for (final e in rawMedia.entries) {
        final id = '${e.key}';
        final m = e.value;
        if (!_mediaIdPattern.hasMatch(id) || m is! Map || m['data'] is! String) continue;
        final bytes = decodeDataUrl(m['data'] as String);
        if (bytes == null || bytes.isEmpty) continue;
        final declared = '${m['data']}'.substring(5).split(RegExp('[;,]')).first;
        media[id.toLowerCase()] = DesignMedia(
          id: id.toLowerCase(),
          fileName: '${m['fileName'] ?? 'file'}',
          contentType: '${m['contentType'] ?? declared}',
          bytes: bytes,
        );
      }
    }
    final name = '${json['name'] ?? ''}'.trim();
    return KioskDesign(
      name: name.isEmpty ? 'Design' : (name.length > 120 ? name.substring(0, 120) : name),
      description: json['description'] is String ? json['description'] as String : null,
      basePreset: preset,
      config: normalize(catalog, asObject(json['config']), preset),
      media: media,
      origin: origin,
      serverId: serverId,
    );
  }

  /// The media an asset value names, if the file carried it.
  DesignMedia? mediaOf(Object? assetValue) {
    final id = mediaIdOf(assetValue);
    return id == null ? null : media[id];
  }

  /// The media an asset list names, in order (missing ones left out).
  List<DesignMedia> mediaList(Object? v) {
    if (v is! List) return const [];
    return [for (final x in v) ?mediaOf(x)];
  }

  bool get isCafe => getPath(config, 'branding.layout') == 'cafe';
}
