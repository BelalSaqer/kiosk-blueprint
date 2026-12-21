import { isVisible, issueOwner } from './catalog';
import { KfCatalog, KfIssue, KfProperty, KfWords } from './models';
import { wantsTaxInvoice } from './receipt-kind';

// ── The guided editor's steps ──────────────────────────────────────────────

export type KfStepId = 'brand' | 'colors' | 'welcome' | 'menu' | 'payment' | 'device' | 'review';

export type KfStepStatus = 'error' | 'warning' | 'done' | 'todo';

export interface KfStep {
  id: KfStepId;
  label: KfWords;
  /** The name on a narrow steps bar. */
  short: KfWords;
  /** The title heading the step. */
  title: KfWords;
  /** Catalog groups, as "section.group". */
  groups: readonly string[];
  /** The screen the simulator opens for the step. */
  screen: string;
  /** The settings shown first, in this order (every required one); the rest go behind "more". Without it, all of the step's. */
  main?: readonly string[];
}

export const STEPS: readonly KfStep[] = [
  {
    id: 'brand',
    label: { ar: 'العلامة', en: 'Brand' },
    short: { ar: 'العلامة', en: 'Brand' },
    screen: 'welcome',
    title: { ar: 'الشعار والاسم', en: 'Logo and name' },
    groups: ['userScreens.brand', 'userScreens.languages'],
    main: ['branding.logo', 'branding.brandName', 'branding.layout', 'localization.languages', 'localization.defaultLanguage'],
  },
  {
    id: 'colors',
    label: { ar: 'الألوان', en: 'Colours' },
    short: { ar: 'الألوان', en: 'Colours' },
    screen: 'welcome',
    title: { ar: 'ألوان الكشك', en: 'Kiosk colours' },
    // The shades belong to this step (their issues mark it) but are never shown: they are worked out from the four colours.
    groups: ['userScreens.colors', 'userScreens.advancedColors'],
  },
  {
    id: 'welcome',
    label: { ar: 'الترحيب', en: 'Welcome' },
    short: { ar: 'الترحيب', en: 'Welcome' },
    screen: 'welcome',
    title: { ar: 'شاشة الترحيب', en: 'Welcome screen' },
    groups: ['userScreens.welcome'],
    main: ['userScreens.welcome.title', 'userScreens.welcome.mediaMode', 'userScreens.welcome.media'],
  },
  {
    id: 'menu',
    label: { ar: 'المنيو', en: 'Menu' },
    short: { ar: 'المنيو', en: 'Menu' },
    screen: 'menu',
    title: { ar: 'قائمة الطعام', en: 'Menu' },
    groups: ['userScreens.menu', 'userScreens.cart', 'userScreens.addOns', 'userScreens.customise'],
    main: ['userScreens.menu.sloganPrimary', 'userScreens.menu.showCalories'],
  },
  {
    id: 'payment',
    label: { ar: 'الدفع والفاتورة', en: 'Payment & receipt' },
    short: { ar: 'الدفع', en: 'Payment' },
    screen: 'payment',
    title: { ar: 'الفاتورة', en: 'Receipt' },
    groups: ['userScreens.payment', 'userScreens.confirmation', 'data.receipt', 'data.seller'],
    main: [
      'receipts.documentType',
      'receipts.seller.vatNumber',
      'receipts.seller.crNumber',
      'receipts.seller.name',
      'receipts.seller.address',
      'receipts.showLogo',
    ],
  },
  // The kiosk's own parts, each a saved setting; their other settings stay in All settings › Devices.
  {
    id: 'device',
    label: { ar: 'جهاز الكشك', en: 'Kiosk device' },
    short: { ar: 'الجهاز', en: 'Device' },
    screen: 'welcome',
    title: { ar: 'جهاز الكشك', en: 'Kiosk device' },
    groups: [
      'hardware.printer',
      'hardware.statusLed',
      'hardware.presenceSensor',
      'hardware.camera',
      'hardware.scanner',
      'hardware.payment',
    ],
    main: [
      'hardware.presenceSensor.enabled',
      'hardware.camera.enabled',
      'hardware.statusLed.enabled',
      'hardware.printer.enabled',
      'hardware.printer.autoPrint',
      'hardware.scanner.enabled',
      'hardware.payment.enabled',
      'hardware.payment.provider',
    ],
  },
  {
    id: 'review',
    label: { ar: 'مراجعة ونشر', en: 'Review & publish' },
    short: { ar: 'المراجعة', en: 'Review' },
    screen: 'welcome',
    title: { ar: 'المراجعة والنشر', en: 'Review and publish' },
    groups: [],
  },
];

