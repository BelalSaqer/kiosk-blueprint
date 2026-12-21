// How the flow reads the design today (its v / n / b helpers, which phase 5 renames):
// the languages and the default one, the payment device and the printer settings,
// a wrong value, the staff PIN, and showing another design.

import 'package:flutter/widgets.dart' show Locale;
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/design_source.dart';
import 'package:kiosk_app/design/json_path.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';

import 'support/flow_harness.dart';

void main() {
  group('languages', () {
    testWidgets('the design\'s list, Arabic and English only; none or a wrong one gives both', (tester) async {
      for (final (value, want) in [
        (['ar', 'en'], ['ar', 'en']),
        (['en'], ['en']),
        (['fr', 'en', 7], ['en']),
        (<Object?>[], ['ar', 'en']),
        (['fr'], ['ar', 'en']),
        ('ar', ['ar', 'en']),
        (null, ['ar', 'en']),
      ]) {
        final flow = await startFlow(edits: {'localization.languages': value});
        expect(flow.languages, want, reason: '$value');
        expect(flow.canSwitchLanguage, want.length > 1, reason: '$value');
      }
    });

    testWidgets('the default: the only language, else the design\'s default (English only when it says "en")', (tester) async {
      for (final (langs, def, isEnglish) in [
        (['en'], 'ar', true),
        (['ar'], 'en', false),
        (['ar', 'en'], 'en', true),
        (['ar', 'en'], 'ar', false),
        (['ar', 'en'], 'EN', false),
        (['ar', 'en'], null, false),
      ]) {
        final flow = await startFlow(edits: {'localization.languages': langs, 'localization.defaultLanguage': def});
        expect((flow.defaultEn, flow.isEnglish), (isEnglish, isEnglish), reason: '$langs $def');
      }
    });

    testWidgets('the built-in designs start in the device\'s language: Arabic for Arabic, else English', (tester) async {
      for (final (locale, isEnglish) in [
        (const Locale('ar'), false),
        (const Locale('ar', 'SA'), false),
        (const Locale('en', 'US'), true),
        (const Locale('fr', 'FR'), true),
        (const Locale('und'), true),
      ]) {
        deviceLanguage(tester, locale);
        for (final preset in [Preset.restaurant, Preset.cafe]) {
          expect((await startFlow(preset: preset)).isEnglish, isEnglish, reason: '$preset $locale');
        }
      }
    });

    testWidgets('a fixed default, or a kiosk with one language, ignores the device\'s', (tester) async {
      deviceLanguage(tester, const Locale('ar'));
      expect((await startFlow(edits: {'localization.defaultLanguage': 'en'})).isEnglish, isTrue);
      final one = await startFlow(
        edits: {
          'localization.languages': ['en'],
          'localization.defaultLanguage': 'device',
        },
      );
      expect(one.isEnglish, isTrue);
      deviceLanguage(tester, const Locale('en'));
      expect((await startFlow(edits: {'localization.defaultLanguage': 'ar'})).isEnglish, isFalse);
    });

    testWidgets('a language the design does not offer cannot be picked', (tester) async {
      final flow = await startFlow(
        edits: {
          'localization.languages': ['ar'],
        },
      );
      flow.setLanguage(true);
      expect(flow.isEnglish, isFalse);
    });
  });

  testWidgets("what the design library notes goes into the kiosk's log", (tester) async {
    final flow = await startFlow();
    flow.library.note('Settings not saved (disk full): the kiosk may start with the earlier design');
    expect(logText(flow).first, 'Settings not saved (disk full): the kiosk may start with the earlier design');
  });

  group('device settings', () {
    testWidgets('the provider: "built-in-reader", else the card terminal', (tester) async {
      for (final (value, want) in [
        ('built-in-reader', 'built-in-reader'),
        ('terminal-a', 'terminal-a'),
        ('other', 'terminal-a'),
        (null, 'terminal-a'),
      ]) {
        expect((await startFlow(edits: {'hardware.payment.provider': value})).provider, want, reason: '$value');
      }
    });

    testWidgets('the card is on unless the design says false', (tester) async {
      for (final (value, want) in [(true, true), (false, false), (null, true), ('no', true), (0, true)]) {
        expect((await startFlow(edits: {'hardware.payment.enabled': value})).cardEnabled, want, reason: '$value');
      }
    });

    testWidgets('the printer is on only when the design says true; printed always unless "onRequest"', (tester) async {
      for (final (value, want) in [(true, true), (false, false), (null, false), ('yes', false), (1, false)]) {
        expect((await startFlow(edits: {'hardware.printer.enabled': value})).printerOn, want, reason: '$value');
      }
      for (final (value, want) in [('onRequest', 'onRequest'), ('always', 'always'), ('other', 'always'), (null, 'always')]) {
        expect((await startFlow(edits: {'hardware.printer.autoPrint': value})).printMode, want, reason: '$value');
      }
    });
  });

  group('the order', () {
    testWidgets('starting an order: its type, the first category, the menu', (tester) async {
      final flow = await startFlow();
      flow.pickCategory(2);
      flow.start(OrderType.dineIn);
      expect((flow.orderType, flow.category, flow.screen), (OrderType.dineIn, 0, KScreen.menu));
    });

    testWidgets('the sound button mutes the taps until the order ends', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.dineIn);
      flow.toggleSound();
      expect(flow.soundOn, isFalse);
      flow.startOver();
      expect((flow.soundOn, flow.screen), (true, KScreen.welcome));
    });
  });

  group('the staff PIN', () {
    testWidgets('digits up to 8, ⌫ takes one back, ✓ checks it', (tester) async {
      final flow = await startFlow();
      flow.openStaffPin();
      for (final k in '123456789'.split('')) {
        flow.pinKey(k);
      }
      expect(flow.pinEntry, '12345678');
      flow.pinKey('⌫');
      expect(flow.pinEntry, '1234567');
      flow.pinKey('✓');
      expect((flow.pinWrong, flow.pinEntry, flow.screen), (true, '', KScreen.staffPin));
      flow.pinKey('1');
      expect(flow.pinWrong, isFalse);
      flow.pinKey('⌫');
      for (final k in KioskSettings.defaultPin.split('')) {
        flow.pinKey(k);
      }
      flow.pinKey('✓');
      expect((flow.screen, flow.pinWrong), (KScreen.staffMenu, false));
      expect(logText(flow).first, 'Staff signed in');
    });

    testWidgets('closing the staff screens goes back to the welcome screen', (tester) async {
      final flow = await startFlow();
      flow.openStaff(KScreen.status);
      flow.closeStaff();
      expect(flow.screen, KScreen.welcome);
    });
  });

  testWidgets('showing another design: the welcome screen, in its default language, with a log line', (tester) async {
    final flow = await startFlow();
    flow.start(OrderType.dineIn);
    final cafe = KioskDesign.builtIn(flow.catalog, Preset.cafe);
    setPath(cafe.config, 'localization.defaultLanguage', 'ar');
    flow.applyDesign(cafe);
    expect((flow.screen, flow.isCafe, flow.isEnglish), (KScreen.welcome, true, false));
    expect(logText(flow).first, startsWith('Design "'));
    expect(logText(flow).first, endsWith('" shown (builtIn)'));
  });
}
