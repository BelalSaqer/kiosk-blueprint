import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KfCatalog, KfIssue, KfObject } from './models';
import { normalize } from './design';
import { ALL_PAGES, pageSections } from './all-settings';
import { isSaudiVat, validateDesign } from './validator';
import {
  CATALOG_LATER,
  HIDDEN_GROUPS,
  KfStepId,
  STEPS,
  hiddenErrorSides,
  inStepMain,
  isHiddenSetting,
  isTaxInvoice,
  isTaxInvoiceOnly,
  issuesByStep,
  mainOfStep,
  okSteps,
  parseVisited,
  propsOfStep,
  shownInStep,
  stepAria,
  stepDot,
  stepOfPath,
  stepSheetRows,
  stepSheetText,
  stepStatus,
  stepStatuses,
} from './steps';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

/** Every setting the All settings page shows, on any of its pages: what a user can reach there. */
const IN_ALL_SETTINGS = new Set(ALL_PAGES.flatMap((p) => pageSections(catalog, p.id)).flatMap((s) => s.props.map((p) => p.path)));

/** Settings with no home in a step or the staff groups, and not hidden on purpose (should be none). */
const unassigned = (c: KfCatalog) => c.properties.filter((p) => stepOfPath(c, p.path) === null && !isHiddenSetting(p));

const issue = (path: string, severity: 'error' | 'warning') => ({ path, severity, code: 'x', en: '', ar: '' }) as KfIssue;

describe('where every setting lives', () => {
  it('leaves no setting without a home', () => {
    expect(unassigned(catalog)).toEqual([]);
  });

  it('hides the fonts, and only them, from every step', () => {
    expect(HIDDEN_GROUPS).toEqual(['userScreens.fonts']);
    expect(catalog.properties.filter(isHiddenSetting).map((p) => p.path)).toEqual(['branding.fonts.latin', 'branding.fonts.arabic']);
    expect(stepOfPath(catalog, 'branding.fonts.latin')).toBeNull();
    expect(stepOfPath(catalog, 'branding.fonts.arabic')).toBeNull();
  });

  it('has seven steps, the kiosk device before Review', () => {
    expect(STEPS.map((s) => s.id)).toEqual(['brand', 'colors', 'welcome', 'menu', 'payment', 'device', 'review']);
  });

  it('gives a saved font the catalog no longer offers its default', () => {
    const loaded = normalize(catalog, { branding: { fonts: { arabic: 'NoSuchFont', latin: 'Outfit' } } } as KfObject, 'neutral');
    expect((loaded['branding'] as KfObject)['fonts']).toEqual({ arabic: 'Almarai', latin: 'Outfit' });
  });

  it('keeps saved fonts through normalize', () => {
    for (const preset of ['demo', 'neutral'] as const) {
      const loaded = normalize(catalog, { branding: { fonts: { arabic: 'cairo', latin: 'Outfit' } } } as KfObject, preset);
      expect((loaded['branding'] as KfObject)['fonts']).toEqual({ arabic: 'cairo', latin: 'Outfit' });
    }
  });

  it('puts every setting in exactly one place', () => {
    const inSteps = STEPS.flatMap((s) => propsOfStep(catalog, s.id)).map((p) => p.path);
    const staff = catalog.properties.filter((p) => stepOfPath(catalog, p.path) === 'staff').map((p) => p.path);
    const hidden = catalog.properties.filter(isHiddenSetting).map((p) => p.path);
    const all = [...inSteps, ...staff, ...hidden];
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe(catalog.properties.length);
  });
});

describe('propsOfStep', () => {
  it("includes a step's texts", () => {
    const welcome = propsOfStep(catalog, 'welcome');
    expect(welcome.map((p) => p.path)).toContain('userScreens.welcome.title');
    expect(welcome.some((p) => p.type === 'i18n')).toBe(true);
  });

  it('keeps the catalog order', () => {
    const paths = propsOfStep(catalog, 'menu').map((p) => p.path);
    const order = catalog.properties.map((p) => p.path).filter((p) => paths.includes(p));
    expect(paths).toEqual(order);
  });

  it('gives the colours step its shades', () => {
    expect(propsOfStep(catalog, 'colors').map((p) => p.path)).toContain('branding.advancedColors.primaryDeep');
    expect(stepOfPath(catalog, 'branding.advancedColors.primaryDeep')).toBe('colors');
  });

  it('gives the review step no settings', () => {
    expect(propsOfStep(catalog, 'review')).toEqual([]);
  });
});

