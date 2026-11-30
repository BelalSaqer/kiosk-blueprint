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

/// The paper for the design's receipt settings: a simplified tax invoice only when it is asked
/// for and the seller's name, address and VAT number are all there; an order receipt otherwise.
ReceiptKind receiptKind(Map<String, Object?> config) {
  final vat = getPath(config, 'receipts.seller.vatNumber');
  final complete = hasSellerWords(config, 'name') && hasSellerWords(config, 'address') && (vat is String ? vat : '').trim().isNotEmpty;
  return wantsTaxInvoice(config) && complete ? ReceiptKind.simplifiedTaxInvoice : ReceiptKind.orderReceipt;
}
