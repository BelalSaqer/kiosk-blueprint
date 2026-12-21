// The kiosk canvas's unit: every size on the screens is written in em.

/// 1em of the kiosk canvas: 40 design pixels of 1080×1920 (as in the designer).
const double kEm = 40;

extension EmUnits on num {
  /// This many em in design pixels.
  double get em => this * kEm;
}
