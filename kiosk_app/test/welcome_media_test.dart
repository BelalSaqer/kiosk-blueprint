import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/screens/common/welcome_media.dart';

void main() {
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
