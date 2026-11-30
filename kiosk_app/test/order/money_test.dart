// The amounts' text, per place (see lib/order/money.dart).

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/order/money.dart';

void main() {
  test('two decimals, Latin digits', () {
    expect((money(24), money(9.5), money(0), money(1234.567)), ('24.00', '9.50', '0.00', '1234.57'));
  });

  test('a screen: Arabic-Indic digits and the Arabic decimal sign in Arabic, Latin in English', () {
    expect(screenAmount(24, arabic: true), '٢٤٫٠٠');
    expect(screenAmount(1234.5, arabic: true), '١٢٣٤٫٥٠');
    expect(screenAmount(24, arabic: false), '24.00');
  });

  test('the receipt\'s currency, and the log\'s', () {
    expect((receiptCurrencyAr, receiptCurrencyEn), ('ر.س', 'SAR'));
    expect(logAmount(9), '9.00 SAR');
  });
}