describe('mainOfStep', () => {
  it('keeps every required setting editable: in its step, or in All settings', () => {
    const allSettings = IN_ALL_SETTINGS;
    for (const s of STEPS) {
      const main = mainOfStep(catalog, s.id).map((p) => p.path);
      const required = propsOfStep(catalog, s.id)
        .filter((p) => p.required)
        .map((p) => p.path);
      expect(required.filter((p) => !main.includes(p) && !allSettings.has(p))).toEqual([]);
    }
  });

  it('names only settings of its own step', () => {
    for (const s of STEPS) {
      const own = propsOfStep(catalog, s.id).map((p) => p.path);
      expect((s.main ?? []).filter((p) => !own.includes(p))).toEqual([]);
    }
  });

  it('keeps the order of the list', () => {
    expect(mainOfStep(catalog, 'brand')[0].path).toBe('branding.logo');
  });

  it('shows the whole step when it has no list', () => {
    expect(mainOfStep(catalog, 'colors')).toEqual(propsOfStep(catalog, 'colors'));
  });

  it('leaves out of the step whatever is not main (it is edited in All settings)', () => {
    const main = mainOfStep(catalog, 'brand').map((p) => p.path);
    const more = propsOfStep(catalog, 'brand')
      .map((p) => p.path)
      .filter((p) => !main.includes(p));
    expect(more).toEqual(expect.arrayContaining(['branding.appName', 'branding.tagline']));
    expect(more).not.toContain('branding.brandName');
  });
});

describe('step contents', () => {
  it('shows exactly the fields of each step', () => {
    const main = (id: KfStepId) => mainOfStep(catalog, id).map((p) => p.path);
    expect(main('brand')).toEqual([
      'branding.logo',
      'branding.brandName',
      'branding.layout',
      'localization.languages',
      'localization.defaultLanguage',
    ]);
    expect(main('welcome')).toEqual(['userScreens.welcome.title', 'userScreens.welcome.mediaMode', 'userScreens.welcome.media']);
    expect(main('menu')).toEqual(['userScreens.menu.sloganPrimary', 'userScreens.menu.showCalories']);
    expect(main('payment')).toEqual([
      'receipts.documentType',
      'receipts.seller.vatNumber',
      'receipts.seller.crNumber',
      'receipts.seller.name',
      'receipts.seller.address',
      'receipts.showLogo',
    ]);
  });

  it('puts every setting in a step, in All settings, or among the hidden ones', () => {
    const allSettings = IN_ALL_SETTINGS;
    const nowhere = catalog.properties
      .filter((p) => !inStepMain(catalog, p.path) && !allSettings.has(p.path) && !isHiddenSetting(p))
      .map((p) => p.path);
    expect(nowhere).toEqual([]);
  });

  it('knows which settings a step edits', () => {
    expect(inStepMain(catalog, 'branding.brandName')).toBe(true);
    expect(inStepMain(catalog, 'branding.brandName.ar')).toBe(true);
    expect(inStepMain(catalog, 'branding.colors.textMuted')).toBe(true);
    expect(inStepMain(catalog, 'branding.appName')).toBe(false);
    expect(inStepMain(catalog, 'userScreens.welcome.subtitle')).toBe(false);
    expect(inStepMain(catalog, 'kioskBehavior.idleSeconds')).toBe(false);
    expect(inStepMain(catalog, 'hardware.printer.enabled')).toBe(true);
    expect(inStepMain(catalog, 'hardware.printer.adapter')).toBe(false);
  });

  it('shows the seller only on a tax invoice, and keeps the values either way', () => {
    const name = catalog.properties.find((p) => p.path === 'receipts.seller.name')!;
    const draft = { receipts: { documentType: 'order-receipt', seller: { name: { ar: 'مطعم', en: 'Diner' } } } };
    expect(shownInStep(draft, name)).toBe(false);
    draft.receipts.documentType = 'simplified-tax-invoice';
    expect(shownInStep(draft, name)).toBe(true);
    expect(draft.receipts.seller.name).toEqual({ ar: 'مطعم', en: 'Diner' });
  });

  it('hides the VAT number, CR, seller name and address on an order receipt, and shows them on a tax invoice', () => {
    const tax = ['receipts.seller.vatNumber', 'receipts.seller.crNumber', 'receipts.seller.name', 'receipts.seller.address'].map((path) =>
      catalog.properties.find((p) => p.path === path)!,
    );
    const shown = (documentType: string) => tax.map((p) => shownInStep({ receipts: { documentType } }, p));
    expect(shown('order-receipt')).toEqual([false, false, false, false]);
    expect(shown('simplified-tax-invoice')).toEqual([true, true, true, true]);
    expect(isTaxInvoiceOnly('receipts.showLogo')).toBe(false);
  });

  it('keeps the order-type cards hidden until the catalog has them', () => expect(CATALOG_LATER).toBe(false));
});

