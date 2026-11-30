// Texts that phase 5 changes on purpose, pinned as they are today so each change shows:
// the currency as each screen writes it (N7), and the counts in Arabic, which the kiosk
// still writes in Latin digits (the designer's simulator copies them).

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/design/kiosk_look.dart';
import 'package:kiosk_app/order/cart.dart';
import 'package:kiosk_app/screens/common/receipt_preview.dart';
import 'package:kiosk_app/screens/kiosk_flow.dart';
import 'package:kiosk_app/widgets/kiosk_widgets.dart';

import 'support/flow_harness.dart';

void main() {
  group('the currency, as each place writes it today', () {
    testWidgets('the log: "SAR" after the amount', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.takeAway);
      flow.addProduct(productById('fries'));
      flow.checkout();
      flow.payAtCashier();
      expect(logText(flow).first, 'Order A-001 sent: pay at the cashier (9.00 SAR)');
    });

    testWidgets('the restaurant: the riyal sign, drawn, after the amount (no letters)', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant);
      flow.start(OrderType.takeAway);
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.byType(SarSign), findsWidgets);
      expect(find.textContaining('SAR'), findsNothing);
      expect(find.textContaining('ر.س'), findsNothing);
    });

    testWidgets('the café: "SAR" in letters, on the posters and the payment page', (tester) async {
      final flow = await showKiosk(tester, Preset.cafe, {'userScreens.welcome.mediaMode': 'posters'});
      expect(find.text('${cafeDrinks[0].price.toStringAsFixed(2)} SAR'), findsOneWidget);
      flow.start(OrderType.takeAway);
      flow.openDrink(cafeDrinks[0]);
      flow.pickChoice(0);
      while (flow.customise != null) {
        flow.customiseNext();
      }
      flow.checkout();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('SAR'), findsOneWidget);
    });

    testWidgets('the receipt: "SR" in English, "ر.س" and "بالريال السعودي" in Arabic', (tester) async {
      KioskFonts.online = false;
      final catalog = loadCatalog();
      final design = KioskDesign.builtIn(catalog, Preset.restaurant);
      final order = PaidOrder(
        number: 'A-001',
        lines: [
          for (final p in [productById('classic'), productById('classic')])
            CartLine(key: p.id, name: p.name, art: p.art, unitPrice: p.price, options: const []),
        ],
        total: 48,
        type: OrderType.dineIn,
        at: DateTime(2026, 11, 30, 12),
      );
      order.lines.first.qty = 2;
      final kx = Kx(design: design, catalog: catalog, en: true);
      await tester.pumpWidget(Directionality(
        textDirection: TextDirection.ltr,
        child: KxScope(kx: kx, child: SingleChildScrollView(child: SizedBox(width: 1000, child: ReceiptPaper(kx: kx, order: order)))),
      ));
      expect(find.text('ITEMS - ALL AMOUNTS IN SR'), findsOneWidget);
      expect(find.text('الأصناف — جميع المبالغ بالريال السعودي'), findsOneWidget);
      // The quantity in Arabic-Indic digits, the price in Latin ones, then "ر.س".
      expect(find.text('الكمية: ٢ × 24.00 ر.س | الضريبة: ١٥٪'), findsOneWidget);
    });
  });

  group('counts in Arabic: Latin digits today', () {
    testWidgets('the restaurant: the cart and the payment page', (tester) async {
      final flow = await showKiosk(tester, Preset.restaurant);
      flow.setLanguage(false);
      flow.start(OrderType.takeAway);
      for (var i = 0; i < 3; i++) {
        flow.addProduct(productById('fries')); // an add-on: no pop-up
      }
      flow.openCart();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('3 أصناف'), findsOneWidget);
      flow.checkout();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('3 أصناف · شامل الضريبة'), findsOneWidget);
    });

    // KNOWN BUG, pinned so the fix shows: the restaurant's cart bar (a Row in r_menu.dart's
    // RCartBar) overflows for the first frame on the way to the cart once the order is 12 fries
    // (108.00) or more; 11 (99.00) do not. Seen in both languages. Phase 5 fixes it and turns
    // this expectation round.
    for (final (n, overflows) in [(11, false), (12, true)]) {
      testWidgets('the restaurant\'s cart bar on the way to the cart, $n items: overflows $overflows', (tester) async {
        final flow = await showKiosk(tester, Preset.restaurant);
        flow.start(OrderType.takeAway);
        for (var i = 0; i < n; i++) {
          flow.addProduct(productById('fries'));
        }
        await tester.pump(const Duration(milliseconds: 500));
        expect(tester.takeException(), isNull, reason: 'the menu itself');
        flow.openCart();
        await tester.pump(const Duration(milliseconds: 50));
        final e = tester.takeException();
        expect(e != null, overflows);
        if (e != null) expect('$e', contains('overflowed'));
        await tester.pump(const Duration(milliseconds: 500));
        expect(tester.takeException(), isNull, reason: 'the cart itself');
      });
    }

    testWidgets('the café: the menu\'s chip and the payment page', (tester) async {
      final flow = await showKiosk(tester, Preset.cafe);
      expect(flow.en, isFalse);
      flow.start(OrderType.takeAway);
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('${drinksIn(0).length} مشروبات'), findsOneWidget);
      for (var i = 0; i < 12; i++) {
        flow.openDrink(cafeDrinks[0]);
        flow.pickChoice(0);
        while (flow.customise != null) {
          flow.customiseNext();
        }
      }
      flow.checkout();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('12 مشروبات · شامل الضريبة'), findsOneWidget);
    });
  });
}
