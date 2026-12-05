// The kiosk's small files on a device: the app support folder.

import 'dart:io';

import 'package:path_provider/path_provider.dart';

import 'design_source.dart' show LocalStore;

/// Files in the app support folder ([folder] in tests).
class FileStore implements LocalStore {
  FileStore({Directory? folder}) : _dir = folder;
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
    // Over the old file in one step (on Windows too: Dart replaces an existing file). Deleting it first
    // would leave no file at all if the app stopped in between.
    await tmp.rename(f.path);
  }
}
