// Numbers as the guided editor shows and takes them: Arabic-Indic digits, seconds, steppers, and dates.

import { fmtDate } from './catalog';

/** A number as the UI writes it: Arabic-Indic in Arabic. */
export function localNumber(n: number, arabic: boolean): string {
  return new Intl.NumberFormat(arabic ? 'ar-EG' : 'en-GB').format(n);
}

/**
 * A number setting's allowed range in words, for the line under the field and the check:
 * "between 3 and 10", or with one bound only "at most 10" / "at least 3"; '' with none.
 * English keeps the number as written; Arabic writes it as the UI does.
 */
export function boundsText(min: number | undefined, max: number | undefined, arabic: boolean): string {
  const n = (x: number) => (arabic ? localNumber(x, true) : String(x));
  if (min !== undefined && max !== undefined) return arabic ? `بين ${n(min)} و${n(max)}` : `between ${n(min)} and ${n(max)}`;
  if (max !== undefined) return arabic ? `${n(max)} كحد أقصى` : `at most ${n(max)}`;
  if (min !== undefined) return arabic ? `${n(min)} على الأقل` : `at least ${n(min)}`;
  return '';
}

/** Latin digits in a text as Arabic-Indic ones (the one place the designer swaps them). */
export function arabicDigits(s: string): string {
  return s.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

/** A size or a place as the UI writes it: Arabic-Indic in Arabic, with no thousands mark (١٠٨٠×١٩٢٠). */
export function localDigits(n: number, arabic: boolean): string {
  return arabic ? arabicDigits(String(n)) : String(n);
}

/** A length of time in words: Arabic has its own forms for one, two and three to ten. */
export function secondsText(n: number, arabic: boolean): string {
  if (!arabic) return `${n} ${n === 1 ? 'second' : 'seconds'}`;
  if (n === 1) return 'ثانية واحدة';
  if (n === 2) return 'ثانيتين';
  const lastTwo = n % 100; // 103 reads like 3, and 111 like 11.
  return `${localNumber(n, true)} ${lastTwo >= 3 && lastTwo <= 10 ? 'ثواني' : 'ثانية'}`;
}

/** A whole number as typed, in Latin or Arabic digits; null when it isn't one. */
export function typedNumber(text: string): number | null {
  const latin = text
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
  return /^-?\d+$/.test(latin) ? Number(latin) : null;
}

/** A number kept inside a setting's bounds. */
export function clampNumber(n: number, min?: number, max?: number): number {
  return Math.min(max ?? n, Math.max(min ?? n, n));
}

/** A typed number moved to the nearest step, counted from min (or 0); a tie goes up. No step: unchanged. */
export function snapToStep(n: number, step?: number, min?: number): number {
  if (!step || step <= 0) return n;
  const base = min ?? 0;
  return base + Math.floor((n - base) / step + 0.5) * step;
}

/** The next value on the step grid above (dir 1) or below (dir -1), counted from min (or 0). */
export function stepFrom(n: number, dir: 1 | -1, step: number, min?: number): number {
  const base = min ?? 0,
    k = (n - base) / step;
  return base + (dir > 0 ? Math.floor(k) + 1 : Math.ceil(k) - 1) * step;
}

/** A design card's spoken name: "Open Lunch, Edited today" (an Arabic comma only in Arabic). */
export function openDesignLabel(name: string, edited: string, arabic: boolean): string {
  return arabic ? `فتح ${name}، ${edited}` : `Open ${name}, ${edited}`;
}

/** When a design was last edited, as a person says it. Days are the local calendar's. */
export function lastEdited(iso: string | null | undefined, now: Date, arabic: boolean): string {
  const when = new Date(iso ?? '');
  if (isNaN(when.getTime())) return '—';
  const days = Math.round(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
      new Date(when.getFullYear(), when.getMonth(), when.getDate()).getTime()) /
      86400000,
  );
  if (days === 0) return arabic ? 'آخر تعديل اليوم' : 'Edited today';
  if (days === 1) return arabic ? 'آخر تعديل أمس' : 'Edited yesterday';
  return `${arabic ? 'آخر تعديل' : 'Edited'} ${fmtDate(arabic, iso)}`;
}

/** A stepper moves by 5 on a range wider than 60, else by 1. */
const WIDE_RANGE = 60,
  WIDE_STEP = 5;
export function stepSizeFor(min?: number, max?: number): number {
  return min !== undefined && max !== undefined && max - min > WIDE_RANGE ? WIDE_STEP : 1;
}

/** Whether a step in direction d would leave the range (no value yet: never). */
export function atNumberEdge(n: number | null, d: number, min?: number, max?: number): boolean {
  if (n === null) return false;
  return d < 0 ? min !== undefined && n <= min : max !== undefined && n >= max;
}
