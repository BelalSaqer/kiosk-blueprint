// «كل الإعدادات»: the catalog's settings on nine pages, five for the customer
// and four for staff. Pure: the page and its cards come from here.

import { groupLabel, issueOwner } from './catalog';
import { KfCatalog, KfIssue, KfProperty, KfWords } from './models';
import { fourKeyOf } from './palettes';
import { guidedField } from './fields';
import { KfStepId, inStepMain, isHiddenSetting, mainOfStep, stepOfPath } from './steps';

export type KfAllPageId = 'brand' | 'colors' | 'welcome' | 'menu' | 'payment' | 'devices' | 'light' | 'behaviour' | 'supervisor';

export interface KfAllPage {
  id: KfAllPageId;
  group: 'customer' | 'staff';
  label: KfWords;
  /** Catalog groups, as "section.group". */
  groups: string[];
  /** The kiosk screen the preview opens on. */
  screen: string;
}

export const ALL_PAGES: KfAllPage[] = [
  {
    id: 'brand',
    group: 'customer',
    label: { ar: 'العلامة واللغات', en: 'Brand & languages' },
    groups: ['userScreens.brand', 'userScreens.languages'],
    screen: 'welcome',
  },
  { id: 'colors', group: 'customer', label: { ar: 'الألوان', en: 'Colours' }, groups: ['userScreens.colors'], screen: 'welcome' },
  {
    id: 'welcome',
    group: 'customer',
    label: { ar: 'شاشة الترحيب', en: 'Welcome screen' },
    groups: ['userScreens.welcome'],
    screen: 'welcome',
  },
  {
    id: 'menu',
    group: 'customer',
    label: { ar: 'المنيو والسلة', en: 'Menu & cart' },
    groups: ['userScreens.menu', 'userScreens.cart', 'userScreens.addOns', 'userScreens.customise'],
    screen: 'menu',
  },
  {
    id: 'payment',
    group: 'customer',
    label: { ar: 'الدفع والفاتورة', en: 'Payment & receipt' },
    groups: ['data.receipt', 'data.seller', 'userScreens.payment', 'userScreens.confirmation'],
    screen: 'receipt',
  },
  {
    id: 'devices',
    group: 'staff',
    label: { ar: 'الأجهزة', en: 'Devices' },
    groups: [
      'hardware.printer',
      'hardware.statusLed',
      'hardware.presenceSensor',
      'hardware.camera',
      'hardware.scanner',
      'hardware.payment',
    ],
    screen: 'statusLight',
  },
  {
    id: 'light',
    group: 'staff',
    label: { ar: 'ألوان ضوء الحالة', en: 'Status light colours' },
    groups: ['hardware.led'],
    screen: 'statusLight',
  },
  {
    id: 'behaviour',
    group: 'staff',
    label: { ar: 'السلوك والمهلات', en: 'Behaviour & timeouts' },
    groups: ['userScreens.behavior', 'userScreens.idle'],
    screen: 'idle',
  },
  {
    id: 'supervisor',
    group: 'staff',
    label: { ar: 'شاشات المشرف', en: 'Supervisor screens' },
    groups: ['supervisorScreens.access', 'supervisorScreens.diagnostics'],
    screen: 'diagnostics',
  },
];

/** Worked out from the four colours (since the four-colour step): no page edits them; a tap on one opens the colours. */
export const DERIVED_GROUPS: readonly string[] = ['userScreens.advancedColors'];

const groupOf = (p: KfProperty) => `${p.section}.${p.group}`;
export const allPage = (id: string | null | undefined): KfAllPage | undefined => ALL_PAGES.find((p) => p.id === id);

/** The page that edits a setting (or an issue's path); a derived colour opens the colours; a hidden one, none. */
export function allPageOf(catalog: KfCatalog, path: string): KfAllPageId | null {
  const owner = issueOwner(catalog, { path } as KfIssue);
  if (!owner || isHiddenSetting(owner)) return null;
  if (DERIVED_GROUPS.includes(groupOf(owner))) return 'colors';
  return ALL_PAGES.find((p) => p.groups.includes(groupOf(owner)))?.id ?? null;
}

/**
 * What a kiosk tap does in the guided editor: 'step' opens the step that shows the
 * setting; 'all' offers its All settings page; null: the part doesn't react
 * (a colour no row makes, a hidden or derived setting, or one with no page).
 */
export function guidedTap(catalog: KfCatalog, path: string): 'step' | 'all' | null {
  const owner = issueOwner(catalog, { path } as KfIssue);
  if (!owner) return null;
  if (stepOfPath(catalog, owner.path) === 'colors' && fourKeyOf(owner.path) === null) return null;
  if (inStepMain(catalog, owner.path)) return 'step';
  if (isHiddenSetting(owner) || DERIVED_GROUPS.includes(groupOf(owner))) return null;
  return allPageOf(catalog, owner.path) ? 'all' : null;
}
export const guidedPickable = (catalog: KfCatalog, path: string): boolean => guidedTap(catalog, path) !== null;

/** The bar a guided tap on an All settings part shows. */
export function tapMovedText(label: string, arabic: boolean): string {
  return arabic ? `«${label}» في «كل الإعدادات».` : `"${label}" is in All settings.`;
}