describe('the tax invoice warning', () => {
  it('sits under each missing seller field, not on the group', () => {
    const draft = {
      receipts: {
        documentType: 'simplified-tax-invoice',
        seller: { name: { ar: 'مطعم', en: '' }, address: { ar: '', en: '' }, vatNumber: '' },
      },
    } as unknown as KfObject;
    const paths = validateDesign(catalog, draft, new Map())
      .filter((i) => i.code === 'invoiceDetails')
      .map((i) => i.path);
    expect(paths).toEqual(['receipts.seller.address', 'receipts.seller.vatNumber']);
  });
});

describe('an order receipt', () => {
  it('gets no VAT or invoice issue, even with a bad VAT number', () => {
    const draft = {
      receipts: { documentType: 'order-receipt', seller: { name: { ar: '', en: '' }, address: { ar: '', en: '' }, vatNumber: '12345' } },
    } as unknown as KfObject;
    const codes = validateDesign(catalog, draft, new Map()).map((i) => i.code);
    expect(codes).not.toContain('vat');
    expect(codes).not.toContain('invoiceDetails');
    expect(codes).not.toContain('receipt');
  });
  it('still gets the VAT check on a tax invoice', () => {
    const draft = { receipts: { documentType: 'simplified-tax-invoice', seller: { vatNumber: '12345' } } } as unknown as KfObject;
    expect(validateDesign(catalog, draft, new Map()).map((i) => i.code)).toContain('vat');
  });
});

describe('isSaudiVat', () => {
  it('takes 15 digits starting and ending with 3', () => expect(isSaudiVat('310123456700003')).toBe(true));
  it.each([['31012345670003'], ['210123456700003'], ['310123456700002'], ['31012345670000A'], [''], [null]])('refuses %j', (v) =>
    expect(isSaudiVat(v)).toBe(false),
  );
  it('is the rule the validator uses', () => {
    const issues = validateDesign(
      catalog,
      normalize(catalog, { receipts: { seller: { vatNumber: '210123456700003' } } }, 'demo'),
      new Map(),
    );
    expect(issues.some((i) => i.code === 'vat')).toBe(true);
  });
});

describe('guided steppers', () => {
  it('count seconds, as the words they show say', () => {
    const ints = STEPS.flatMap((st) => propsOfStep(catalog, st.id)).filter((p) => p.type === 'int');
    expect(ints.length).toBeGreaterThan(0);
    for (const p of ints) expect(p.path).toMatch(/Seconds$/);
  });
});

describe('stepOfPath', () => {
  it.each([
    ['branding.appName', 'brand'],
    ['localization.languages', 'brand'],
    ['branding.colors.primary', 'colors'],
    ['branding.advancedColors.primaryDeep', 'colors'],
    ['branding.fonts.latin', null],
    ['userScreens.welcome.title', 'welcome'],
    ['userScreens.menu.bandSeconds', 'menu'],
    ['userScreens.payment.title', 'payment'],
    ['receipts.documentType', 'payment'],
    ['hardware.printer.enabled', 'device'],
    ['hardware.payment.provider', 'device'],
    ['ledStates.signals.ready', 'staff'],
    ['kioskBehavior.idleSeconds', 'staff'],
    ['kioskBehavior.idleSeconds', 'staff'],
  ])('%s is in %s', (path, place) => {
    expect(stepOfPath(catalog, path)).toBe(place);
  });

  it('follows an issue path to the setting it belongs to', () => {
    expect(stepOfPath(catalog, 'branding.appName.ar')).toBe('brand');
    expect(stepOfPath(catalog, 'receipts.seller')).toBe('payment');
  });

  it('gives null for an unknown path', () => {
    expect(stepOfPath(catalog, 'no.such.setting')).toBeNull();
  });
});

