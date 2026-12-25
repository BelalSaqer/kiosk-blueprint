// Every kiosk screen on phones, tablets and landscape screens, in English and
// Arabic, for both built-in designs: each screen must draw without an
// overflow (a FlutterError fails the test; the text is in the kiosk's real
// faces, from test/goldens/fonts) and every tappable must be at least 48 real
// pixels on each side, on the 1080×1920 kiosk layout too. KIOSK_TOUCH_REPORT=1
// prints the ones under 48 pixels.
//
// Then the welcome alone in nearly square and short windows (a foldable, a split screen):
// nothing lies on the two order types.
//
// Three tests per window: the menu (with the café's drink steps), the way from
// the welcome through payment to the confirmation (the order-type cards' words
// not cut off), and the staff screens.

import 'dart:io';

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/payment/payment_device.dart';
import 'package:kiosk_app/screens/kiosk_layout.dart';
import 'package:kiosk_app/widgets/kiosk_widgets.dart' show Tap;

import 'goldens/golden_fonts.dart';
import 'support/flow_harness.dart';

const windows = [
  Size(390, 844),
  Size(360, 780),
  Size(768, 1024),
  Size(1024, 1366),
  Size(1024, 768),
  Size(1440, 900),
  Size(1920, 1080),
  Size(1080, 1920),
];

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

/// A reader that declines every card.
class _Declining implements PaymentDevice {
  @override
  String get provider => 'terminal-a';
  @override
  Future<PaymentResult> pay(int amount) async => PaymentResult.declined;
  @override
  void cancel() {}
}

/// One screen checked: drawn without an exception, and its small tappables
/// listed (and printed with KIOSK_TOUCH_REPORT).
typedef Check = Future<void> Function(String screen);

