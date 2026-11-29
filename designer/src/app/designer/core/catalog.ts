import { KfCatalog, KfIssue, KfJson, KfObject, KfProperty, KfSection, KfWords } from './models';

// ── Dotted paths in a configuration ────────────────────────────────────────

/** The value at "a.b.c", or undefined. */
export function getPath(root: unknown, path: string): KfJson | undefined {
  let node: unknown = root;
  for (const part of path.split('.')) {
    if (node === null || typeof node !== 'object' || Array.isArray(node)) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node as KfJson | undefined;
}

/** Sets "a.b.c", making the objects on the way; undefined removes it. */
export function setPath(root: KfObject, path: string, value: KfJson | undefined): void {
  const parts = path.split('.');
  let o: KfObject = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const next = o[parts[i]];
    if (next === null || typeof next !== 'object' || Array.isArray(next)) o[parts[i]] = {};
    o = o[parts[i]] as KfObject;
  }
  const last = parts[parts.length - 1];
  if (value === undefined) delete o[last];
  else o[last] = value;
}

/** Shown only when the other settings say so ("path=a|b", "path!=a", joined by "&"). */
export function isVisible(config: unknown, p: KfProperty): boolean {
  if (!p.visibleWhen) return true;
  for (const raw of p.visibleWhen.split('&')) {
    const cond = raw.trim();
    const negate = cond.includes('!=');
    const [path, values] = cond.split(negate ? '!=' : '=', 2);
    const actual = getPath(config, path.trim());
    const text = actual === undefined || actual === null ? '' : typeof actual === 'string' ? actual : JSON.stringify(actual);
    const match = (values ?? '').split('|').includes(text);
    if (negate ? match : !match) return false;
  }
  return true;
}

/** The catalog setting a path belongs to: itself, or the setting it is part of. */
export function propertyOf(catalog: KfCatalog, path: string): KfProperty | undefined {
  for (let probe = path; probe; probe = probe.includes('.') ? probe.slice(0, probe.lastIndexOf('.')) : '') {
    const p = catalog.properties.find((x) => x.path === probe);
    if (p) return p;
  }
  return undefined;
}

/** The setting an issue is shown under: the one it names or is part of, else the first one under it ("receipts.seller"). */
export function issueOwner(catalog: KfCatalog, issue: KfIssue): KfProperty | undefined {
  return propertyOf(catalog, issue.path) ?? catalog.properties.find((p) => p.path.startsWith(issue.path + '.'));
}

// ── Sections and groups (the editor's tabs and cards) ─────────────────────

export const SECTION_ORDER: KfSection[] = ['userScreens', 'supervisorScreens', 'hardware', 'data'];

export const SECTION_LABEL: Record<KfSection, KfWords & { helpAr: string; helpEn: string }> = {
  userScreens: { ar: 'شاشات الزبون', en: 'User screens',
    helpAr: 'ما يراه الزبون: العلامة والألوان والترحيب والمنيو والدفع والتأكيد.',
    helpEn: 'What the customer sees: brand, colours, welcome, menu, payment and confirmation.' },
  texts: { ar: 'النصوص', en: 'Texts',
    helpAr: 'كل الكلام الذي يظهر على شاشات الكشك، في مكان واحد.', helpEn: 'Every text the kiosk shows, in one place.' },
  supervisorScreens: { ar: 'شاشات المشرف', en: 'Supervisor screens',
    helpAr: 'دخول الموظف وشاشة حالة الكشك وأقسامها.', helpEn: 'Staff sign-in and the kiosk status screen with its sections.' },
  hardware: { ar: 'الأجهزة', en: 'Hardware',
    helpAr: 'الطابعة وضوء الحالة والحساسات والماسح.', helpEn: 'Printer, status light, sensors and scanner.' },
  data: { ar: 'الفاتورة', en: 'Receipt',
    helpAr: 'الفاتورة المطبوعة وبيانات البائع.', helpEn: 'The printed invoice and the seller details.' },
};

