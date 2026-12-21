// Texts that phase 5 changes on purpose, pinned as they are today so each change shows:
// the currency as each screen writes it (N7), and the counts in Arabic, which the kiosk
// still writes in Latin digits (the designer's simulator copies them).

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/design/kiosk_look.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/order/cart.dart';
import 'package:kiosk_app/screens/common/receipt_preview.dart';
import 'package:kiosk_app/screens/restaurant/r_menu.dart';
import 'package:kiosk_app/widgets/kiosk_widgets.dart';

import 'support/flow_harness.dart';

void main() {
  group('the currency: one rule per place', () {
    testWidgets('the log: "SAR" after the amount', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.takeAway);
      flow.addProduct(productById('fries'));
      flow.checkout();
      flow.payAtCashier();
      expect(logText(flow).first, 'Order A-001 sent: pay at the cashier (9.00 SAR)');
    });

    /// Every amount drawn with the sign: the sign must sit to the left of the number, with a gap.
    void signsOnTheLeft(WidgetTester tester, {required bool arabic}) {
      final amounts = find.byWidgetPredicate((w) => w is Money && w.sign);
      expect(amounts, findsWidgets);
      for (final e in amounts.evaluate()) {
        final money = find.byWidget(e.widget);
        final sign = tester.getRect(find.descendant(of: money, matching: find.byType(SarSign)));
        final whole = tester.getRect(money);
        expect(sign.left - whole.left, lessThan(1), reason: 'the sign starts the amount (${(e.widget as Money).amount})');
        expect(whole.right - sign.right, greaterThan(sign.width), reason: 'the number follows, to the right');
        final text = (tester.widget<RichText>(find.descendant(of: money, matching: find.byType(RichText)).first).text as TextSpan)
            .toPlainText();
        expect(RegExp(arabic ? r'[٠-٩]' : r'[0-9]').hasMatch(text), isTrue, reason: '"$text" in ${arabic ? 'Arabic' : 'English'} digits');
        expect(RegExp(arabic ? r'[0-9]' : r'[٠-٩]').hasMatch(text), isFalse, reason: '"$text"');
      }
    }

    for (final arabic in [false, true]) {
      final lang = arabic ? 'Arabic (right to left)' : 'English';
      testWidgets('the restaurant in $lang: the sign left of the number, no letters', (tester) async {
        final flow = await showKiosk(tester, Preset.restaurant);
        flow.setLanguage(!arabic);
        flow.start(OrderType.takeAway);
        flow.addProduct(productById('fries'));
        await tester.pump(const Duration(milliseconds: 500));
        signsOnTheLeft(tester, arabic: arabic);
        expect(find.textContaining('SAR'), findsNothing);
        expect(find.textContaining('ر.س'), findsNothing);
      });

      testWidgets('the café in $lang: the same sign, left of the number, on the posters, the menu and the payment page', (tester) async {
        final flow = await showKiosk(tester, Preset.cafe, {'userScreens.welcome.mediaMode': 'posters'});
        flow.setLanguage(!arabic);
        await tester.pump(const Duration(milliseconds: 500));
        signsOnTheLeft(tester, arabic: arabic);
        flow.start(OrderType.takeAway);
        flow.openDrink(cafeDrinks[0]);
        flow.pickChoice(0);
        while (flow.customise != null) {
          flow.customiseNext();
        }
        await tester.pump(const Duration(milliseconds: 500));
        signsOnTheLeft(tester, arabic: arabic);
        flow.checkout();
        await tester.pump(const Duration(milliseconds: 500));
        signsOnTheLeft(tester, arabic: arabic);
        expect(find.textContaining('SAR'), findsNothing);
      });
    }

    testWidgets('the receipt: "SAR" in English, "ر.س" and "بالريال السعودي" in Arabic, Latin digits', (tester) async {
      KioskFonts.online = false;
      final catalog = loadCatalog();
      final design = KioskDesign.builtIn(catalog, Preset.restaurant);
      final order = PaidOrder(
        number: 'A-001',
        lines: [
          for (final p in [productById('classic'), productById('classic')])
            CartLine(key: p.id, name: p.name, art: p.art, unitPrice: p.price),
        ],
        total: 4800,
        type: OrderType.dineIn,
        at: DateTime(2026, 11, 30, 12),
      );
      order.lines.first.qty = 2;
      final kx = Kx(design: design, catalog: catalog, isEnglish: false);
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.rtl,
          child: KxScope(
            kx: kx,
            child: SingleChildScrollView(
              child: SizedBox(
                width: 1000,
                child: ReceiptPaper(kx: kx, order: order),
              ),
            ),
          ),
        ),
      );
      expect(find.text('ITEMS - ALL AMOUNTS IN SAR'), findsOneWidget);
      expect(find.text('الأصناف — جميع المبالغ بالريال السعودي'), findsOneWidget);
      expect(find.text('الكمية: 2 × 24.00 ر.س | الضريبة: 15%'), findsOneWidget);
      expect(find.text('ضريبة القيمة المضافة 15%'), findsOneWidget);
      expect(find.byType(SarSign), findsNothing, reason: 'a printer has no riyal sign');
      final texts = tester.widgetList<Text>(find.byType(Text)).map((t) => t.data ?? '').join(' ');
      expect(RegExp(r'[٠-٩]').hasMatch(texts), isFalse, reason: 'Latin digits throughout the receipt');
    });
  });

  group('numbers in Arabic: Arabic-Indic digits; in English: Latin', () {
    testWidgets('the restaurant: the cart, its badge, the quantities and the payment page', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant);
      flow.setLanguage(false);
      flow.start(OrderType.takeAway);
      for (var i = 0; i < 3; i++) {
        flow.addProduct(productById('fries')); // an add-on: no pop-up
      }
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('٣'), findsWidgets, reason: 'the cart badge');
      expect(find.text('${arabicDigits('${productById('classic').kcal}')} سعرة'), findsOneWidget, reason: 'the phone\'s word');
      expect(find.textContaining('kcal'), findsNothing);
      flow.openCart();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('٣ أصناف'), findsOneWidget);
      flow.checkout();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('٣ أصناف · شامل الضريبة'), findsOneWidget);
      expect(find.text('×٣'), findsOneWidget);
      expect(find.text('3 أصناف · شامل الضريبة'), findsNothing);
    });

    testWidgets('the restaurant in English: Latin digits', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant);
      flow.setLanguage(true);
      flow.start(OrderType.takeAway);
      for (var i = 0; i < 3; i++) {
        flow.addProduct(productById('fries'));
      }
      flow.openCart();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('3 items'), findsOneWidget);
      flow.backToMenu();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('${productById('classic').kcal} kcal'), findsOneWidget);
    });

    testWidgets('the countdowns: "Still there?" and the card\'s ring', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant, {'kioskBehavior.idleSeconds': 15});
      flow.setLanguage(false);
      flow.start(OrderType.takeAway);
      flow.addProduct(productById('fries'));
      for (var i = 0; i < 15; i++) {
        await tester.pump(const Duration(seconds: 1));
      }
      expect(flow.idleWarning, isTrue);
      expect(find.textContaining('سيتم مسح طلبك خلال ١٠ ثانية.'), findsOneWidget);
      flow.stillHere();
      flow.checkout();
      flow.payNow();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text(arabicDigits('${flow.payLeft}')), findsOneWidget, reason: 'the ring counts the card\'s seconds');
    });

    // The restaurant's cart bar used to overflow by 5px from 12 fries (108.00): the total and
    // "review order" both kept their full width. The total now takes the room between them and
    // shrinks when it must; a total that fits keeps its size.
    for (final isEnglish in [true, false]) {
      for (final n in [11, 12, 100, 1111]) {
        testWidgets('the restaurant\'s cart bar never overflows: $n fries, ${isEnglish ? 'English' : 'Arabic'}', (tester) async {
          final flow = await showKiosk(tester, Preset.restaurant);
          flow.setLanguage(isEnglish);
          flow.start(OrderType.takeAway);
          for (var i = 0; i < n; i++) {
            flow.addProduct(productById('fries'));
          }
          await tester.pump(const Duration(milliseconds: 500));
          expect(tester.takeException(), isNull, reason: 'the menu');
          final bar = find.byType(RCartBar);
          final total = find.descendant(of: bar, matching: find.byType(Money));
          final drawn = tester.getRect(total), laid = tester.getSize(total);
          final review = tester.getRect(find.byKey(const ValueKey('review-order')));
          if (n == 11) expect(drawn.width, closeTo(laid.width, .5), reason: 'a total that fits keeps its size');
          if (n == 1111) expect(drawn.width, lessThan(laid.width), reason: '9999.00 shrinks');
          expect(
            isEnglish ? drawn.right <= review.left + .5 : drawn.left >= review.right - .5,
            isTrue,
            reason: 'the total stays clear of "review order"',
          );
          flow.openCart();
          await tester.pump(const Duration(milliseconds: 50));
          expect(tester.takeException(), isNull, reason: 'on the way to the cart');
          await tester.pump(const Duration(milliseconds: 500));
          expect(tester.takeException(), isNull, reason: 'the cart');
        });
      }
    }

    testWidgets('the café: the menu\'s chip and the payment page', (tester) async {
      final flow = await showKiosk(tester, Preset.cafe);
      flow.setLanguage(false);
      flow.start(OrderType.takeAway);
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('${arabicDigits('${drinksIn(0).length}')} مشروبات'), findsOneWidget);
      expect(find.text('${arabicDigits('${drinksIn(0).first.kcal}')} سعرة'), findsWidgets, reason: 'the calories in the phone\'s word');
      expect(find.textContaining('kcal'), findsNothing);
      flow.openDrink(cafeDrinks[0]);
      await tester.pump(const Duration(milliseconds: 500));
      final stepOf = flow.catalog.prop('userScreens.customise.stepOf')!.defaultValue as Map;
      expect(find.text(fillStep('${stepOf['ar']}', 1, 4, arabic: true)), findsWidgets, reason: 'the step, ١ of ٤');
      flow.customiseClose();
      for (var i = 0; i < 12; i++) {
        flow.openDrink(cafeDrinks[0]);
        flow.pickChoice(0);
        while (flow.customise != null) {
          flow.customiseNext();
        }
      }
      flow.checkout();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('١٢ مشروبًا · شامل الضريبة'), findsOneWidget, reason: 'eleven and more: the singular form');
    });
  });
}
