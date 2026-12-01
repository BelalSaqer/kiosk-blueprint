// Amounts as the kiosk writes them: one rule per place.
//
// Every amount in the kiosk (prices, lines, totals, VAT) is a whole number of
// halalas (100 to the riyal) in an int; it turns into riyals only here, when it
// is written. Floating point cannot hold 0.10 exactly, so sums of prices in
// doubles drift (0.1 + 0.2 is 0.30000000000000004); whole halalas add up exactly.
//
// - On the screens (both kiosks, both languages): the riyal sign, drawn (see
//   Money in widgets/kiosk_widgets.dart), to the LEFT of the number with a space
//   between, as the Saudi Central Bank's symbol guidelines ask. The digits are
//   Arabic-Indic in an Arabic screen ("٢٤٫٠٠") and Latin in an English one ("24.00").
// - On the receipt (always in both languages): Latin digits for every amount and
//   quantity, "ر.س" after an amount in an Arabic line and "SAR" in an English one.
//   A thermal printer's font has no riyal sign, and ZATCA's invoicing guideline
//   accepts official currency codes and either kind of digits on a tax invoice.
// - In the staff log (English): "24.00 SAR".

import '../design/digits.dart';

/// An amount in halalas with two decimals, Latin digits: 9400 → "94.00".
String money(int halalas) {
  final h = halalas.abs();
  return '${halalas < 0 ? '-' : ''}${h ~/ 100}.${(h % 100).toString().padLeft(2, '0')}';
}

/// An amount as a screen writes it: Arabic-Indic digits and the Arabic decimal sign in Arabic.
String screenAmount(int halalas, {required bool arabic}) =>
    arabic ? arabicDigits(money(halalas)).replaceAll('.', '٫') : money(halalas);

/// The currency on the receipt, in its Arabic and its English lines.
const receiptCurrencyAr = 'ر.س';
const receiptCurrencyEn = 'SAR';

/// An amount in the staff log: "24.00 SAR".
String logAmount(int halalas) => '${money(halalas)} SAR';
