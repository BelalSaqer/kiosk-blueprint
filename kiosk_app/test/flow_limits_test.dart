// The limits the kiosk puts on the design's seconds today: a missing or wrong value
// gives the default, and a value is kept between the kiosk's own bounds. These are
// not the catalog's min and max (the kiosk is looser); phase 5 decides whether the
// catalog becomes the one source, and changes these expectations on purpose.

import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/app.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/design_source.dart';
import 'package:kiosk_app/screens/kiosk_flow.dart';
import 'package:kiosk_app/screens/kiosk_shell.dart';
import 'package:kiosk_app/widgets/kiosk_widgets.dart';

import 'support/flow_harness.dart';

/// Ticks the clock until [done] (at most [max] seconds); returns how many it took, or -1.
Future<int> secondsUntil(WidgetTester tester, bool Function() done, {int max = 4000}) async {
  for (var i = 1; i <= max; i++) {
    await tester.pump(const Duration(seconds: 1));
    if (done()) return i;
  }
  return -1;
}

/// The restaurant's menu with one burger (the add-ons pop-up closed), [path] set to [value].
Future<KioskFlow> ordering(String path, Object? value) async {
  final flow = await startFlow(edits: {path: value});
  flow.start(OrderType.takeAway);
  flow.addProduct(productById('classic'));
  flow.skipAddOns();
  return flow;
}

/// Values to try, and what each gives: missing or not a number → the default; a fraction → its
/// whole part; below or above the kiosk's bounds → the bound.
Map<Object?, int> cases(int fallback, int min, int max) => {
      null: fallback,
      'twelve': fallback,
      min - 1: min,
      min: min,
      min + 0.9: min, // toInt() drops the fraction
      max: max,
      max + 1: max,
    };