/** Not offered in the editor; the values stay in saved designs and the kiosk still uses them. */
export const HIDDEN_GROUPS: readonly string[] = ['userScreens.fonts'];
/**
 * Single settings not offered either. The delivery card's line: the kiosk takes only dine-in
 * and take-away orders, so no screen shows it. It stays in the catalog and in saved designs,
 * ready for a delivery order.
 */
export const HIDDEN_SETTINGS: readonly string[] = ['userScreens.welcome.deliveryLine'];

/** Settings shown only in "All settings"; "section.*" takes a whole section. */
const STAFF_GROUPS: readonly string[] = ['userScreens.behavior', 'userScreens.idle', 'supervisorScreens.*', 'hardware.*'];

// The order-type cards the screens show have no catalog setting yet:
// until the catalog has one, they stay hidden and write nothing to the design.
export const CATALOG_LATER = false;

// The editor a design opens in, one switch for the whole designer.
export const DEFAULT_MODE: 'guided' | 'all' = 'guided';

/** Whether a setting's group is one of these ("section.group" or "section.*"). */
function inGroups(p: KfProperty, groups: readonly string[]): boolean {
  const key = `${p.section}.${p.group}`;
  return groups.some((g) => g === key || (g.endsWith('.*') && key.startsWith(g.slice(0, -1))));
}

/** Whether a setting is one BC never shows. */
export function isHiddenSetting(p: KfProperty): boolean {
  return inGroups(p, HIDDEN_GROUPS) || HIDDEN_SETTINGS.includes(p.path);
}

function stepById(id: KfStepId): KfStep {
  return STEPS.find((s) => s.id === id)!;
}

/** A step's settings in catalog order, its texts included. */
export function propsOfStep(catalog: KfCatalog, stepId: KfStepId): KfProperty[] {
  return catalog.properties.filter((p) => inGroups(p, stepById(stepId).groups) && !isHiddenSetting(p));
}

/** The settings a step shows first. */
export function mainOfStep(catalog: KfCatalog, stepId: KfStepId): KfProperty[] {
  const props = propsOfStep(catalog, stepId);
  const main = stepById(stepId).main;
  return main ? main.flatMap((path) => props.filter((p) => p.path === path)) : props;
}

/** Where a setting lives: its step, 'staff', or null. */
function placeOf(p: KfProperty): KfStepId | 'staff' | null {
  if (isHiddenSetting(p)) return null;
  const step = STEPS.find((s) => inGroups(p, s.groups));
  return step ? step.id : inGroups(p, STAFF_GROUPS) ? 'staff' : null;
}

/** Where a setting's or an issue's path lives: its step, 'staff', or null. */
export function stepOfPath(catalog: KfCatalog, path: string): KfStepId | 'staff' | null {
  const owner = issueOwner(catalog, { path } as KfIssue);
  return owner ? placeOf(owner) : null;
}

/** A step's mark. Errors beat warnings; review shows the errors of the whole design, staff settings included. */
export function stepStatus(catalog: KfCatalog, issues: readonly KfIssue[], stepId: KfStepId, visited: boolean): KfStepStatus {
  const review = stepId === 'review';
  const own = review ? issues : issues.filter((i) => stepOfPath(catalog, i.path) === stepId);
  if (own.some((i) => i.severity === 'error')) return 'error';
  if (!review && own.length) return 'warning';
  return visited ? 'done' : 'todo';
}

/** Which physical sides of a scrolling bar have an error item out of sight, given each item's edges and the bar's. */
export function hiddenErrorSides(
  items: readonly { left: number; right: number; error: boolean }[],
  viewLeft: number,
  viewRight: number,
): { left: boolean; right: boolean } {
  const errors = items.filter((i) => i.error);
  return { left: errors.some((i) => i.left < viewLeft - 1), right: errors.some((i) => i.right > viewRight + 1) };
}

/** The tax details belong to a tax invoice: an order receipt doesn't show them (their values are kept). */
const TAX_INVOICE_ONLY = ['receipts.seller.vatNumber', 'receipts.seller.crNumber', 'receipts.seller.name', 'receipts.seller.address'];

/** Whether a setting is shown only for a simplified tax invoice. */
export function isTaxInvoiceOnly(path: string): boolean {
  return TAX_INVOICE_ONLY.includes(path);
}

/** Whether a step shows a setting now, as the design stands. */
export function shownInStep(draft: unknown, p: KfProperty): boolean {
  if (isTaxInvoiceOnly(p.path) && !wantsTaxInvoice(draft)) return false;
  return isVisible(draft, p);
}