const GROUP_LABEL: Record<string, KfWords & { hintAr?: string; hintEn?: string }> = {
  brand: { ar: 'العلامة', en: 'Brand' },
  colors: { ar: 'الألوان', en: 'Colours' },
  advancedColors: { ar: 'ألوان متقدمة (اختيارية)', en: 'Advanced colours (optional)',
    hintAr: 'الفارغ يُحسب من الألوان الأساسية كما يفعل الكشك.', hintEn: 'Left empty, each is worked out from the main colours, as the kiosk does.' },
  welcome: { ar: 'الترحيب ونوع الطلب', en: 'Welcome and order type' },
  menu: { ar: 'المنيو', en: 'Menu' },
  'userScreens.payment': { ar: 'صفحة الدفع', en: 'Payment page' },
  cart: { ar: 'السلة (طلبي)', en: 'Cart (my order)' },
  addOns: { ar: 'نافذة الإضافات المقترحة', en: 'Suggested add-ons pop-up' },
  customise: { ar: 'اختيار المشروب (الكافيه)', en: 'Choosing the drink (café)' },
  idle: { ar: '«هل ما زلت معنا؟»', en: '“Still there?”' },
  confirmation: { ar: 'تأكيد الطلب', en: 'Order confirmation' },
  behavior: { ar: 'السلوك والمهلات', en: 'Behaviour and timers' },
  languages: { ar: 'اللغات', en: 'Languages' },
  access: { ar: 'الوصول', en: 'Access' },
  diagnostics: { ar: 'أقسام شاشة حالة الكشك', en: 'Kiosk status sections' },
  printer: { ar: 'طابعة الفواتير', en: 'Receipt printer' },
  statusLed: { ar: 'ضوء الحالة', en: 'Status light' },
  presenceSensor: { ar: 'حساس الحضور', en: 'Presence sensor' },
  camera: { ar: 'الكاميرا', en: 'Camera' },
  scanner: { ar: 'الماسح', en: 'Scanner' },
  payment: { ar: 'جهاز الدفع', en: 'Payment device' },
  led: { ar: 'ألوان ضوء الحالة', en: 'Status light colours',
    hintAr: 'لون ونمط كل حالة، والأولوية عند اجتماع أكثر من حالة.', hintEn: 'Each condition’s colour and pattern, and which wins when several hold.' },
  receipt: { ar: 'الفاتورة المطبوعة', en: 'Printed invoice' },
  seller: { ar: 'بيانات البائع', en: 'Seller details',
    hintAr: 'للفاتورة الضريبية المبسطة: الاسم والعنوان والرقم الضريبي.', hintEn: 'For a simplified tax invoice: name, address and VAT number.' },
};

export function groupLabel(section: string, group: string): KfWords & { hintAr?: string; hintEn?: string } {
  return GROUP_LABEL[`${section}.${group}`] ?? GROUP_LABEL[group] ?? { ar: group, en: group };
}

/** The sections in the catalog, in the editor's order (an unknown one goes last). */
export function sectionsOf(catalog: KfCatalog): KfSection[] {
  const found = [...new Set(catalog.properties.map((p) => p.section))];
  return [...SECTION_ORDER.filter((s) => found.includes(s)), ...found.filter((s) => !SECTION_ORDER.includes(s))];
}

/**
 * Words a customer or the receipt shows: they are edited in the Texts tab
 * only, one screen at a time. The brand's own names stay on the Brand page
 * and the seller's legal details on the Data tab.
 */
export function isScreenText(p: KfProperty): boolean {
  return p.type === 'i18n' && p.group !== 'brand' && !(p.section === 'data' && p.group === 'seller');
}

/** A tab's pages: its groups, without the words the Texts tab holds. */
export function groupsOf(catalog: KfCatalog, section: string): { id: string; props: KfProperty[] }[] {
  const out: { id: string; props: KfProperty[] }[] = [];
  for (const p of catalog.properties) {
    if (p.section !== section || isScreenText(p)) continue;
    let g = out.find((x) => x.id === p.group);
    if (!g) out.push((g = { id: p.group, props: [] }));
    g.props.push(p);
  }
  return out;
}

/** The screen the simulator opens for a section's tab. */
export const SECTION_SCREEN: Record<string, string> = {
  userScreens: 'welcome', texts: 'welcome', supervisorScreens: 'diagnostics', hardware: 'statusLight', data: 'receipt',
};

/** The editor's "Texts" tab: every text the kiosk shows, from every section. */
export const TEXTS_TAB: KfSection = 'texts';

/** Every text setting, grouped as in its own section (ids "section:group"). */
export function textGroupsOf(catalog: KfCatalog): { id: string; props: KfProperty[] }[] {
  const out: { id: string; props: KfProperty[] }[] = [];
  for (const p of catalog.properties) {
    if (!isScreenText(p)) continue;
    const id = `${p.section}:${p.group}`;
    let g = out.find((x) => x.id === id);
    if (!g) out.push((g = { id, props: [] }));
    g.props.push(p);
  }
  return out;
}

// ── Texts as the kiosk picks them ──────────────────────────────────────────

