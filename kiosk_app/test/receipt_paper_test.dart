// Which paper the kiosk prints today, before the choice moves to receiptKind() (S9):
// a simplified tax invoice only when the design asks for one and the seller's name,
// address and VAT number are all there; an order receipt otherwise.

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/json_path.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/design/kiosk_look.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/order/cart.dart';
import 'package:kiosk_app/order/receipt_kind.dart';
import 'package:kiosk_app/screens/common/receipt_preview.dart';

import 'support/flow_harness.dart';

final _catalog = loadCatalog();
final _order = PaidOrder(
  number: 'A-007',
  lines: [CartLine(key: 'classic', name: const Words('برجر كلاسيك', 'Classic burger'), art: '🍔', unitPrice: 2400)],
  total: 2400,
  type: OrderType.takeAway,
  at: DateTime(2026, 11, 30, 12),
);
const _full = {'ar': 'مطعم', 'en': 'Restaurant'};

/// The receipt for a restaurant design with these receipt settings.
ReceiptPaper paper(Map<String, Object?> receipts) {
  final design = KioskDesign.builtIn(_catalog, Preset.restaurant);
  receipts.forEach((k, v) => setPath(design.config, 'receipts.$k', v));
  return ReceiptPaper(
    kx: Kx(design: design, catalog: _catalog, isEnglish: true),
    order: _order,
  );
}

void main() {
  test('the table: what the design asks for, and what the seller details allow', () {
    final seller = {'seller.name': _full, 'seller.address': _full, 'seller.vatNumber': '300000000000003'};
    for (final (name, receipts, wants, tax) in [
      ('asked, all there', {'documentType': 'simplified-tax-invoice', ...seller}, true, true),
      ('asked by default (no documentType)', {'documentType': null, ...seller}, true, true),
      ('an order receipt asked for', {'documentType': 'order-receipt', ...seller}, false, false),
      ('another documentType', {'documentType': 'invoice', ...seller}, false, false),
      ('no name', {...seller, 'seller.name': null}, true, false),
      (
        'a name in Arabic only',
        {
          ...seller,
          'seller.name': {'ar': 'مطعم', 'en': ''},
        },
        true,
        true,
      ),
      (
        'a name in English only',
        {
          ...seller,
          'seller.name': {'ar': ' ', 'en': 'Restaurant'},
        },
        true,
        true,
      ),
      (
        'a blank name',
        {
          ...seller,
          'seller.name': {'ar': ' ', 'en': '  '},
        },
        true,
        false,
      ),
      ('a name that is plain text', {...seller, 'seller.name': 'Restaurant'}, true, false),
      ('no address', {...seller, 'seller.address': null}, true, false),
      ('no VAT number', {...seller, 'seller.vatNumber': ''}, true, false),
      ('a VAT number of spaces', {...seller, 'seller.vatNumber': '   '}, true, false),
      ('a VAT number that is not checked here', {...seller, 'seller.vatNumber': '12'}, true, true),
    ]) {
      final r = paper(receipts);
      expect((wantsTaxInvoice(r.kx.config), r.taxInvoice), (wants, tax), reason: name);
    }
  });

  test('the built-in designs have no seller yet: an order receipt', () {
    for (final preset in [Preset.restaurant, Preset.cafe]) {
      final r = ReceiptPaper(
        kx: Kx(design: KioskDesign.builtIn(_catalog, preset), catalog: _catalog, isEnglish: true),
        order: _order,
      );
      expect((wantsTaxInvoice(r.kx.config), r.taxInvoice), (true, false), reason: preset);
    }
  });

  testWidgets('the paper says which it is, in both languages', (tester) async {
    KioskFonts.online = false;
    Future<void> show(ReceiptPaper r) => tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: KxScope(
          kx: r.kx,
          child: SingleChildScrollView(child: SizedBox(width: 1000, child: r)),
        ),
      ),
    );

    await show(paper({'seller.name': _full, 'seller.address': _full, 'seller.vatNumber': '300000000000003'}));
    expect(find.text('SIMPLIFIED TAX INVOICE'), findsOneWidget);
    expect(find.text('فاتورة ضريبية مبسطة'), findsOneWidget);
    expect(find.text('VAT No. 300000000000003'), findsOneWidget);
    // The code is a sample, and says so.
    expect(find.text('QR CODE (SAMPLE)'), findsOneWidget);
    expect(find.text('رمز الاستجابة السريعة (نموذج)'), findsOneWidget);
    expect(find.text('QR'), findsOneWidget);

    await show(paper({}));
    expect(find.text('ORDER RECEIPT'), findsOneWidget);
    expect(find.text('إيصال الطلب'), findsOneWidget);
    expect(find.text('SIMPLIFIED TAX INVOICE'), findsNothing);
    expect(find.textContaining('QR'), findsNothing);
  });
}