/** The All settings page a guided step continues (the mode toggle keeps your place). */
const PAGE_STEP: Partial<Record<KfAllPageId, KfStepId>> = {
  brand: 'brand',
  colors: 'colors',
  welcome: 'welcome',
  menu: 'menu',
  payment: 'payment',
  devices: 'device',
};
export const pageOfStep = (id: KfStepId): KfAllPageId =>
  (Object.entries(PAGE_STEP).find(([, s]) => s === id)?.[0] as KfAllPageId) ?? 'brand';

/** Card titles where the pictures name them otherwise; null: the fields stand without a card title. */
const MAIN_TITLE: Partial<Record<KfAllPageId, KfWords>> = { payment: { ar: 'الفاتورة المطبوعة', en: 'The printed receipt' } };
const REST_TITLE: Record<string, KfWords | null> = {
  'userScreens.brand': { ar: 'أسماء إضافية', en: 'More names' },
  'userScreens.welcome': null,
  'userScreens.menu': null,
  'data.receipt': { ar: 'نصوص الفاتورة', en: 'Receipt texts' },
  'userScreens.behavior': null,
};

/** A tile label longer than this (Arabic characters) wraps at the tile width: such tiles go last. */
export const TILE_LONG = 20;
/** Switch tiles: the short labels first, then the long ones, each in catalog order (rows stay even). */
export function tileOrder(props: readonly KfProperty[]): KfProperty[] {
  const long = (p: KfProperty) => (guidedField(p.path)?.label ?? p.label).ar.length > TILE_LONG;
  return [...props.filter((p) => !long(p)), ...props.filter(long)];
}

/** The staff pages that are laid out as their pictures show, not group by group. */
function staffSections(catalog: KfCatalog, id: KfAllPageId): KfAllSection[] | null {
  const at = (paths: string[]) => paths.flatMap((x) => catalog.properties.filter((p) => p.path === x));
  const inGroup = (g: string) => catalog.properties.filter((p) => groupOf(p) === g);
  if (id === 'devices') {
    const switches = at([
      'hardware.printer.enabled',
      'hardware.statusLed.enabled',
      'hardware.presenceSensor.enabled',
      'hardware.camera.enabled',
      'hardware.scanner.enabled',
      'hardware.payment.enabled',
    ]);
    const printer = inGroup('hardware.printer').filter((p) => !switches.includes(p));
    const others = ['hardware.statusLed', 'hardware.presenceSensor', 'hardware.camera', 'hardware.scanner', 'hardware.payment']
      .flatMap(inGroup)
      .filter((p) => !switches.includes(p));
    return [
      {
        title: { ar: 'الأجهزة الموصولة', en: 'Connected devices' },
        hint: { ar: 'الأجهزة المتصلة بالكشك', en: 'The devices connected to the kiosk' },
        props: switches,
        link: 'light',
      },
      { title: { ar: 'طابعة الفواتير', en: 'Receipt printer' }, props: printer },
      { title: { ar: 'أجهزة أخرى', en: 'Other devices' }, props: others },
    ];
  }
  if (id === 'light') {
    const all = inGroup('hardware.led');
    const priority = all.filter((p) => p.type === 'ledPriority');
    return [
      { title: null, props: all.filter((p) => !priority.includes(p)) },
      { title: { ar: 'الأولوية عند اجتماع حالتين', en: 'Which state wins when two happen at once' }, props: priority, details: true },
    ];
  }
  return null;
}

export interface KfAllSection {
  title: KfWords | null;
  props: KfProperty[];
  /** A line under the section's title. */
  hint?: KfWords;
  /** Switch tiles, two per row. */
  tiles?: true;
  /** Folded in a details block. */
  details?: true;
  /** A row at the end of the card that opens another page. */
  link?: KfAllPageId;
}

/**
 * A page's cards: first the fields its guided step shows, in the step's order;
 * then the rest of each group, in catalog order, under the group's name.
 */
/** Shown in their guided step, but kept in their own card here (the Brand page's «اللغات»). */
const OWN_CARD: ReadonlySet<string> = new Set(['localization.languages', 'localization.defaultLanguage']);

export function pageSections(catalog: KfCatalog, id: KfAllPageId): KfAllSection[] {
  const page = allPage(id);
  if (!page) return [];
  const staff = staffSections(catalog, id);
  if (staff) return staff;
  const step = PAGE_STEP[id];
  const main = step && id !== 'colors' ? mainOfStep(catalog, step).filter((p) => !OWN_CARD.has(p.path)) : [];
  const out: KfAllSection[] = main.length ? [{ title: MAIN_TITLE[id] ?? null, props: main }] : [];
  const taken = new Set(main.map((p) => p.path));
  for (const g of page.groups) {
    const props = catalog.properties.filter((p) => groupOf(p) === g && !taken.has(p.path));
    if (!props.length) continue;
    const [section, group] = g.split('.');
    const title = g in REST_TITLE ? REST_TITLE[g] : groupLabel(section, group);
    out.push(
      id === 'supervisor'
        ? { title: title ? { ar: title.ar, en: title.en } : null, props: tileOrder(props), tiles: true }
        : { title: title ? { ar: title.ar, en: title.en } : null, props },
    );
  }
  return out;
}
