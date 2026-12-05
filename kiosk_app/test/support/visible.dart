// Touching the kiosk the way a person does: only what is on the screen and
// not covered, reached by dragging, never by jumping a list to it
// (no ensureVisible, no scrollUntilVisible, no taps off the screen).

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

/// The window, in logical pixels.
Rect screenRect(WidgetTester tester) => Offset.zero & tester.view.physicalSize / tester.view.devicePixelRatio;

/// Whether [finder]'s one widget lies wholly on the screen (and inside every
/// scrolling viewport it is in), and a touch at its centre reaches it, not
/// something drawn over it.
bool isTouchable(WidgetTester tester, Finder finder) {
  if (finder.evaluate().length != 1) return false;
  final rect = tester.getRect(finder);
  if (!_inside(screenRect(tester), rect)) return false;
  for (final s in find.ancestor(of: finder, matching: find.byType(Scrollable)).evaluate()) {
    final box = s.renderObject;
    if (box is RenderBox && box.hasSize && !_inside(box.localToGlobal(Offset.zero) & box.size, rect)) return false;
  }
  return _reaches(tester, finder, rect.center);
}

/// Expects [finder]'s widget wholly on the screen and reached by a touch at its centre, without scrolling.
void expectTouchable(WidgetTester tester, Finder finder, {String? reason}) {
  expect(finder, findsOneWidget, reason: reason);
  final rect = tester.getRect(finder);
  expect(
    _inside(screenRect(tester), rect),
    isTrue,
    reason: '${reason ?? finder} at $rect is not wholly on the screen ${screenRect(tester)}',
  );
  expect(_reaches(tester, finder, rect.center), isTrue, reason: '${reason ?? finder}: a touch at its centre lands on something else');
}

/// Taps [finder]'s widget at its centre, after checking it is wholly on the
/// screen and that the touch reaches it; then lets the tap draw.
Future<void> tapVisible(WidgetTester tester, Finder finder, {String? reason, Duration settle = const Duration(milliseconds: 400)}) async {
  expectTouchable(tester, finder, reason: reason);
  await tester.tapAt(tester.getRect(finder).center);
  await tester.pump();
  await tester.pump(settle);
  expect(tester.takeException(), isNull, reason: 'after tapping ${reason ?? finder}');
}

/// Drags [scrollable] by [step] (finger moves) until [finder]'s widget is
/// wholly on the screen and touchable; fails after [maxDrags].
Future<void> dragUntilVisible(WidgetTester tester, Finder scrollable, Finder finder, Offset step, {int maxDrags = 40}) async {
  for (var i = 0; i <= maxDrags; i++) {
    if (isTouchable(tester, finder)) return;
    if (i == maxDrags) break;
    await tester.drag(scrollable.first, step);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
  }
  fail('$finder not on the screen after $maxDrags drags of $step on $scrollable');
}

bool _inside(Rect outer, Rect inner) =>
    inner.left >= outer.left - .5 && inner.top >= outer.top - .5 && inner.right <= outer.right + .5 && inner.bottom <= outer.bottom + .5;

bool _reaches(WidgetTester tester, Finder finder, Offset at) {
  final target = tester.renderObject(finder);
  return tester.hitTestOnBinding(at).path.any((e) => e.target == target);
}
