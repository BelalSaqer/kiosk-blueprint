import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ALL_PAGES,
  DERIVED_GROUPS,
  TILE_LONG,
  allPageOf,
  guidedPickable,
  guidedTap,
  pageOfStep,
  pageSections,
  tapMovedText,
  tileOrder,
} from './all-settings';
import { KfCatalog } from './models';
import { isRadioCards } from './fields';
import { HIDDEN_GROUPS } from './steps';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;
const groupOf = (p: { section: string; group: string }) => `${p.section}.${p.group}`;

describe('ALL_PAGES', () => {
  it('has nine pages, customer first', () => {
    expect(ALL_PAGES.map((p) => `${p.group}:${p.id}`)).toEqual([
      'customer:brand',
      'customer:colors',
      'customer:welcome',
      'customer:menu',
      'customer:payment',
      'staff:devices',
      'staff:light',
      'staff:behaviour',
      'staff:supervisor',
    ]);
  });
  it('puts every setting but the hidden and derived ones on exactly one page', () => {
    for (const p of catalog.properties) {
      const g = groupOf(p);
      const pages = ALL_PAGES.filter((x) => x.groups.includes(g)).map((x) => x.id);
      if (HIDDEN_GROUPS.includes(g) || DERIVED_GROUPS.includes(g)) expect(pages, p.path).toEqual([]);
      else expect(pages, p.path).toHaveLength(1);
    }
  });
  it('names only groups the catalog has', () => {
    const known = new Set(catalog.properties.map(groupOf));
    for (const p of ALL_PAGES) for (const g of p.groups) expect(known.has(g), g).toBe(true);
  });
  it('keeps the advanced colours off every page, the colours page included', () => {
    for (const p of ALL_PAGES) expect(p.groups).not.toContain('userScreens.advancedColors');
    for (const s of pageSections(catalog, 'colors')) for (const pr of s.props) expect(pr.group).not.toBe('advancedColors');
  });
  it('has both languages for every label', () => {
    for (const p of ALL_PAGES) expect(!!(p.label.ar && p.label.en), p.id).toBe(true);
  });
});

describe('allPageOf', () => {
  it.each([
    ['branding.brandName', 'brand'],
    ['localization.languages', 'brand'],
    ['branding.colors.primary', 'colors'],
    ['branding.advancedColors.glow', 'colors'],
    ['userScreens.welcome.subtitle', 'welcome'],
    ['userScreens.cart.checkout', 'menu'],
    ['receipts.seller.phone', 'payment'],
    ['userScreens.confirmation.title', 'payment'],
    ['hardware.printer.adapter', 'devices'],
    ['ledStates.signals.ready', 'light'],
    ['kioskBehavior.idleSeconds', 'behaviour'],
    ['userScreens.idle.title', 'behaviour'],
    ['supervisorScreens.sections.log', 'supervisor'],
    ['receipts.seller', 'payment'],
    ['userScreens.welcome.title.ar', 'welcome'],
  ])('%s → %s', (path, page) => expect(allPageOf(catalog, path)).toBe(page));
  it('has no page for a font', () => expect(allPageOf(catalog, 'branding.fonts.latin')).toBeNull());
});

describe('pageSections', () => {
  it("lists each of a page's settings exactly once", () => {
    for (const page of ALL_PAGES) {
      const shown = pageSections(catalog, page.id).flatMap((s) => s.props.map((p) => p.path));
      const owned = catalog.properties.filter((p) => page.groups.includes(groupOf(p))).map((p) => p.path);
      expect(new Set(shown).size, page.id).toBe(shown.length);
      expect([...shown].sort(), page.id).toEqual([...owned].sort());
    }
  });
  it("starts the brand page with the step's fields, then «أسماء إضافية» and the languages", () => {
    const s = pageSections(catalog, 'brand');
    expect(s[0]).toMatchObject({ title: null });
    expect(s[0].props.map((p) => p.path)).toEqual(['branding.logo', 'branding.brandName', 'branding.layout']);
    expect(s.map((x) => x.title?.ar ?? null)).toEqual([null, 'أسماء إضافية', 'اللغات']);
  });
  it("titles the payment page's first card «الفاتورة المطبوعة»", () =>
    expect(pageSections(catalog, 'payment')[0].title?.ar).toBe('الفاتورة المطبوعة'));
  it("leaves the welcome page's cards untitled", () => {
    for (const x of pageSections(catalog, 'welcome')) expect(x.title).toBeNull();
  });
});

describe('the mode toggle', () => {
  it('opens the page a step continues', () => {
    expect(pageOfStep('welcome')).toBe('welcome');
    expect(pageOfStep('review')).toBe('brand');
  });
});

