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
  LocalStore createStore() => FileStore();

  /// Videos are played from files: each is written once to the temp folder.
  @override
  Future<HostVideo> video(DesignMedia m) async {
    final file = await (_files[m.id] ??= _write(m));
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
