import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/design_source.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/platform/host.dart';
import 'package:kiosk_app/screens/common/welcome_media.dart';
import 'package:video_player/video_player.dart';

/// A player whose steps wait until the test lets each one go ([open]); nothing reaches a real player.
class _Player extends VideoPlayerController {
  _Player() : super.networkUrl(Uri.parse('https://kiosk.test/welcome.mp4'));
  final Map<String, Completer<void>> waits = {};
  final List<String> calls = [];
  bool disposed = false;

  Future<void> _step(String name) {
    calls.add(name);
    return (waits[name] ??= Completer<void>()).future;
  }

  /// Lets [name] finish (now, or as soon as it is called).
  void open(String name) {
    final w = waits[name] ??= Completer<void>();
    if (!w.isCompleted) w.complete();
  }

  @override
  Future<void> initialize() => _step('initialize');
  @override
  Future<void> setVolume(double volume) => _step('setVolume');
  @override
  Future<void> setLooping(bool looping) => _step('setLooping');
  @override
  Future<void> play() => _step('play');
  @override
  Future<void> dispose() async {
    disposed = true;
    await super.dispose();
  }
}

/// A device whose welcome videos are [_Player]s; [released] counts the files let go with them.
class _VideoHost implements KioskHost {
  final List<_Player> players = [];
  int released = 0;
  @override
  bool get isAndroid => false;
  @override
  bool get canCloseApp => false;
  @override
  void closeApp() {}
  @override
  bool get serverDesigns => true;
  @override
  String? get askedLanguage => null;
  @override
  LocalStore createStore() => MemoryStore();
  @override
  Future<HostVideo> video(DesignMedia m) async {
    final p = _Player()
      ..open('initialize')
      ..open('setVolume');
    players.add(p);
    return HostVideo(p, () => released++);
  }
}

DesignMedia _media(String name, String type) => DesignMedia(id: name, fileName: name, contentType: type, bytes: Uint8List(4));

void main() {
  group('the welcome player', () {
    late _VideoHost devices;
    setUp(() {
      final saved = host;
      addTearDown(() => host = saved);
      host = devices = _VideoHost();
    });

    Future<void> showMedia(WidgetTester tester, List<DesignMedia> items) => tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: WelcomeMedia(items: items, slideSeconds: 5),
      ),
    );

    testWidgets('a welcome screen left while its video is getting ready lets the player go and starts nothing', (tester) async {
      await showMedia(tester, [_media('a.mp4', 'video/mp4'), _media('b.png', 'image/png')]);
      await tester.pump();
      final p = devices.players.single;
      expect(p.calls, ['initialize', 'setVolume', 'setLooping']);
      await tester.pumpWidget(const SizedBox()); // the guest started an order
      p.open('setLooping');
      await tester.pump();
      expect(p.calls, isNot(contains('play')));
      expect((p.disposed, devices.released), (true, 1));
      await tester.pump(const Duration(seconds: 10)); // and no timer is left to move a slide on
    });

    testWidgets('a welcome screen left while its video starts lets the player go', (tester) async {
      await showMedia(tester, [_media('a.mp4', 'video/mp4'), _media('b.png', 'image/png')]);
      final p = devices.players.single..open('setLooping');
      await tester.pump();
      expect(p.calls.last, 'play');
      await tester.pumpWidget(const SizedBox());
      p.open('play');
      await tester.pump();
      expect((p.disposed, devices.released), (true, 1));
      await tester.pump(const Duration(seconds: 10));
    });

    testWidgets('a video that plays is kept until the screen goes', (tester) async {
      await showMedia(tester, [_media('a.mp4', 'video/mp4')]);
      final p = devices.players.single
        ..open('setLooping')
        ..open('play');
      await tester.pump();
      expect((p.calls.last, p.disposed), ('play', false));
      await tester.pumpWidget(const SizedBox());
      await tester.pump();
      expect((p.disposed, devices.released), (true, 1));
    });
  });

  final t0 = DateTime(2026, 11, 15, 12);
  Duration s(int x) => Duration(seconds: x);

  test('a video that keeps playing is never cut, however long it is', () {
    final w = VideoWatch();
    for (var i = 0; i < 600; i++) {
      expect(
        w.moveOn(position: s(i), duration: s(900), error: false, now: t0.add(s(i))),
        isFalse,
        reason: 'second $i',
      );
    }
  });

  test('a video gives way at its end', () {
    final w = VideoWatch();
    expect(w.moveOn(position: s(29), duration: s(30), error: false, now: t0), isFalse);
    expect(w.moveOn(position: s(30), duration: s(30), error: false, now: t0.add(s(1))), isTrue);
  });

  test('a video that stops moving gives way after 5 seconds', () {
    final w = VideoWatch();
    expect(w.moveOn(position: s(10), duration: s(60), error: false, now: t0), isFalse);
    expect(w.moveOn(position: s(10), duration: s(60), error: false, now: t0.add(s(4))), isFalse);
    expect(w.moveOn(position: s(10), duration: s(60), error: false, now: t0.add(s(5))), isTrue);
  });

  test('a player error gives way at once', () {
    expect(VideoWatch().moveOn(position: Duration.zero, duration: Duration.zero, error: true, now: t0), isTrue);
  });
}
