// receiptKind() on its own: the same table the receipt widget is pinned with
// (test/receipt_paper_test.dart), straight on a design's settings.

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/json_path.dart';
import 'package:kiosk_app/order/receipt_kind.dart';

const _full = {'ar': 'مطعم', 'en': 'Restaurant'};
const _seller = {'seller.name': _full, 'seller.address': _full, 'seller.vatNumber': '300000000000003'};

Map<String, Object?> config(Map<String, Object?> receipts) {
  final c = <String, Object?>{};
  receipts.forEach((k, v) => setPath(c, 'receipts.$k', v));
  return c;
}

void main() {
  test('a simplified tax invoice only when asked for and the seller details are complete', () {
    for (final (name, receipts, wants, kind) in [
      ('asked, all there', {'documentType': 'simplified-tax-invoice', ..._seller}, true, ReceiptKind.simplifiedTaxInvoice),
      ('asked by default', {..._seller}, true, ReceiptKind.simplifiedTaxInvoice),
      ('a documentType that is not text counts as the default', {'documentType': 7, ..._seller}, true, ReceiptKind.simplifiedTaxInvoice),
      ('an order receipt asked for', {'documentType': 'order-receipt', ..._seller}, false, ReceiptKind.orderReceipt),
      ('another documentType', {'documentType': 'invoice', ..._seller}, false, ReceiptKind.orderReceipt),
      ('no name', {..._seller, 'seller.name': null}, true, ReceiptKind.orderReceipt),
      (
        'a name in Arabic only',
        {
          ..._seller,
          'seller.name': {'ar': 'مطعم', 'en': ''},
        },
        true,
        ReceiptKind.simplifiedTaxInvoice,
      ),
      (
        'a name in English only',
        {
          ..._seller,
          'seller.name': {'ar': ' ', 'en': 'Restaurant'},
        },
        true,
        ReceiptKind.simplifiedTaxInvoice,
      ),
      (
        'a blank name',
        {
          ..._seller,
          'seller.name': {'ar': ' ', 'en': '  '},
        },
        true,
        ReceiptKind.orderReceipt,
      ),
      ('a name that is plain text', {..._seller, 'seller.name': 'Restaurant'}, true, ReceiptKind.orderReceipt),
      ('no address', {..._seller, 'seller.address': null}, true, ReceiptKind.orderReceipt),
      ('no VAT number', {..._seller, 'seller.vatNumber': ''}, true, ReceiptKind.orderReceipt),
      ('a VAT number of spaces', {..._seller, 'seller.vatNumber': '   '}, true, ReceiptKind.orderReceipt),
      ('a VAT number that is a number, not text', {..._seller, 'seller.vatNumber': 300000000000003}, true, ReceiptKind.orderReceipt),
      ('nothing at all', <String, Object?>{}, true, ReceiptKind.orderReceipt),
    ]) {
      final c = config(receipts);
      expect((wantsTaxInvoice(c), receiptKind(c)), (wants, kind), reason: name);
    }
  });

  test('the invoice number: the day and the order\'s sequence in four digits', () {
    final at = DateTime(2026, 12, 21, 14, 5, 9);
    expect(invoiceNumber('A-42', at), '202612210042');
    expect(invoiceNumber('7', at), '202612210007');
    expect(invoiceNumber('no digits', at), '202612210001');
  });

  test('when it was issued, to the second, with the time zone', () {
    final at = DateTime(2026, 1, 2, 3, 4, 5);
    final off = at.timeZoneOffset;
    String two(int x) => x.toString().padLeft(2, '0');
    final tz = '${off.isNegative ? '-' : '+'}${two(off.inHours.abs())}:${two(off.inMinutes.abs() % 60)}';
    expect(issuedAt(at), '2026-01-02 03:04:05 $tz');
    expect(issuedAt(DateTime.utc(2026, 1, 2, 3, 4, 5)), '2026-01-02 03:04:05 +00:00');
  });
}
