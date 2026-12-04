// What the golden tests share: a kiosk held still, and a screen compared with its image.

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';

import '../support/flow_harness.dart';

/// The kiosk showing [preset] with nothing on it that moves or tells the time,
/// on a 1080×1920 window, or on [window] (logical pixels) when given.
Future<KioskFlow> stillKiosk(WidgetTester tester, String preset, {Size? window}) async {
  final flow = await showKiosk(tester, preset, {
    'userScreens.welcome.slideSeconds': 30,
    'userScreens.menu.bandSeconds': 30,
    'kioskBehavior.idleSeconds': 600,
    'supervisorScreens.sections.log': false,
  });
  if (window != null) tester.view.physicalSize = window;
  final d = flow.design;
  flow.applyDesign(
    KioskDesign(
      name: d.name,
      description: d.description,
      basePreset: d.basePreset,
      config: d.config,
      origin: d.origin,
      serverId: d.serverId,
      media: d.media,
      loadedAt: DateTime(2026, 1, 1, 9),
    ),
  );
  await settle(tester);
  return flow;
}

/// Lets a change draw (and any short animation finish) without moving the carousels on.
Future<void> settle(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 500));
}

/// The whole kiosk compared with the image `[name].png` beside the test.
Future<void> expectScreen(String name) => expectLater(find.byType(KioskShell), matchesGoldenFile('$name.png'));
