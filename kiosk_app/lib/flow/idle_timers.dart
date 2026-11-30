/// The "no touch" watch: seconds since the last touch, and the "Still there?"
/// countdown that clears the order when it runs out. The flow decides when to
/// watch; this only counts.
class IdleTimers {
  /// Seconds since the last touch (or since the screen changed).
  int idleFor = 0;

  /// "Still there?" is showing.
  bool warning = false;

  /// Seconds left on "Still there?".
  int left = 0;

  /// One more second without a touch.
  void count() => idleFor++;

  /// A touch, or a new screen: the watch starts again.
  void touch() => idleFor = 0;

  /// Shows "Still there?" for [seconds].
  void warn(int seconds) {
    warning = true;
    left = seconds;
  }

  /// One second of "Still there?"; true when it has run out.
  bool warningTick() {
    left--;
    return left <= 0;
  }

  /// The customer answered "I'm still ordering", or the order ended: no warning, and the watch starts again.
  void clear() {
    warning = false;
    idleFor = 0;
  }
}