/** {ar, en}: the shown language, else the other one. */
export function pickWords(v: unknown, en: boolean): string {
  if (!v || typeof v !== 'object') return typeof v === 'string' ? v : '';
  const w = v as Partial<KfWords>;
  const a = (w.ar ?? '').trim();
  const e = (w.en ?? '').trim();
  return en ? e || a : a || e;
}

// ── Colours as the kiosk works them out ───────────────────────────────────

interface Rgb { r: number; g: number; b: number; }

export function parseHex(v: unknown): Rgb | null {
  if (typeof v !== 'string') return null;
  const m = /^#([0-9a-f]{6})$/i.exec(v.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function toHex(c: Rgb): string {
  const h = (x: number) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0');
  return `#${h(c.r)}${h(c.g)}${h(c.b)}`.toUpperCase();
}

function toHsl({ r, g, b }: Rgb): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

/** Lighter (amount > 0) or darker (amount < 0), as a share of the way to white or black. */
export function shade(hex: string, amount: number): string {
  const c = parseHex(hex);
  if (!c) return hex;
  const [h, s, l] = toHsl(c);
  const next = amount < 0 ? l + amount * l : l + amount * (1 - l);
  return toHex(fromHsl(h, s, Math.max(0, Math.min(1, next))));
}

/** a moved t of the way towards b. */
export function mix(a: string, b: string, t: number): string {
  const x = parseHex(a), y = parseHex(b);
  if (!x || !y) return a;
  return toHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
}

/** The kiosk's colour tokens from a design: the main colours, and each advanced one given or worked out. */
export function paletteOf(config: unknown): Record<string, string> {
  const col = (k: string, fb: string) => (parseHex(getPath(config, `branding.colors.${k}`)) ? (getPath(config, `branding.colors.${k}`) as string) : fb);
  const adv = (k: string, derived: string) => (parseHex(getPath(config, `branding.advancedColors.${k}`)) ? (getPath(config, `branding.advancedColors.${k}`) as string) : derived);
  const primary = col('primary', '#0F6B6B');
  const onPrimary = col('onPrimary', '#FFFFFF');
  const secondary = col('secondary', '#17323A');
  const accent = col('accent', '#E3A23B');
  const background = col('background', '#FFFFFF');
  const surface = col('surface', '#F5F2EC');
  const textMuted = col('textMuted', '#4C5960');
  const border = col('border', '#E2DDD3');
  return {
    primary, onPrimary, secondary, accent, background, surface, textMuted, border,
    text: col('text', '#1E2B31'),
    success: col('success', '#2C7A51'),
    highlightAccent: col('highlightAccent', '#E07A5F'),
    primaryDeep: adv('primaryDeep', shade(primary, -0.24)),
    primaryShade: adv('primaryShade', shade(primary, -0.15)),
    accentSoft: adv('accentSoft', mix(accent, '#FFFFFF', 0.55)),
    secondaryDeep: adv('secondaryDeep', shade(secondary, -0.25)),
    surface2: adv('surface2', shade(surface, -0.04)),
    surface3: adv('surface3', shade(surface, -0.08)),
    menuGround: adv('menuGround', mix(surface, background, 0.5)),
    textFaint: adv('textFaint', mix(textMuted, background, 0.12)),
    edge: adv('edge', shade(border, -0.05)),
    decoration: adv('decoration', mix(accent, '#FFFFFF', 0.6)),
    glow: adv('glow', mix(surface, '#FFFFFF', 0.6)),
    shadow: adv('shadow', shade(secondary, -0.6)),
    secondaryLift: adv('secondaryLift', shade(secondary, 0.08)),
    secondaryLift2: adv('secondaryLift2', shade(secondary, 0.12)),
  };
}

/** The colour an empty advanced colour gets, for the editor to show. */
export function derivedColor(config: unknown, path: string): string | null {
  if (!path.startsWith('branding.advancedColors.')) return null;
  const key = path.slice('branding.advancedColors.'.length);
  const copy = JSON.parse(JSON.stringify(config ?? {})) as KfObject;
  setPath(copy, path, undefined);
  return paletteOf(copy)[key] ?? null;
}

/** CSS font families for the kiosk's bundled faces. */
export function fontFamily(name: unknown, fallback: string): string {
  const n = typeof name === 'string' && name ? name : fallback;
  const css: Record<string, string> = { cairo: 'Cairo' };
  return `'${css[n] ?? n}'`;
}

// ── Formatting ─────────────────────────────────────────────────────────────

export function fmtDate(ar: boolean, iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}
