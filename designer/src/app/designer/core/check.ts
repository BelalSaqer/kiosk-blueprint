// The «فحص» panel, Review and the moved-field line: which problems, in which order, in which words.

import { issueOwner } from './catalog';
import { KfCatalog, KfIssue, KfProperty } from './models';
import { localNumber } from './numbers';
import { KfStepId, STEPS, inStepMain, stepOfPath } from './steps';

/** Problems and optional notes, counted as Arabic says it: one, two (dual), three to ten (plural), eleven and up. */
function things(n: number, kind: 'must' | 'optional'): string {
  const d = localNumber(n, true);
  if (kind === 'optional')
    return n === 1 ? 'ملاحظة اختيارية واحدة' : n === 2 ? 'ملاحظتان اختياريتان' : n <= 10 ? `${d} ملاحظات اختيارية` : `${d} ملاحظة اختيارية`;
  return n === 1
    ? 'مشكلة واحدة مطلوب إصلاحها'
    : n === 2
      ? 'مشكلتان مطلوب إصلاحهما'
      : n <= 10
        ? `${d} مشكلات مطلوب إصلاحها`
        : `${d} مشكلة مطلوب إصلاحها`;
}

/** The check panel's first line. */
export function checkSummary(errors: number, warnings: number, arabic: boolean): string {
  if (!arabic) {
    if (!errors && !warnings) return 'No notes';
    const opt = warnings === 1 ? 'one optional note' : `${warnings} optional notes`;
    if (!errors) return warnings === 1 ? 'One optional note' : `${warnings} optional notes`;
    const must = errors === 1 ? 'One problem to fix' : `${errors} problems to fix`;
    return warnings ? `${must}, and ${opt}` : must;
  }
  if (!errors && !warnings) return 'لا توجد ملاحظات';
  if (!errors) return things(warnings, 'optional');
  return `${things(errors, 'must')}${warnings ? `، و${things(warnings, 'optional')}` : ''}`;
}

/** The step's issues on settings it doesn't show (they are edited in "All settings"); staff issues belong to no step. */
export function movedIssues(catalog: KfCatalog, issues: readonly KfIssue[], step: KfStepId): KfIssue[] {
  return issues.filter((i) => stepOfPath(catalog, i.path) === step && !inStepMain(catalog, i.path));
}

/** The same, counted by setting (an empty name in both languages is one thing), each marked if any of its problems is an error. */
export function movedSettings(catalog: KfCatalog, issues: readonly KfIssue[], step: KfStepId): { prop: KfProperty; error: boolean }[] {
  const out = new Map<string, { prop: KfProperty; error: boolean }>();
  for (const i of movedIssues(catalog, issues, step)) {
    const prop = issueOwner(catalog, i);
    if (prop) out.set(prop.path, { prop, error: (out.get(prop.path)?.error ?? false) || i.severity === 'error' });
  }
  return [...out.values()];
}

/** The line at the top of a step whose problem sits in "All settings". */
export function movedLine(errors: number, warnings: number, label: string, arabic: boolean): string {
  const n = errors || warnings;
  const more = n > 1 ? '…' : '';
  if (!arabic) {
    if (errors) return `${n === 1 ? 'Something' : n + ' things'} to fix in All settings: ${label}${more}`;
    return `${n === 1 ? 'Something optional' : n + ' optional things'} in All settings: ${label}${more}`;
  }
  if (errors) return `${n === 1 ? 'مطلوب إصلاحه' : things(n, 'must')} في «كل الإعدادات»: ${label}${more}`;
  return `${n === 1 ? 'ملاحظة اختيارية' : things(n, 'optional')} في «كل الإعدادات»: ${label}${more}`;
}

/** An issue as the Review step lists it. */
export interface KfReviewItem {
  issue: KfIssue;
  place: KfStepId | 'staff';
  prop: KfProperty;
}

/** What Review lists: errors before warnings, each in step order with the staff settings last. */
export function reviewItems(catalog: KfCatalog, issues: readonly KfIssue[]): KfReviewItem[] {
  const order: (KfStepId | 'staff')[] = [...STEPS.map((s) => s.id), 'staff'];
  const items = issues.flatMap((issue) => {
    const prop = issueOwner(catalog, issue);
    const place = stepOfPath(catalog, issue.path);
    return prop && place ? [{ issue, place, prop }] : [];
  });
  const rank = (i: KfReviewItem) => (i.issue.severity === 'error' ? 0 : 100) + order.indexOf(i.place);
  return items.sort((a, b) => rank(a) - rank(b));
}

/** The check panel's rows: one per setting, in Review's order; an error if any of its problems is one. */
export function checkRows(
  catalog: KfCatalog,
  issues: readonly KfIssue[],
): { prop: KfProperty; place: KfStepId | 'staff'; error: boolean }[] {
  const out = new Map<string, { prop: KfProperty; place: KfStepId | 'staff'; error: boolean }>();
  // Errors come first, so a setting's first item says whether it has one.
  for (const { issue, place, prop } of reviewItems(catalog, issues))
    if (!out.has(prop.path)) out.set(prop.path, { prop, place, error: issue.severity === 'error' });
  return [...out.values()];
}

/**
 * The Published screen's words: the design's name, and how staff put it on the kiosk (in the kiosk's own words).
 * The demo keeps designs in the browser, so there the steps are what the project's own server makes possible.
 */
export function publishedTexts(name: string, arabic: boolean, demo = false): { title: string; lead: string; steps: string[] } {
  // Isolated, so a name in the other language keeps its quotes around it.
  const n = '⁨' + (name.trim() || (arabic ? 'بلا اسم' : 'Untitled')) + '⁩';
  return arabic
    ? {
        title: `تم حفظ «${n}»`,
        lead: demo ? 'يحفظ هذا العرض التجريبي التصميم في هذا المتصفح. ومع خادم المشروع يصل إلى الكشك هكذا:' : 'لعرضه على الكشك:',
        steps: [
          'افتح قائمة الموظف في الكشك (زر الموظف ثم الرقم السري)',
          'اختر «تحميل تصميم من الخادم» ثم «عرض التصاميم»',
          `المس «${n}» ليظهر على الكشك فورًا`,
        ],
      }
    : {
        title: `"${n}" is saved`,
        lead: demo
          ? "This demo keeps the design in this browser. With the project's own server, it goes on a kiosk like this:"
          : 'To show it on the kiosk:',
        steps: [
          'On the kiosk, open the staff menu (staff button, then the PIN)',
          'Choose "Load a design from the server", then "Show designs"',
          `Touch "${n}": the kiosk shows it at once`,
        ],
      };
}

/** Review's line under its title, only while something must be fixed: red before publishing, yellow optional. */
export function reviewHint(errors: number, warnings: number, arabic: boolean): string {
  if (!errors) return '';
  if (!arabic) return warnings ? 'Red must be fixed before publishing; yellow is optional.' : 'Red must be fixed before publishing.';
  return warnings ? 'الأحمر مطلوب قبل النشر، والأصفر اختياري.' : 'الأحمر مطلوب قبل النشر.';
}
