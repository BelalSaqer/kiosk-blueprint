import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KfCatalog, KfIssue } from './models';
import { checkRows, checkSummary, movedIssues, movedLine, movedSettings, publishedTexts, reviewHint, reviewItems } from './check';
import { STEPS } from './steps';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

const issue = (path: string, severity: 'error' | 'warning') => ({ path, severity, code: 'x', en: '', ar: '' }) as KfIssue;

describe('checkRows', () => {
  const rows = (list: KfIssue[]) => checkRows(catalog, list).map((r) => [r.prop.path, r.place, r.error]);
  it('makes one row of an app name empty in both languages', () =>
    expect(rows([issue('branding.appName.ar', 'error'), issue('branding.appName.en', 'error')])).toEqual([
      ['branding.appName', 'brand', true],
    ]));
  it('makes an error row of a setting with an error and a warning', () =>
    expect(rows([issue('branding.appName.en', 'warning'), issue('branding.appName.ar', 'error')])).toEqual([
      ['branding.appName', 'brand', true],
    ]));
  it('keeps the places: errors first, staff settings last', () =>
    expect(
      rows([issue('kioskBehavior.idleSeconds', 'error'), issue('receipts.seller', 'warning'), issue('branding.brandName.ar', 'error')]),
    ).toEqual([
      ['branding.brandName', 'brand', true],
      ['kioskBehavior.idleSeconds', 'staff', true],
      ['receipts.seller.name', 'payment', false],
    ]));
});

describe('checkSummary', () => {
  it.each([
    [0, 0, 'لا توجد ملاحظات', 'No notes'],
    [0, 1, 'ملاحظة اختيارية واحدة', 'One optional note'],
    [0, 2, 'ملاحظتان اختياريتان', '2 optional notes'],
    [0, 3, '٣ ملاحظات اختيارية', '3 optional notes'],
    [1, 0, 'مشكلة واحدة مطلوب إصلاحها', 'One problem to fix'],
    [2, 0, 'مشكلتان مطلوب إصلاحهما', '2 problems to fix'],
    [3, 0, '٣ مشكلات مطلوب إصلاحها', '3 problems to fix'],
    [2, 1, 'مشكلتان مطلوب إصلاحهما، وملاحظة اختيارية واحدة', '2 problems to fix, and one optional note'],
    [11, 0, '١١ مشكلة مطلوب إصلاحها', '11 problems to fix'],
  ])('%i errors, %i warnings', (e, w, ar, en) => {
    expect(checkSummary(e, w, true)).toBe(ar);
    expect(checkSummary(e, w, false)).toBe(en);
  });
});

describe('problems on settings a step no longer shows', () => {
  it('lists the welcome subtitle on Welcome, not the title, and no staff setting', () => {
    const list = [
      issue('userScreens.welcome.subtitle.ar', 'error'),
      issue('userScreens.welcome.title.ar', 'error'),
      issue('kioskBehavior.idleSeconds', 'error'),
    ];
    expect(movedIssues(catalog, list, 'welcome').map((i) => i.path)).toEqual(['userScreens.welcome.subtitle.ar']);
    for (const s of STEPS) expect(movedIssues(catalog, [issue('kioskBehavior.idleSeconds', 'error')], s.id)).toEqual([]);
  });
  it('counts by setting: an app name empty in both languages is one thing, an error if either is', () => {
    const list = [issue('branding.appName.ar', 'error'), issue('branding.appName.en', 'warning')];
    expect(movedSettings(catalog, list, 'brand').map((o) => [o.prop.path, o.error])).toEqual([['branding.appName', true]]);
    expect(movedSettings(catalog, [issue('branding.appName.en', 'warning')], 'brand').map((o) => o.error)).toEqual([false]);
  });
  it('words the line', () => {
    expect(movedLine(1, 0, 'السطر تحت العنوان', true)).toBe('مطلوب إصلاحه في «كل الإعدادات»: السطر تحت العنوان');
    expect(movedLine(2, 1, 'السطر تحت العنوان', true)).toBe('مشكلتان مطلوب إصلاحهما في «كل الإعدادات»: السطر تحت العنوان…');
    expect(movedLine(0, 1, 'زر اللغة', true)).toBe('ملاحظة اختيارية في «كل الإعدادات»: زر اللغة');
    expect(movedLine(0, 2, 'زر اللغة', true)).toBe('ملاحظتان اختياريتان في «كل الإعدادات»: زر اللغة…');
    expect(movedLine(1, 0, 'Subtitle', false)).toBe('Something to fix in All settings: Subtitle');
    expect(movedLine(0, 3, 'Subtitle', false)).toBe('3 optional things in All settings: Subtitle…');
  });
});

