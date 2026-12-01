// The amounts' text, per place, and the arithmetic in whole halalas (see lib/order/money.dart).

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart' show Words;
import 'package:kiosk_app/order/cart.dart';

CartLine _line(String key, int unitPrice, {int qty = 1}) =>
    CartLine(key: key, name: Words(key, key), art: '', unitPrice: unitPrice, qty: qty);

/// The VAT as the kiosk worked it out before amounts were halalas: in riyals, in doubles.
double _oldVat(double total) => (total * 15 / 115 * 100).roundToDouble() / 100;

void main() {
  test('two decimals, Latin digits', () {
    expect((money(2400), money(950), money(0), money(123457), money(5)), ('24.00', '9.50', '0.00', '1234.57', '0.05'));
  });

  test('a screen: Arabic-Indic digits and the Arabic decimal sign in Arabic, Latin in English', () {
    expect(screenAmount(2400, arabic: true), '٢٤٫٠٠');
    expect(screenAmount(123450, arabic: true), '١٢٣٤٫٥٠');
    expect(screenAmount(2400, arabic: false), '24.00');
  });

  test('the receipt\'s currency, and the log\'s', () {
    expect((receiptCurrencyAr, receiptCurrencyEn), ('ر.س', 'SAR'));
    expect(logAmount(900), '9.00 SAR');
  });

  test('sums that floating point gets wrong are exact in halalas', () {
    // In doubles, 0.10 + 0.20 is 0.30000000000000004, and ten lines of 0.10 are 0.9999999999999999.
    expect(0.1 + 0.2 == 0.3, isFalse);
    expect(List.filled(10, 0.1).fold(0.0, (s, v) => s + v) == 1.0, isFalse);

    final two = Cart()
      ..add(_line('a', 10))
      ..add(_line('b', 20));
    expect((two.total, money(two.total)), (30, '0.30'));

    final many = Cart();
    for (var i = 0; i < 1000; i++) {
      many.add(_line('line $i', 10 + i % 7, qty: 1 + i % 3)); // small prices: 0.10 to 0.16, 1 to 3 of each
    }
    var expected = 0;
    for (var i = 0; i < 1000; i++) {
      expected += (10 + i % 7) * (1 + i % 3);
    }
    expect(many.total, expected);
    expect(money(many.total), '${expected ~/ 100}.${(expected % 100).toString().padLeft(2, '0')}');
  });

  test('the VAT: total × 15 ÷ 115 to the halala, as before', () {
    // The orders the tests and screenshots use: 24.00, 48.00, 9.00, 79.00, 101.00.
    expect(
      [
        for (final t in [2400, 4800, 900, 7900, 10100]) vatIncluded(t),
      ],
      [313, 626, 117, 1030, 1317],
    );
    // Every total from 0.00 to 2000.00 gives the halala the old doubles gave.
    for (var t = 0; t <= 200000; t++) {
      final old = (_oldVat(t / 100) * 100).round();
      if (vatIncluded(t) != old) fail('VAT of ${money(t)}: ${money(vatIncluded(t))}, was ${money(old)}');
    }
    expect((Cart()..add(_line('a', 2400, qty: 2))).vat, 626);
  });
}