void main() {
  final report = Platform.environment['KIOSK_TOUCH_REPORT'] != null;
  // The real faces: the test font draws every letter a full em wide, so text would overflow that fits on a kiosk.
  setUpAll(loadGoldenFonts);

  const shapes = [
    Size(1000, 1000),
    Size(1024, 1200),
    Size(620, 640),
    Size(673, 841),
    Size(717, 512),
    Size(590, 640),
    Size(400, 520),
    Size(280, 653),
  ];
  for (final preset in const [Preset.restaurant, Preset.cafe]) {
    for (final english in const [true, false]) {
      testWidgets('$preset, ${english ? 'English' : 'Arabic'}: the order types are free in every window shape', (tester) async {
        for (final window in shapes) {
          final flow = await showKiosk(tester, preset, {'userScreens.welcome.slideSeconds': 30});
          tester.view.physicalSize = window;
          flow.setLanguage(english);
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 500));
          expect(tester.takeException(), isNull, reason: '$window');
          for (final type in const ['type-dineIn', 'type-takeAway']) {
            final card = find.byKey(ValueKey(type));
            await tester.ensureVisible(card);
            await tester.pump();
            final box = tester.getRect(card);
            expect(
              box.overlaps(tester.getRect(find.byKey(const ValueKey('lang-en')))),
              isFalse,
              reason: '$window: $type under the languages',
            );
            expect(
              (Offset.zero & window).contains(box.bottomCenter - const Offset(0, 2)),
              isTrue,
              reason: '$window: $type off the window, $box',
            );
            expect(
              card.hitTestable(at: Alignment.bottomCenter.add(const Alignment(0, -.1)) as Alignment),
              findsOneWidget,
              reason: '$window: $type covered',
            );
          }
        }
      });
    }
  }

  for (final preset in const [Preset.restaurant, Preset.cafe]) {
    for (final english in const [true, false]) {
      for (final window in windows) {
        final name = '$preset, ${english ? 'English' : 'Arabic'}, ${window.width.toInt()}×${window.height.toInt()}';
        final layout = kFrameFor(window).layout;

        /// The kiosk on [window] in the case's language, and the check for its screens.
        Future<(KioskFlow, Check, List<String>)> open(WidgetTester tester, {int idle = 600, bool card = false}) async {
          final flow = await showKiosk(tester, preset, {
            'userScreens.welcome.slideSeconds': 30,
            'userScreens.menu.bandSeconds': 30,
            'kioskBehavior.idleSeconds': idle,
            'hardware.payment.enabled': card,
          });
          tester.view.physicalSize = window;
          flow.setLanguage(english);
          final problems = <String>[];
          Future<void> check(String screen) async {
            await tester.pump();
            await tester.pump(const Duration(milliseconds: 500));
            expect(tester.takeException(), isNull, reason: '$name: $screen');
            for (final t in smallTaps(tester)) {
              final line = '$screen: ${t.label} ${t.real.width.toStringAsFixed(1)}×${t.real.height.toStringAsFixed(1)}';
              problems.add(line);
              // ignore: avoid_print
              if (report) print('touch $name, $line');
            }
          }

          return (flow, check, problems);
        }

        /// Something in the cart: a burger and fries, or the café's first drink through its steps.
        void fill(KioskFlow flow) {
          if (preset == Preset.restaurant) {
            flow.addProduct(productById('classic'));
            flow.skipAddOns();
            flow.addProduct(productById('fries'));
          } else {
            flow.openDrink(cafeDrinks.first);
            for (var i = 0; i < 6 && flow.screen == KScreen.customise; i++) {
              flow.pickChoice(0);
              flow.customiseNext();
            }
          }
        }

        testWidgets('$name: menu', (tester) async {
          final (flow, check, problems) = await open(tester, idle: 15);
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
              final step = flow.customise!.current;
              await check('drink step $step');
              flow.pickChoice(0);
              await check('drink step $step, picked');
              flow.customiseNext();
            }
          }
          expect(flow.cart.isEmpty, isFalse);
          await check('menu with items');
          if (layout == KLayout.compact) {
            // The phone's list scrolled (the header shrunk), and "Cancel order" asking first.
            await tester.drag(find.byKey(const ValueKey('phone-menu-list')), const Offset(0, -900));
            await check('menu scrolled');
            flow.askCancel();
            expect(flow.cancelAsked, isTrue);
            await check('cancel-order sheet');
            flow.keepOrdering();
          }
          flow.openCart();
          expect(flow.screen, KScreen.cart);
          await check('cart');
          if (layout == KLayout.compact && preset == Preset.cafe) {
            // A drink changed from the cart: its steps again.
            flow.editLine(0);
            expect(flow.screen, KScreen.customise);
            await check('drink edited from the cart');
            flow.customiseClose();
            flow.openCart();
          }
          flow.backToMenu();
          await seconds(tester, 15);
          // A phone is table ordering: nothing runs out on its own (see KioskFlow.tableOrdering).
          expect(flow.idleWarning, layout != KLayout.compact);
          await check(flow.idleWarning ? 'idle' : 'menu after 15 s');
          expect(problems.toSet().toList(), isEmpty, reason: 'tappables under 48 real pixels');
        });

        testWidgets('$name: welcome to confirmation', (tester) async {
          // Paid at the cashier (no reader): the payment page, the receipt, the confirmation.
          var (flow, check, problems) = await open(tester);
          await check('welcome');
          // The order-type cards say all their words (none cut to "Take a…").
          for (final type in const ['type-dineIn', 'type-takeAway']) {
            for (final e in find.descendant(of: find.byKey(ValueKey(type)), matching: find.byType(RichText)).evaluate()) {
              final paragraph = e.renderObject! as RenderParagraph;
              final words = paragraph.text.toPlainText();
              expect(paragraph.didExceedMaxLines, isFalse, reason: '$name: $type "$words" is cut off');
              final needs = paragraph.getMaxIntrinsicHeight(paragraph.size.width);
              expect(paragraph.size.height, greaterThanOrEqualTo(needs - .5), reason: '$name: $type "$words" has no room for its lines');
            }
          }
          flow.start(OrderType.dineIn);
          fill(flow);
          flow.openCart();
          flow.checkout();
          expect(flow.screen, KScreen.payment);
          await check('payment, at the cashier');
          flow.payAtCashier();
          // On a phone the receipt opens only when asked.
          expect(flow.receiptOpen, layout != KLayout.compact);
          if (!flow.receiptOpen) flow.showReceipt();
          await check('receipt preview');
          flow.closeReceipt();
          await check('confirmation, at the cashier');
          final cashier = problems;

          // By card: the page, the card pop-up, processing, approved, back to the welcome.
          (flow, check, problems) = await open(tester, card: true);
          flow.start(OrderType.takeAway);
          fill(flow);
          flow.openCart();
          flow.checkout();
          await check('payment, by card');
          flow.payNow();
          await check('card pop-up');
          flow.presentCard();
          await check('processing');
          await tester.pump(const Duration(seconds: 2));
          expect(flow.screen, KScreen.confirmation);
          flow.closeReceipt();
          await check('confirmation, by card');
          flow.finish();
          expect(flow.screen, KScreen.welcome);
          await check('welcome again');
          final card = problems;

          // Declined: "payment not completed".
          final choose = choosePaymentDevice;
          addTearDown(() => choosePaymentDevice = choose);
          choosePaymentDevice = (provider, {required android}) => _Declining();
          (flow, check, problems) = await open(tester, card: true);
          flow.start(OrderType.dineIn);
          fill(flow);
          flow.openCart();
          flow.checkout();
          flow.payNow();
          flow.presentCard();
          await tester.pump(const Duration(milliseconds: 400));
          await check('payment not completed');
          expect({...cashier, ...card, ...problems}.toList(), isEmpty, reason: 'tappables under 48 real pixels');
        });

        testWidgets('$name: staff', (tester) async {
          final (flow, check, problems) = await open(tester);
          flow.openStaffPin();
          expect(flow.screen, KScreen.staffPin);
          await check('PIN');
          for (final k in ['9', '9', '9', '9', '✓']) {
            flow.pinKey(k);
          }
          expect(flow.pinWrong, isTrue);
          await check('PIN, wrong');
          for (final s in [KScreen.staffMenu, KScreen.status, KScreen.changePin, KScreen.loadDesign, KScreen.builtIns]) {
            flow.openStaff(s);
            expect(flow.screen, s);
            await check('staff ${s.name}');
          }
          // From the logo: the status with "Staff sign-in".
          flow.closeStaff();
          flow.openStatusByGesture();
          await check('status from the logo');
          expect(problems.toSet().toList(), isEmpty, reason: 'tappables under 48 real pixels');
        });
      }
    }
  }
}
