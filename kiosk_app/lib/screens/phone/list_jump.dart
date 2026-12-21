// A category tap scrolls the phone's menu list to its section. Flutter's
// animateTo would do it, but a list that scrolls by itself takes no taps until
// it stops, and the category row is pinned inside that list: a second tap
// while the first one scrolls was lost. ListJump moves the list with jumpTo,
// frame by frame, on the same curve and time, so the row keeps taking taps and
// the latest tap wins. The café's chip row uses one too: it scrolls to the
// active chip, and a chip tap during that scroll was lost the same way.

import 'package:flutter/widgets.dart';

/// Scrolls [scroll] to a place (350 ms, ease out, unless told otherwise), leaving the list's taps on.
/// A new [to] stops the running one and starts from where the list is; [stop]
/// ends it where it is (a finger dragging the list).
class ListJump {
  ListJump(TickerProvider vsync, this.scroll, {Duration duration = const Duration(milliseconds: 350), this.curve = Curves.easeOutCubic})
    : _run = AnimationController(vsync: vsync, duration: duration);

  final ScrollController scroll;
  final Curve curve;
  final AnimationController _run;

  /// Scrolls to [target]; completes when the list is there or another jump or
  /// [stop] cut this one short.
  Future<void> to(double target) async {
    _run.stop();
    if (!scroll.hasClients) return;
    final from = scroll.offset;
    void step() {
      if (scroll.hasClients) scroll.jumpTo(from + (target - from) * curve.transform(_run.value));
    }

    _run.addListener(step);
    try {
      await _run.forward(from: 0).orCancel;
    } on TickerCanceled {
      // Another jump took over, or a finger stopped it.
    } finally {
      _run.removeListener(step);
    }
  }

  void stop() => _run.stop();

  void dispose() => _run.dispose();
}
