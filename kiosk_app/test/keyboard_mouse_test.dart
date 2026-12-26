// A visitor at a computer: Tab goes from button to button, Enter and Space press them, what lies
// under an open sheet is out of reach, keys keep the kiosk awake, and the mouse shows a hand.

import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';

import 'support/flow_harness.dart';

/// The key of the button the keyboard is on (the button's own, or that of the card it is in).
String? focusedKey() {
  String? found;
  primaryFocus?.context?.visitAncestorElements((e) {
    if (e.widget.key case ValueKey<String>(:final value)) found = value;
    return found == null;
  });
  return found;
}

Future<void> press(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  // The page before fades out, then goes.
  for (var i = 0; i < 3; i++) {
    await tester.pump(const Duration(milliseconds: 200));
  }
}

/// Tab until the button [key], at most [most] times; false when it is never reached.
Future<bool> tabTo(WidgetTester tester, String key, {int most = 40}) async {
  for (var i = 0; i < most; i++) {
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump(const Duration(milliseconds: 20)); // the add-ons close by themselves after 15 seconds
    if (focusedKey() == key) return true;
  }
  return false;
}

void main() {
  for (final (name, size) in const [('the kiosk', Size(1080, 1920)), ('a computer', Size(1440, 900)), ('a phone', Size(390, 844))]) {
    testWidgets('$name: Enter starts an order and Space adds a meal; the menu under the sheet is out of reach', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant);
      tester.view.physicalSize = size;
      await tester.pump(const Duration(milliseconds: 400));

      expect(await tabTo(tester, 'type-dineIn'), isTrue);
      await press(tester, LogicalKeyboardKey.enter);
      expect(flow.screen, KScreen.menu);

      expect(await tabTo(tester, 'tile-classic'), isTrue);
      await press(tester, LogicalKeyboardKey.space);
      expect(flow.addOnsOpen, isTrue);
      expect(flow.cart.count, 1);

      expect(await tabTo(tester, 'tile-classic'), isFalse, reason: 'under the add-ons');
      expect(await tabTo(tester, 'addons-skip'), isTrue);
      await press(tester, LogicalKeyboardKey.enter);
      expect(flow.addOnsOpen, isFalse);
      expect(flow.cart.count, 1);
    });
  }

  testWidgets('a key held down presses once; separate presses each count, also on the PIN pad', (tester) async {
    Future<void> hold(LogicalKeyboardKey key) async {
      await tester.sendKeyDownEvent(key);
      for (var i = 0; i < 20; i++) {
        await tester.sendKeyRepeatEvent(key);
        await tester.pump(const Duration(milliseconds: 30));
      }
      await tester.sendKeyUpEvent(key);
      await tester.pump(const Duration(milliseconds: 100));
    }

    final flow = await showKiosk(tester, Preset.restaurant);
    flow.openStaffPin();
    await tester.pump(const Duration(milliseconds: 400));
    expect(await tabTo(tester, 'pin-1'), isTrue);
    await hold(LogicalKeyboardKey.enter);
    expect(flow.pinEntry, '1');
    await hold(LogicalKeyboardKey.space);
    expect(flow.pinEntry, '11');
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    expect(flow.pinEntry, '1111');
  });

  testWidgets('a text field still gets a key held down', (tester) async {
    final flow = await showKiosk(tester, Preset.restaurant);
    flow.openStaff(KScreen.loadDesign);
    await tester.pump(const Duration(milliseconds: 400));
    await tester.showKeyboard(find.byKey(const ValueKey('server-url')));
    await tester.pump();
    for (final key in [LogicalKeyboardKey.space, LogicalKeyboardKey.keyA]) {
      await tester.sendKeyDownEvent(key);
      expect(await tester.sendKeyRepeatEvent(key), isFalse, reason: 'left to the field, which types it');
      await tester.sendKeyUpEvent(key);
    }
    tester.testTextInput.enterText('a  b');
    await tester.pump();
    expect(find.text('a  b'), findsOneWidget);
  });

  testWidgets('keys keep the kiosk awake', (tester) async {
    final flow = await showKiosk(tester, Preset.restaurant, {'kioskBehavior.idleSeconds': 10});
    flow.start(OrderType.dineIn);
    await tester.pump(const Duration(milliseconds: 400));
    await press(tester, LogicalKeyboardKey.tab);
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(seconds: 6));
      await press(tester, LogicalKeyboardKey.tab);
    }
    expect(flow.idleWarning, isFalse);
    expect(flow.screen, KScreen.menu);
  });

  testWidgets('the mouse shows a hand on a button, and not beside it', (tester) async {
    await showKiosk(tester, Preset.restaurant);
    await tester.pump(const Duration(milliseconds: 400));
    final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse, pointer: 1);
    await mouse.addPointer(location: Offset.zero);
    MouseCursor? cursor() => RendererBinding.instance.mouseTracker.debugDeviceActiveCursor(1);
    await tester.pump();
    expect(cursor(), isNot(SystemMouseCursors.click));
    await mouse.moveTo(tester.getCenter(find.byKey(const ValueKey('type-dineIn'))));
    await tester.pump();
    expect(cursor(), SystemMouseCursors.click);
  });
}