describe('issuesByStep', () => {
  it('groups by step, keeps staff apart and leaves out unknown paths', () => {
    const a = issue('branding.appName.ar', 'error');
    const b = issue('branding.brandName', 'warning');
    const c = issue('kioskBehavior.idleSeconds', 'error');
    const map = issuesByStep(catalog, [a, b, c, issue('no.such.setting', 'error')]);
    expect(map.get('brand')).toEqual([a, b]);
    expect(map.get('staff')).toEqual([c]);
    expect([...map.keys()]).toEqual(['brand', 'staff']);
  });
});

describe('stepStatuses', () => {
  it('gives every step its mark', () => {
    const marks = stepStatuses(
      catalog,
      [issue('branding.appName', 'error'), issue('userScreens.menu.bandSeconds', 'warning')],
      new Set<KfStepId>(['colors']),
    );
    expect(marks).toEqual({
      brand: 'error',
      colors: 'done',
      welcome: 'todo',
      menu: 'warning',
      payment: 'todo',
      device: 'todo',
      review: 'error',
    });
  });
});

describe('stepDot', () => {
  it('shows the state of a closed step', () => {
    expect(stepDot('brand', 'error', false)).toBe('error');
    expect(stepDot('brand', 'warning', false)).toBe('warning');
    expect(stepDot('brand', 'done', false)).toBe('done');
    expect(stepDot('brand', 'todo', false)).toBe('number');
  });

  it('keeps a problem on the open step, but its number when it is fine', () => {
    expect(stepDot('brand', 'error', true)).toBe('error');
    expect(stepDot('brand', 'done', true)).toBe('number');
  });

  it('always shows the number on review', () => {
    expect(stepDot('review', 'error', false)).toBe('number');
    expect(stepDot('review', 'done', false)).toBe('number');
  });
});

describe('stepAria', () => {
  it('says the state in the language of the page', () => {
    const label = { ar: 'الترحيب', en: 'Welcome' };
    expect(stepAria(label, 'error', true)).toBe('الترحيب: فيها خطأ');
    expect(stepAria(label, 'warning', false)).toBe('Welcome: has a warning');
    expect(stepAria(label, 'done', false)).toBe('Welcome: done');
    expect(stepAria(label, 'todo', true)).toBe('الترحيب: لم تكتمل');
  });
});

describe('okSteps', () => {
  it('lists the steps with no issues, never Review', () => {
    const ids = okSteps(catalog, [issue('branding.appName', 'error'), issue('receipts.seller', 'warning')]).map((s) => s.id);
    expect(ids).toEqual(['colors', 'welcome', 'menu', 'device']);
  });

  it('takes no step away for a staff setting or an unknown path', () => {
    const ids = okSteps(catalog, [issue('kioskBehavior.idleSeconds', 'error'), issue('no.such.setting', 'error')]).map((s) => s.id);
    expect(ids).toEqual(['brand', 'colors', 'welcome', 'menu', 'payment', 'device']);
  });
});

describe('hiddenErrorSides', () => {
  const item = (left: number, error = true) => ({ left, right: left + 80, error });

  it('says nothing when the errors are in sight', () => {
    expect(hiddenErrorSides([item(10), item(100)], 0, 400)).toEqual({ left: false, right: false });
  });

  it('finds an error scrolled off either side', () => {
    expect(hiddenErrorSides([item(-90)], 0, 400)).toEqual({ left: true, right: false });
    expect(hiddenErrorSides([item(390)], 0, 400)).toEqual({ left: false, right: true });
    expect(hiddenErrorSides([item(-90), item(500)], 0, 400)).toEqual({ left: true, right: true });
  });

  it('counts a half-hidden step as hidden', () => {
    expect(hiddenErrorSides([item(-40)], 0, 400).left).toBe(true);
    expect(hiddenErrorSides([item(360)], 0, 400).right).toBe(true);
  });

  it('ignores steps without an error', () => {
    expect(hiddenErrorSides([item(-90, false), item(500, false)], 0, 400)).toEqual({ left: false, right: false });
  });

  it('works on an offset bar, as physical sides in either direction', () => {
    expect(hiddenErrorSides([item(700)], 100, 500)).toEqual({ left: false, right: true });
  });
});

describe('short labels', () => {
  it('names every step in both languages', () => {
    expect(STEPS.filter((s) => !s.short.ar || !s.short.en)).toEqual([]);
  });
});

