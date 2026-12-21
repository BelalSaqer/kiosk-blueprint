// The kiosk on a device: Windows, Android (and the tests, on the Dart VM).

import 'dart:io';

import 'package:path_provider/path_provider.dart';
import 'package:video_player/video_player.dart';

import '../design/design_source.dart' show LocalStore;
import '../design/file_store.dart';
import '../design/kiosk_design.dart' show DesignMedia;
import 'host.dart';

KioskHost platformHost() => IoHost();

class IoHost implements KioskHost {
  @override
  bool get isAndroid => Platform.isAndroid;

  @override
  bool get canCloseApp => Platform.isWindows || Platform.isLinux || Platform.isMacOS;

  @override
  void closeApp() => exit(0);

  @override
  bool get serverDesigns => true;

  @override
  String? get askedLanguage => null;

  @override
  LocalStore createStore() => FileStore();

  /// Videos are played from files: each is written once to the temp folder.
  @override
  Future<HostVideo> video(DesignMedia m) async {
    final file = await onceEach(_files, m.id, () => _write(m));
    return HostVideo(VideoPlayerController.file(file, videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true)));
  }

  static final Map<String, Future<File>> _files = {};

  static Future<File> _write(DesignMedia m) async {
    final dir = Directory('${(await getTemporaryDirectory()).path}${Platform.pathSeparator}kiosk-media');
    if (!await dir.exists()) await dir.create(recursive: true);
    final f = File('${dir.path}${Platform.pathSeparator}${m.id}.${m.extension}');
    if (!await f.exists() || await f.length() != m.bytes.length) await f.writeAsBytes(m.bytes, flush: true);
    return f;
  }
}

/// [make]'s future for [key], made once and kept in [cache]: a failed one is dropped, so the next call
/// tries again (a full disk once must not keep a video from playing until the app restarts).
Future<T> onceEach<T>(Map<String, Future<T>> cache, String key, Future<T> Function() make) {
  final kept = cache[key];
  if (kept != null) return kept;
  late final Future<T> made;
  made = make().catchError((Object e, StackTrace s) {
    if (identical(cache[key], made)) cache.remove(key);
    return Future<T>.error(e, s);
  });
  return cache[key] = made;
}