/** Whether a setting (or an issue's path) is edited in a guided step; otherwise it is in "All settings". */
export function inStepMain(catalog: KfCatalog, path: string): boolean {
  const owner = issueOwner(catalog, { path } as KfIssue);
  if (!owner) return false;
  const place = placeOf(owner);
  if (!place || place === 'staff') return false;
  const main = stepById(place).main;
  return !main || main.includes(owner.path);
}

/** The issues by where they live: a step or 'staff'; an issue of an unknown path is left out. */
export function issuesByStep(catalog: KfCatalog, issues: readonly KfIssue[]): Map<KfStepId | 'staff', KfIssue[]> {
  const out = new Map<KfStepId | 'staff', KfIssue[]>();
  for (const i of issues) {
    const place = stepOfPath(catalog, i.path);
    if (place) out.set(place, [...(out.get(place) ?? []), i]);
  }
  return out;
}

/** Every step's mark. */
export function stepStatuses(
  catalog: KfCatalog,
  issues: readonly KfIssue[],
  visited: ReadonlySet<KfStepId>,
): Record<KfStepId, KfStepStatus> {
  return Object.fromEntries(STEPS.map((s) => [s.id, stepStatus(catalog, issues, s.id, visited.has(s.id))])) as Record<
    KfStepId,
    KfStepStatus
  >;
}

/** What a step's dot shows. Review always shows its number; so does the open step when nothing is wrong. */
export function stepDot(stepId: KfStepId, status: KfStepStatus, open: boolean): 'error' | 'warning' | 'done' | 'number' {
  if (stepId === 'review' || status === 'todo' || (status === 'done' && open)) return 'number';
  return status;
}

/** A step's name with its state, for screen readers. */
export function stepAria(label: KfWords, status: KfStepStatus, arabic: boolean): string {
  const state = {
    error: { ar: 'فيها خطأ', en: 'has an error' },
    warning: { ar: 'فيها تنبيه', en: 'has a warning' },
    done: { ar: 'تمّت', en: 'done' },
    todo: { ar: 'لم تكتمل', en: 'not done yet' },
  }[status];
  return arabic ? `${label.ar}: ${state.ar}` : `${label.en}: ${state.en}`;
}

/** A row of the phone's steps sheet: what it says under the step's name. */
export type KfSheetState = 'here' | 'error' | 'warning' | 'done' | 'todo';

export interface KfSheetRow {
  step: KfStep;
  /** 1-based, as the sheet numbers the steps. */
  n: number;
  /** The open step says "You are here"; the others their status. */
  state: KfSheetState;
  /** A problem in the step, also on the open one (its status line adds it). */
  problem: 'error' | 'warning' | null;
  /** The dot, as on the steps bar. */
  dot: ReturnType<typeof stepDot>;
}

/** The phone's steps sheet: every step, its dot and its status line (the steps bar's marks, one per row). */
export function stepSheetRows(statuses: Partial<Record<KfStepId, KfStepStatus>> | null | undefined, current: KfStepId): KfSheetRow[] {
  return STEPS.map((step, i) => {
    const status = statuses?.[step.id] ?? 'todo';
    const open = step.id === current;
    const problem = status === 'error' || status === 'warning' ? status : null;
    return { step, n: i + 1, state: open ? 'here' : status, problem, dot: stepDot(step.id, status, open) };
  });
}

/** The status line under a step in the phone's sheet. */
export function stepSheetText(row: KfSheetRow, arabic: boolean): string {
  const t = (ar: string, en: string) => (arabic ? ar : en);
  const problem = row.problem === 'error' ? t('فيها خطأ', 'Has an error') : row.problem === 'warning' ? t('راجعها', 'Check this step') : '';
  if (row.state === 'here') return problem ? `${t('أنت هنا', 'You are here')} · ${problem}` : t('أنت هنا', 'You are here');
  if (problem) return problem;
  return row.state === 'done' ? t('تمّت', 'Done') : t('لم تكتمل بعد', 'Not done yet');
}

/** The steps with nothing to report, for Review's ✓ rows. */
export function okSteps(catalog: KfCatalog, issues: readonly KfIssue[]): KfStep[] {
  const places = new Set(issues.map((i) => stepOfPath(catalog, i.path)));
  return STEPS.filter((s) => s.id !== 'review' && !places.has(s.id));
}

/** The steps kept in a stored text; anything else in it is ignored. */
export function parseVisited(stored: string | null): KfStepId[] {
  try {
    const list: unknown = JSON.parse(stored ?? '[]');
    return Array.isArray(list) ? STEPS.map((s) => s.id).filter((id) => list.includes(id)) : [];
  } catch {
    return [];
  }
}