describe('a kiosk tap in the guided editor', () => {
  it.each([
    ['userScreens.welcome.title'],
    ['branding.brandName'],
    ['branding.colors.text'],
    ['branding.advancedColors.menuGround'],
    ['receipts.documentType'],
  ])('opens the step for %s', (p) => expect(guidedTap(catalog, p)).toBe('step'));
  it.each([
    ['branding.appName'],
    ['userScreens.welcome.subtitle'],
    ['hardware.printer.adapter'],
    ['ledStates.signals.ready'],
    ['kioskBehavior.tapSound'],
    ['supervisorScreens.staffButton'],
  ])('offers All settings for %s', (p) => expect(guidedTap(catalog, p)).toBe('all'));
  it.each([['branding.colors.success'], ['branding.fonts.latin'], ['no.such.setting']])('keeps %s still', (p) =>
    expect(guidedTap(catalog, p)).toBeNull(),
  );
  it('reacts whenever there is somewhere to go', () => {
    expect(guidedPickable(catalog, 'branding.appName')).toBe(true);
    expect(guidedPickable(catalog, 'branding.colors.success')).toBe(false);
  });
  it('words the bar', () => {
    expect(tapMovedText('اسم التطبيق', true)).toBe('«اسم التطبيق» في «كل الإعدادات».');
    expect(tapMovedText('App name', false)).toBe('"App name" is in All settings.');
  });
});

describe('the staff pages', () => {
  const paths = (id: Parameters<typeof pageSections>[1]) => pageSections(catalog, id).map((s) => s.props.map((p) => p.path));
  it('opens Devices with the six device switches, then the printer, then the other devices', () => {
    const s = pageSections(catalog, 'devices');
    expect(paths('devices')[0]).toEqual([
      'hardware.printer.enabled',
      'hardware.statusLed.enabled',
      'hardware.presenceSensor.enabled',
      'hardware.camera.enabled',
      'hardware.scanner.enabled',
      'hardware.payment.enabled',
    ]);
    expect(s[0].link).toBe('light');
    expect(paths('devices')[1]).toEqual([
      'hardware.printer.adapter',
      'hardware.printer.headDots',
      'hardware.printer.networkHost',
      'hardware.printer.autoPrint',
    ]);
    expect(paths('devices')[2].at(-1)).toBe('hardware.payment.provider');
  });
  it('has the payment device settings, card terminal A by default, the built-in reader on Android only', () => {
    const on = catalog.properties.find((p) => p.path === 'hardware.payment.enabled')!;
    const provider = catalog.properties.find((p) => p.path === 'hardware.payment.provider')!;
    expect([on.type, on.default, on.group]).toEqual(['bool', true, 'payment']);
    expect([provider.type, provider.default, provider.visibleWhen]).toEqual(['enum', 'terminal-a', 'hardware.payment.enabled=true']);
    expect(provider.options!.map((o) => [o.value, o.platforms])).toEqual([
      ['terminal-a', ['windows', 'android']],
      ['built-in-reader', ['android']],
    ]);
  });
  it('folds the light priority in a details block', () => {
    const s = pageSections(catalog, 'light');
    expect(s.at(-1)).toMatchObject({ details: true });
    expect(s.at(-1)!.props.map((p) => p.path)).toEqual(['ledStates.priority']);
    expect(s[0].props).toHaveLength(11);
  });
  it('draws the supervisor switches as tiles', () => {
    for (const s of pageSections(catalog, 'supervisor')) expect(s.tiles).toBe(true);
  });
  it('shows the printer connection as three radio cards', () => expect(isRadioCards('hardware.printer.adapter')).toBe(true));
});

describe('tileOrder', () => {
  const p = (path: string, ar: string) => ({ path, label: { ar, en: ar } }) as never;
  it('keeps short labels in order and moves the long ones after', () => {
    const list = [p('a', 'قصير'), p('b', 'عنوان طويل جداً يلف على سطرين'), p('c', 'زر السجل'), p('d', 'نص أطول من عشرين حرفاً بكثير')];
    expect(tileOrder(list).map((x: { path: string }) => x.path)).toEqual(['a', 'c', 'b', 'd']);
  });
  it('calls a label long above ' + TILE_LONG + ' characters', () => {
    expect(tileOrder([p('x', 'أ'.repeat(TILE_LONG + 1)), p('y', 'ب'.repeat(TILE_LONG))]).map((x: { path: string }) => x.path)).toEqual([
      'y',
      'x',
    ]);
  });
  it('puts «قسم الدفعات بانتظار الموظف» last among the supervisor sections', () => {
    const sec = pageSections(catalog, 'supervisor').find((s) => s.props.length > 2)!;
    expect(sec.props.at(-1)!.path).toBe('supervisorScreens.sections.cardPayments');
  });
});
