// The mistakes a field shows at once, as it is typed, before the design is checked.

import { parseHex } from './catalog';
import { KfJson, KfObject, KfProperty, KfWords } from './models';
import { boundsText } from './numbers';

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The mistake in one setting's value, in both languages; null when there is none. It covers
 * what a person can get wrong while typing: a missing or out-of-range number, a colour that
 * is not one, a required text left empty in both languages, too few choices in a list.
 * The validator checks the same rules for the whole design; the field shows this only
 * while the validator has no error for it, so one mistake never gives two messages.
 */
export function fieldMistake(p: KfProperty, v: KfJson | undefined): KfWords | null {
  switch (p.type) {
    case 'int': {
      if (typeof v !== 'number') return p.required ? { ar: 'أدخل رقمًا.', en: 'Enter a number.' } : null;
      if ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max))
        // "Between 3 and 10.", or with one bound only "At most 10." / "At least 3.".
        return { ar: `${boundsText(p.min, p.max, true)}.`, en: `${upperFirst(boundsText(p.min, p.max, false))}.` };
      return null;
    }
    case 'color': {
      const s = typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v);
      return s && !parseHex(s) ? { ar: 'لون مثل #1A2B3C.', en: 'A colour like #1A2B3C.' } : null;
    }
    case 'i18n': {
      const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as KfObject;
      const has = (k: string) => typeof o[k] === 'string' && (o[k] as string).trim() !== '';
      return p.required && !has('ar') && !has('en') ? { ar: 'مطلوب بلغة واحدة على الأقل.', en: 'Needed in at least one language.' } : null;
    }
    case 'enumList':
      return p.min && (Array.isArray(v) ? v.length : 0) < p.min ? { ar: 'اختر واحدًا على الأقل.', en: 'Choose at least one.' } : null;
    default:
      return null;
  }
}