describe('publishedTexts', () => {
  const plain = (x: { title: string; steps: string[] }) => ({
    title: x.title.replace(/[⁨⁩]/g, ''),
    steps: x.steps.map((s) => s.replace(/[⁨⁩]/g, '')),
  });
  it('names the design in the title and the last step', () => {
    const t = plain(publishedTexts('مطعم الحي', true));
    expect(t.title).toBe('تم حفظ «مطعم الحي»');
    expect(t.steps).toEqual([
      'افتح قائمة الموظف في الكشك (زر الموظف ثم الرقم السري)',
      'اختر «تحميل تصميم من الخادم» ثم «عرض التصاميم»',
      'المس «مطعم الحي» ليظهر على الكشك فورًا',
    ]);
  });
  it('isolates the name, so a Latin name keeps its quotes in Arabic', () =>
    expect(publishedTexts('test 2', true).title).toBe('تم حفظ «⁨test 2⁩»'));
  it('in English too, and never with an empty name', () => {
    expect(plain(publishedTexts('Al Hay', false)).steps).toEqual([
      'On the kiosk, open the staff menu (staff button, then the PIN)',
      'Choose "Load a design from the server", then "Show designs"',
      'Touch "Al Hay": the kiosk shows it at once',
    ]);
    expect(plain(publishedTexts('  ', true)).title).toBe('تم حفظ «بلا اسم»');
  });
  it('says in the demo that the design stays in this browser', () => {
    expect(publishedTexts('A', false).lead).toBe('To show it on the kiosk:');
    expect(publishedTexts('A', false, true).lead).toContain('This demo keeps the design in this browser.');
    expect(publishedTexts('A', true, true).lead).toContain('في هذا المتصفح');
    expect(publishedTexts('A', true, true).steps).toEqual(publishedTexts('A', true).steps);
  });
});

describe('reviewItems', () => {
  it('puts errors first, in step order, with staff last', () => {
    const list = reviewItems(catalog, [
      issue('kioskBehavior.idleSeconds', 'warning'),
      issue('kioskBehavior.idleWarningSeconds', 'error'),
      issue('receipts.seller', 'warning'),
      issue('userScreens.welcome.title', 'error'),
      issue('branding.appName', 'error'),
      issue('no.such.setting', 'error'),
    ]);
    expect(list.map((i) => [i.issue.severity, i.place])).toEqual([
      ['error', 'brand'],
      ['error', 'welcome'],
      ['error', 'staff'],
      ['warning', 'payment'],
      ['warning', 'staff'],
    ]);
  });

  it('names the setting that owns the issue', () => {
    expect(reviewItems(catalog, [issue('branding.appName.ar', 'error')])[0].prop.path).toBe('branding.appName');
  });
});

describe('reviewHint', () => {
  it('shows only while something must be fixed', () => {
    expect(reviewHint(0, 0, true)).toBe('');
    expect(reviewHint(0, 3, true)).toBe('');
    expect(reviewHint(0, 1, false)).toBe('');
  });

  it('says red is required and yellow optional, as the design does', () => {
    expect(reviewHint(1, 1, true)).toBe('الأحمر مطلوب قبل النشر، والأصفر اختياري.');
    expect(reviewHint(2, 0, true)).toBe('الأحمر مطلوب قبل النشر.');
    expect(reviewHint(2, 1, false)).toBe('Red must be fixed before publishing; yellow is optional.');
    expect(reviewHint(2, 0, false)).toBe('Red must be fixed before publishing.');
  });
});