describe('parseVisited', () => {
  it('reads the steps in order', () => {
    expect(parseVisited('["menu","brand"]')).toEqual(['brand', 'menu']);
  });

  it('drops a step that no longer exists', () => {
    expect(parseVisited('["fonts","brand"]')).toEqual(['brand']);
  });

  it('ignores what is not a step', () => {
    expect(parseVisited('["brand","nope",3]')).toEqual(['brand']);
  });

  it('survives nothing stored, broken text and the wrong shape', () => {
    expect(parseVisited(null)).toEqual([]);
    expect(parseVisited('{oops')).toEqual([]);
    expect(parseVisited('{"a":1}')).toEqual([]);
  });
});

describe('stepStatus', () => {
  const error = issue('branding.appName', 'error');
  const warning = issue('branding.brandName', 'warning');
  const staffError = issue('kioskBehavior.idleSeconds', 'error');

  it('lets an error beat a warning', () => {
    expect(stepStatus(catalog, [warning, error], 'brand', true)).toBe('error');
  });

  it('shows a warning alone', () => {
    expect(stepStatus(catalog, [warning], 'brand', true)).toBe('warning');
  });

  it("ignores another step's issues", () => {
    expect(stepStatus(catalog, [error], 'welcome', true)).toBe('done');
  });

  it('is done or todo by visited when clean', () => {
    expect(stepStatus(catalog, [], 'brand', true)).toBe('done');
    expect(stepStatus(catalog, [], 'brand', false)).toBe('todo');
  });

  it('shows errors from any step on review, staff settings included', () => {
    expect(stepStatus(catalog, [error], 'review', false)).toBe('error');
    expect(stepStatus(catalog, [staffError], 'review', false)).toBe('error');
  });

  it('does not mark review for warnings', () => {
    expect(stepStatus(catalog, [warning], 'review', true)).toBe('done');
  });
});

describe('isTaxInvoice', () => {
  it('is true only for the simplified tax invoice', () => {
    expect(isTaxInvoice({ receipts: { documentType: 'simplified-tax-invoice' } })).toBe(true);
    expect(isTaxInvoice({ receipts: { documentType: 'order-receipt' } })).toBe(false);
    expect(isTaxInvoice({})).toBe(false);
  });
});

describe("the phone's steps sheet", () => {
  const statuses: Record<KfStepId, 'error' | 'warning' | 'done' | 'todo'> = {
    brand: 'done',
    colors: 'done',
    welcome: 'todo',
    menu: 'warning',
    payment: 'error',
    device: 'done',
    review: 'done',
  };
  const rows = stepSheetRows(statuses, 'colors');
  const row = (id: KfStepId) => rows.find((r) => r.step.id === id)!;

  it('lists the seven steps in order, numbered from 1', () => {
    expect(rows.map((r) => r.step.id)).toEqual(STEPS.map((s) => s.id));
    expect(rows.map((r) => r.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('says "You are here" on the open step, and only there', () => {
    expect(rows.filter((r) => r.state === 'here').map((r) => r.step.id)).toEqual(['colors']);
    expect(stepSheetText(row('colors'), false)).toBe('You are here');
    expect(stepSheetText(row('colors'), true)).toBe('أنت هنا');
  });

  it('gives every other step its status line', () => {
    expect([row('brand').state, stepSheetText(row('brand'), false)]).toEqual(['done', 'Done']);
    expect([row('welcome').state, stepSheetText(row('welcome'), false)]).toEqual(['todo', 'Not done yet']);
    expect([row('menu').state, row('menu').problem, stepSheetText(row('menu'), false)]).toEqual(['warning', 'warning', 'Check this step']);
    expect([row('payment').state, row('payment').problem, stepSheetText(row('payment'), false)]).toEqual([
      'error',
      'error',
      'Has an error',
    ]);
  });

  it('keeps a problem on the open step in its line', () => {
    const open = stepSheetRows(statuses, 'payment').find((r) => r.step.id === 'payment')!;
    expect(open.state).toBe('here');
    expect(stepSheetText(open, false)).toBe('You are here · Has an error');
  });

  it('marks the dots as the steps bar does (Review always its number)', () => {
    expect(rows.map((r) => r.dot)).toEqual(['done', 'number', 'number', 'warning', 'error', 'done', 'number']);
    for (const r of rows) expect(r.dot).toBe(stepDot(r.step.id, statuses[r.step.id], r.step.id === 'colors'));
  });

  it('treats a step with no status yet as not done (before the first check)', () => {
    expect(stepSheetRows(null, 'brand').map((r) => r.state)).toEqual(['here', 'todo', 'todo', 'todo', 'todo', 'todo', 'todo']);
    expect(stepSheetRows(null, 'brand').every((r) => r.problem === null)).toBe(true);
  });
});
