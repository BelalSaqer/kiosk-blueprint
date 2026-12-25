import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/kiosk_type.dart';
import 'package:kiosk_app/screens/kiosk_layout.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';
import 'package:kiosk_app/screens/staff/staff_parts.dart';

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

    test("a phone on its side: compact, 600 tall, the phone's shape (the upright density)", () {
      for (final s in const [Size(844, 390), Size(740, 360), Size(932, 430), Size(667, 375)]) {
        final f = kFrameFor(s);
        expect((f.layout, f.wide, f.phoneLandscape), (KLayout.compact, false, true), reason: '$s');
        expect(f.canvas.height, 600, reason: '$s');
        expect(f.canvas.width, closeTo(s.width * 600 / s.height, 1e-9), reason: '$s');
      }
      // Upright, the same phone is 600 across: the same design pixels per real pixel.
      final up = kFrameFor(const Size(390, 844)), side = kFrameFor(const Size(844, 390));
      expect(390 / up.canvas.width, closeTo(390 / side.canvas.height, 1e-9));
      expect(up.phoneLandscape, isFalse);
    });

    test('a square window counts as portrait', () {
      expect(kFrameFor(const Size(1000, 1000)), const KFrame(KLayout.medium, Size(860, 860)));
    });

    test('a large tablet in portrait is not as tall as a kiosk: medium', () {
      for (final s in const [Size(1024, 1366), Size(900, 1500), Size(1200, 1920)]) {
        final f = kFrameFor(s);
        expect((f.layout, f.canvas.width), (KLayout.medium, 860), reason: '$s');
        expect(f.canvas.height, closeTo(860 * s.height / s.width, 1e-9), reason: '$s');
      }
      expect(kFrameFor(const Size(2160, 3840)).layout, KLayout.kiosk);
    });
  });

  group('menuColumns', () {
    const wide = KFrame(KLayout.wide, Size(1920, 1080));

    test('wide: one column per 6 em of grid, 3 to 5', () {
      expect(menuColumns(wide, 18.4), 3);
      expect(menuColumns(wide, 25.6), 4);
      expect(menuColumns(wide, 30.4), 5);
      expect(menuColumns(wide, 10), 3);
      expect(menuColumns(wide, 60), 5);
    });

    test('wide windows 1024, 1440 and 1920 across get 3, 4 and 5', () {
      int cols(Size window) {
        final f = kFrameFor(window);
        return menuColumns(f, menuGridEm(f));
      }

      expect(cols(const Size(1024, 768)), 3);
      expect(cols(const Size(1440, 900)), 4);
      expect(cols(const Size(1920, 1080)), 5);
    });

    test('2 on a phone or a portrait tablet, 3 on the kiosk, whatever the width', () {
      expect(menuColumns(kFrameFor(const Size(390, 844)), 40), 2);
      expect(menuColumns(kFrameFor(const Size(768, 1024)), 40), 2);
      expect(menuColumns(kKioskFrame, 40), 3);
    });
  });

  group('opsColumns', () {
    test('one column on a phone, two on the kiosk', () {
      expect(opsColumns(kFrameFor(const Size(390, 844)), 14), 1);
      expect(opsColumns(kFrameFor(const Size(390, 844)), 40), 1);
      expect(opsColumns(kKioskFrame, 24.6), 2);
    });

    test('a portrait tablet: two from 24 em across, else one', () {
      final f = kFrameFor(const Size(768, 1024));
      expect(opsColumns(f, 21.5), 1);
      expect(opsColumns(f, 24), 2);
    });

    test('landscape: two, three from 40 em across', () {
      final f = kFrameFor(const Size(1440, 900));
      expect(opsColumns(f, 30), 2);
      expect(opsColumns(f, 39.9), 2);
      expect(opsColumns(f, 40), 3);
    });
  });

  test('tapSize: at least 48 real pixels, never under 1.2 em', () {
    expect(tapSize(1), 48); // the kiosk: 1.2 em is 48
    expect(tapSize(.65), closeTo(73.85, .01)); // a 390-wide phone on its 600 canvas
    expect(tapSize(.5), 96);
    expect(tapSize(2), 48); // a big screen: 1.2 em is already more than 48 real pixels
  });

  group('KType.fit', () {
    const em = 40.0;

    test('leaves every size alone outside compact', () {
      for (final s in [.3, KType.micro, KType.heading, KType.display]) {
        expect(KType.fit(s * em, compact: false), s * em);
      }
    });

    test('compact: small text comes up to .46 em, titles one step down', () {
      expect(KType.fit(KType.micro * em, compact: true), .46 * em);
      expect(KType.fit(.42 * em, compact: true), .46 * em);
      expect(KType.fit(KType.body * em, compact: true), KType.body * em);
      expect(KType.fit(KType.heading * em, compact: true), KType.title * em);
      expect(KType.fit(KType.display * em, compact: true), KType.heading * em);
    });
  });

  testWidgets('the shell hands its frame to the screens', (tester) async {
    await showKiosk(tester, Preset.restaurant);
    final inside = tester.element(find.byType(Directionality).last);
    expect(KFrameScope.of(inside), const KFrame(KLayout.kiosk, Size(1080, 1920)));
    expect(tester.getSize(find.byType(KioskShell)), const Size(1080, 1920));
  });

  testWidgets('the screens fill a window bigger than their canvas', (tester) async {
    await showKiosk(tester, Preset.restaurant);
    for (final window in const [Size(1024, 1366), Size(3840, 2160)]) {
      tester.view.physicalSize = window;
      await tester.pump();
      final drawn = tester.getRect(find.byType(KFrameScope));
      expect(drawn.width, closeTo(window.width, 1), reason: '$window');
      expect(drawn.height, closeTo(window.height, 1), reason: '$window');
    }
  });
}
