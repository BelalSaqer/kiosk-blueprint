// The menu and its pop-ups on phones, tablets and landscape screens, in English
// and Arabic, for both built-in designs: each screen must draw without an
// overflow (a FlutterError fails the test; the text is in the kiosk's real
// faces, from test/goldens/fonts) and, outside the 1080×1920 kiosk
// layout, every tappable must be at least 48 real pixels on each side.
//
// The kiosk layout's own tappables are pinned by the goldens and are not
// checked; KIOSK_TOUCH_REPORT=1 prints the ones under 48 pixels.

import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/screens/kiosk_layout.dart';
import 'package:kiosk_app/widgets/kiosk_widgets.dart' show Tap;

import 'goldens/golden_fonts.dart';
import 'support/flow_harness.dart';

const windows = [Size(390, 844), Size(360, 780), Size(768, 1024), Size(1024, 768), Size(1440, 900), Size(1920, 1080), Size(1080, 1920)];

/// A tappable smaller than 48 real pixels: what it says, and its size in real pixels.
typedef SmallTap = ({String label, Size real});

/// The tappables on screen (with a handler) under 48 real pixels on a side.
List<SmallTap> smallTaps(WidgetTester tester) {
  final small = <SmallTap>[];
  for (final e in find.byType(Tap).evaluate()) {
    final tap = e.widget as Tap;
    if (tap.onTap == null && tap.onLongPress == null) continue;
    final box = e.renderObject! as RenderBox;
    final scale = KFrameScope.scaleOf(e);
    final real = box.size * scale;
    if (real.shortestSide >= 48 - 1e-6) continue;
    small.add((label: _label(e), real: real));
  }
  return small;
}

String _label(Element e) {
  if (e.widget.key != null) return '${e.widget.key}';
  String? text;
  void visit(Element c) {
    if (text != null) return;
    final w = c.widget;
    if (w is RichText) {
      text = w.text.toPlainText().trim();
    } else {
      c.visitChildElements(visit);
    }
  }

  e.visitChildElements(visit);
  var owner = 'Tap';
  e.visitAncestorElements((a) {
    final name = a.widget.runtimeType.toString();
    if (name.startsWith('_') || name.startsWith('R') || name.startsWith('C')) {
      owner = name;
      return false;
    }
    return true;
  });
  return '$owner "${text ?? ''}"';
}

void main() {
  final report = Platform.environment['KIOSK_TOUCH_REPORT'] != null;
  // The real faces: the test font draws every letter a full em wide, so text would overflow that fits on a kiosk.
  setUpAll(loadGoldenFonts);

  for (final preset in const [Preset.restaurant, Preset.cafe]) {
    for (final english in const [true, false]) {
      for (final window in windows) {
        final name = '$preset, ${english ? 'English' : 'Arabic'}, ${window.width.toInt()}×${window.height.toInt()}';
        testWidgets(name, (tester) async {
          final flow = await showKiosk(tester, preset, {
            'userScreens.welcome.slideSeconds': 30,
            'userScreens.menu.bandSeconds': 30,
            'kioskBehavior.idleSeconds': 15,
          });
          tester.view.physicalSize = window;
          final layout = kFrameFor(window).layout;
          final problems = <String>[];

          Future<void> check(String screen) async {
            await tester.pump();
            await tester.pump(const Duration(milliseconds: 500));
            expect(tester.takeException(), isNull, reason: '$name: $screen');
            for (final t in smallTaps(tester)) {
              final line = '$screen: ${t.label} ${t.real.width.toStringAsFixed(1)}×${t.real.height.toStringAsFixed(1)}';
              if (layout != KLayout.kiosk) problems.add(line);
              // ignore: avoid_print
              if (layout == KLayout.kiosk && report) print('kiosk touch $name, $line');
            }
          }

          flow.setLanguage(english);
          flow.start(OrderType.dineIn);
          await check('menu');
          if (preset == Preset.restaurant) {
            flow.addProduct(productById('classic'));
            expect(flow.addOnsOpen, isTrue);
            await check('add-ons');
            flow.skipAddOns();
            flow.addProduct(productById('fries'));
          } else {
            flow.openDrink(cafeDrinks.first);
            for (var i = 0; i < 6 && flow.screen == KScreen.customise; i++) {
              flow.pickChoice(0);
              flow.customiseNext();
            }
          }
          expect(flow.cart.isEmpty, isFalse);
          await check('menu with items');
          flow.openCart();
          expect(flow.screen, KScreen.cart);
          await check('cart');
          flow.backToMenu();
          await seconds(tester, 15);
          expect(flow.idleWarning, isTrue);
          await check('idle');
          expect(problems.toSet().toList(), isEmpty, reason: 'tappables under 48 real pixels');
        });
      }
    }
  }
}
