// Amounts as the kiosk writes them: one rule per place.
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

/// An amount with two decimals, Latin digits: "94.00".
String money(double v) => v.toStringAsFixed(2);

/// An amount as a screen writes it: Arabic-Indic digits and the Arabic decimal sign in Arabic.
String screenAmount(double v, {required bool arabic}) => arabic ? arabicDigits(money(v)).replaceAll('.', '٫') : money(v);

/// The currency on the receipt, in its Arabic and its English lines.
const receiptCurrencyAr = 'ر.س';
const receiptCurrencyEn = 'SAR';

/// An amount in the staff log: "24.00 SAR".
String logAmount(double v) => '${money(v)} SAR';
