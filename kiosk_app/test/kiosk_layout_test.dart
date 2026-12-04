import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/screens/kiosk_layout.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';

import 'support/flow_harness.dart';

void main() {
  group('kFrameFor', () {
    test('the 1080×1920 kiosk keeps its own canvas', () {
      expect(kFrameFor(const Size(1080, 1920)), const KFrame(KLayout.kiosk, Size(1080, 1920)));
    });

    test('a phone in portrait: compact, 600 wide, the phone\'s shape', () {
      final f = kFrameFor(const Size(390, 844));
      expect((f.layout, f.compact, f.wide), (KLayout.compact, true, false));
      expect(f.canvas.width, 600);
      expect(f.canvas.height, closeTo(600 * 844 / 390, 1e-9));
    });

    test('a small tablet in portrait: medium, 860 wide', () {
      final f = kFrameFor(const Size(768, 1024));
      expect(f.layout, KLayout.medium);
      expect(f.canvas.width, 860);
      expect(f.canvas.height, closeTo(860 * 1024 / 768, 1e-9));
    });

    test('portrait from 900 wide is the kiosk layout, 1080 wide', () {
      final f = kFrameFor(const Size(900, 1600));
      expect((f.layout, f.canvas), (KLayout.kiosk, const Size(1080, 1920)));
    });

    test('landscape from 600 tall: wide, 1080 tall, the screen\'s shape', () {
      expect(kFrameFor(const Size(1024, 768)), const KFrame(KLayout.wide, Size(1440, 1080)));
      expect(kFrameFor(const Size(1440, 900)), const KFrame(KLayout.wide, Size(1728, 1080)));
      expect(kFrameFor(const Size(1920, 1080)), const KFrame(KLayout.wide, Size(1920, 1080)));
    });

    test('wide canvases stay between 1440 and 2560 wide', () {
      expect(kFrameFor(const Size(800, 640)).canvas, const Size(1440, 1080)); // 5:4, clamped up
      expect(kFrameFor(const Size(3840, 1080)).canvas, const Size(2560, 1080)); // 32:9, clamped down
    });

    test('a phone on its side: compact, letterboxed on the phone canvas', () {
      expect(kFrameFor(const Size(844, 390)), const KFrame(KLayout.compact, Size(600, 1067)));
      expect(kFrameFor(const Size(667, 375)).wide, isFalse);
    });

    test('a square window counts as portrait', () {
      expect(kFrameFor(const Size(1000, 1000)), const KFrame(KLayout.kiosk, Size(1080, 1080)));
    });
  });

  testWidgets('the shell hands its frame to the screens', (tester) async {
    await showKiosk(tester, Preset.restaurant);
    final inside = tester.element(find.byType(Directionality).last);
    expect(KFrameScope.of(inside), const KFrame(KLayout.kiosk, Size(1080, 1920)));
    expect(tester.getSize(find.byType(KioskShell)), const Size(1080, 1920));
  });
}
