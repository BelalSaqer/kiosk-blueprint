// The device's small files, and the video files' cache: what a stopped app or a failed write leaves.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/file_store.dart';
import 'package:kiosk_app/platform/host_io.dart';

void main() {
  late Directory dir;
  setUp(() => dir = Directory.systemTemp.createTempSync('kiosk-store-'));
  tearDown(() => dir.deleteSync(recursive: true));

  test('a write replaces the old file and leaves no temporary file', () async {
    final store = FileStore(folder: dir);
    await store.write('settings.json', 'one');
    await store.write('settings.json', 'two');
    expect(await store.read('settings.json'), 'two');
    expect(dir.listSync().map((e) => e.uri.pathSegments.last), ['settings.json']);
  });

  test('a write that fails keeps the old file', () async {
    final store = FileStore(folder: dir);
    await store.write('settings.json', 'one');
    // A folder where the temporary file goes: writing it fails before the old file is touched.
    Directory('${dir.path}${Platform.pathSeparator}settings.json.tmp').createSync();
    await expectLater(store.write('settings.json', 'two'), throwsA(isA<FileSystemException>()));
    expect(await store.read('settings.json'), 'one');
  });

  test('a missing file reads as null', () async {
    expect(await FileStore(folder: dir).read('nothing.json'), isNull);
  });

  group('onceEach', () {
    test('makes each key once', () async {
      final cache = <String, Future<int>>{};
      var made = 0;
      Future<int> make() async => ++made;
      expect(await onceEach(cache, 'a', make), 1);
      expect(await onceEach(cache, 'a', make), 1);
      expect(await onceEach(cache, 'b', make), 2);
    });

    test('a failure is not kept: the next call tries again', () async {
      final cache = <String, Future<int>>{};
      var calls = 0;
      Future<int> make() async {
        calls++;
        if (calls == 1) throw const FileSystemException('disk full');
        return 7;
      }

      await expectLater(onceEach(cache, 'a', make), throwsA(isA<FileSystemException>()));
      expect(cache, isEmpty);
      expect(await onceEach(cache, 'a', make), 7);
      expect(calls, 2);
    });
  });
}
