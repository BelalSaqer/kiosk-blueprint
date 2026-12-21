// Which paper a design's receipt is, as the kiosk decides it
// (kiosk_app/lib/order/receipt_kind.dart): the one place the designer keeps this rule.

import { getPath } from './catalog';

/** The receipt setting's value for a simplified tax invoice. */
export const TAX_INVOICE = 'simplified-tax-invoice';

/** Whether the design asks for a simplified tax invoice (the default: a missing documentType asks for one). */
export function wantsTaxInvoice(config: unknown): boolean {
  const type = getPath(config, 'receipts.documentType');
  return (typeof type === 'string' ? type : TAX_INVOICE) === TAX_INVOICE;
}

/** The seller's name or address: there when either language has words. */
export function hasSellerWords(config: unknown, key: 'name' | 'address'): boolean {
  const v = getPath(config, `receipts.seller.${key}`);
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const words = v as Record<string, unknown>;
  return [words['ar'], words['en']].some((w) => typeof w === 'string' && w.trim() !== '');
}

/** Whether the seller's VAT number is filled in. */
export function hasVatNumber(config: unknown): boolean {
  const v = getPath(config, 'receipts.seller.vatNumber');
  return typeof v === 'string' && v.trim() !== '';
}

/** A simplified tax invoice only when it is asked for and the name, address and VAT number are all there; else an order receipt. */
export function printsTaxInvoice(config: unknown): boolean {
  return wantsTaxInvoice(config) && hasSellerWords(config, 'name') && hasSellerWords(config, 'address') && hasVatNumber(config);
}
