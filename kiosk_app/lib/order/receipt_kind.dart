import '../design/json_path.dart';

/// Which paper the kiosk prints for an order.
enum ReceiptKind {
  /// A simplified tax invoice: asked for, and the seller's name, address and VAT number are all there.
  simplifiedTaxInvoice,

  /// An order receipt: an order receipt was asked for, or the seller details are not complete yet.
  orderReceipt,
}

/// Whether the design asks for a simplified tax invoice (the default: a missing
/// or non-text documentType asks for one).
bool wantsTaxInvoice(Map<String, Object?> config) {
  final type = getPath(config, 'receipts.documentType');
  return (type is String ? type : 'simplified-tax-invoice') == 'simplified-tax-invoice';
}

/// The seller's name or address (`receipts.seller.<key>`): there when either language has words.
bool hasSellerWords(Map<String, Object?> config, String key) {
  final v = getPath(config, 'receipts.seller.$key');
  if (v is! Map) return false;
  return '${v['ar'] ?? ''}'.trim().isNotEmpty || '${v['en'] ?? ''}'.trim().isNotEmpty;
}

/// The invoice's number: the day and the order's sequence (`20261221` + `0042`); an order number
/// without digits counts as 1.
String invoiceNumber(String orderNumber, DateTime at) {
  final seq = int.tryParse(orderNumber.replaceAll(RegExp(r'\D'), '')) ?? 1;
  return '${at.year}${_two(at.month)}${_two(at.day)}${seq.toString().padLeft(4, '0')}';
}

/// When the invoice was issued, with the time zone (`2026-12-21 14:05:09 +03:00`).
String issuedAt(DateTime at) {
  final off = at.timeZoneOffset;
  final tz = '${off.isNegative ? '-' : '+'}${_two(off.inHours.abs())}:${_two(off.inMinutes.abs() % 60)}';
  return '${at.year}-${_two(at.month)}-${_two(at.day)} ${_two(at.hour)}:${_two(at.minute)}:${_two(at.second)} $tz';
}

String _two(int x) => x.toString().padLeft(2, '0');

/// The paper for the design's receipt settings: a simplified tax invoice only when it is asked
/// for and the seller's name, address and VAT number are all there; an order receipt otherwise.
ReceiptKind receiptKind(Map<String, Object?> config) {
  final vat = getPath(config, 'receipts.seller.vatNumber');
  final complete = hasSellerWords(config, 'name') && hasSellerWords(config, 'address') && (vat is String ? vat : '').trim().isNotEmpty;
  return wantsTaxInvoice(config) && complete ? ReceiptKind.simplifiedTaxInvoice : ReceiptKind.orderReceipt;
}