void main() {
  group('flow seconds: the default, and the kiosk\'s bounds', () {
    testWidgets('idleSeconds: 30, kept within 5–3600', (tester) async {
      for (final MapEntry(key: value, value: want) in cases(30, 5, 3600).entries) {
        final flow = await ordering('kioskBehavior.idleSeconds', value);
        expect(flow.idleSeconds, want, reason: '$value');
        expect(await secondsUntil(tester, () => flow.idleWarning), want, reason: '$value');
      }
    });

    testWidgets('idleWarningSeconds: 10, kept within 3–600', (tester) async {
      for (final MapEntry(key: value, value: want) in cases(10, 3, 600).entries) {
        final flow = await startFlow(edits: {'kioskBehavior.idleWarningSeconds': value, 'kioskBehavior.idleSeconds': 5});
        flow.start(OrderType.takeAway);
        expect(flow.idleWarningSeconds, want, reason: '$value');
        await seconds(tester, 5);
        expect((flow.idleWarning, flow.idleLeft), (true, want), reason: '$value');
      }
    });

    testWidgets('languageResetSeconds: 45, kept within 5–3600', (tester) async {
      for (final MapEntry(key: value, value: want) in cases(45, 5, 3600).entries) {
        final flow = await startFlow(edits: {'kioskBehavior.languageResetSeconds': value});
        flow.setLanguage(false);
        expect(await secondsUntil(tester, () => flow.en), want, reason: '$value');
      }
    });

    testWidgets('confirmationReturnSeconds: 10, kept within 3–600', (tester) async {
      for (final MapEntry(key: value, value: want) in cases(10, 3, 600).entries) {
        final flow = await ordering('kioskBehavior.confirmationReturnSeconds', value);
        setSetting(flow, 'hardware.printer.enabled', false);
        flow.checkout();
        flow.payAtCashier();
        expect(flow.confirmLeft, want, reason: '$value');
        expect(await secondsUntil(tester, () => flow.screen == KScreen.welcome), want, reason: '$value');
      }
    });

    testWidgets('confirmationLingerSeconds: 90, kept within 10–3600', (tester) async {
      for (final MapEntry(key: value, value: want) in cases(90, 10, 3600).entries) {
        final flow = await ordering('kioskBehavior.confirmationLingerSeconds', value);
        flow.checkout();
        flow.payAtCashier(); // the receipt opens by itself (printed always)
        expect(flow.receiptOpen, isTrue);
        expect(await secondsUntil(tester, () => flow.screen == KScreen.welcome), want, reason: '$value');
      }
    });

    testWidgets('addOnsSeconds: 15, kept within 3–600', (tester) async {
      for (final MapEntry(key: value, value: want) in cases(15, 3, 600).entries) {
        final flow = await startFlow(edits: {'userScreens.menu.addOnsSeconds': value});
        flow.start(OrderType.takeAway);
        flow.addProduct(productById('classic'));
        expect(flow.addOnsLeft, want, reason: '$value');
        flow.toggleAddOn('fries');
        expect(flow.addOnsLeft, want, reason: '$value (a choice)');
      }
    });

    testWidgets('fixed: 60 seconds for the card, 120 for the staff screens', (tester) async {
      expect(KioskFlow.paySeconds, 60);
      final flow = await startFlow(edits: {'kioskBehavior.idleSeconds': 5});
      flow.openStaffPin();
      expect(await secondsUntil(tester, () => flow.screen == KScreen.welcome), 120,
          reason: 'the staff time-out is not the design\'s idle seconds');
    });
  });

  group('screen seconds: the welcome posters and the menu band', () {
    /// The kiosk on a 1080×1920 window showing [preset], with [edits] made before the first frame.
    Future<KioskFlow> showKiosk(WidgetTester tester, String preset, Map<String, Object?> edits) async {
      // A kiosk from an earlier value goes first: a new KioskApp in its place would keep its state.
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 1));
      tester.view.physicalSize = const Size(1080, 1920);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final store = MemoryStore()..files[KioskSettings.fileName] = jsonEncode({'design': 'builtin:$preset'});
      await tester.pumpWidget(KioskApp(store: store, catalogJson: catalogJson, onlineFonts: false));
      for (var i = 0; i < 10 && find.byType(KioskShell).evaluate().isEmpty; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      final flow = tester.widget<KioskShell>(find.byType(KioskShell)).flow;
      edits.forEach((k, v) => setSetting(flow, k, v));
      flow.applyDesign(flow.design); // the screens read the edits on their next build
      addTearDown(() async {
        await tester.pumpWidget(const SizedBox());
        await tester.pump(const Duration(seconds: 1));
      });
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      return flow;
    }

    /// The second at which [second] first shows (the poster or band item after [first]).
    Future<int> firstChange(WidgetTester tester, Finder first, Finder second, {int max = 700}) async {
      expect(first, findsWidgets);
      expect(second, findsNothing);
      for (var i = 1; i <= max; i++) {
        await tester.pump(const Duration(seconds: 1));
        if (second.evaluate().isNotEmpty) return i;
      }
      return -1;
    }

    testWidgets('restaurant posters: slideSeconds 6, kept within 3–600', (tester) async {
      for (final MapEntry(key: value, value: want) in {null: 6, 'six': 6, 2: 3, 7: 7, 601: 600}.entries) {
        final flow = await showKiosk(tester, Preset.restaurant, {'userScreens.welcome.mediaMode': 'posters', 'userScreens.welcome.slideSeconds': value});
        final start = flow.clock.value;
        final at = await firstChange(tester, find.text('Classic burger'), find.text('Double burger'));
        expect(at, want - start % want, reason: '$value (the posters follow the clock, which stood at $start)');
      }
    });

    testWidgets('café posters: slideSeconds 6, kept within 3–600', (tester) async {
      for (final MapEntry(key: value, value: want) in {null: 6, 2: 3, 601: 600}.entries) {
        final flow = await showKiosk(tester, Preset.cafe, {'userScreens.welcome.mediaMode': 'posters', 'userScreens.welcome.slideSeconds': value});
        final start = flow.clock.value;
        final first = cafeDrinks[0].name.pick(flow.en), second = cafeDrinks[1].name.pick(flow.en);
        final at = await firstChange(tester, find.text(first), find.text(second));
        expect(at, want - start % want, reason: '$value (the clock stood at $start)');
      }
    });

    testWidgets('the menu band: bandSeconds 6, kept within 3–600', (tester) async {
      Finder price(double p) => find.byWidgetPredicate((w) => w is Money && w.amount == p);
      for (final MapEntry(key: value, value: want) in {null: 6, 2: 3, 601: 600}.entries) {
        // No "Still there?" while the band turns.
        final flow = await showKiosk(tester, Preset.restaurant, {'userScreens.menu.bandSeconds': value, 'kioskBehavior.idleSeconds': 3600});
        flow.start(OrderType.takeAway);
        await tester.pump(const Duration(milliseconds: 500)); // the menu fades in
        flow.pickCategory(3); // desserts: the band's meal is the only burger price on screen
        await tester.pump();
        final start = flow.clock.value;
        final at = await firstChange(tester, price(productById('classic').price), price(productById('double').price));
        expect(at, want - start % want, reason: '$value (the band follows the clock, which stood at $start)');
      }
    });
  });
}
