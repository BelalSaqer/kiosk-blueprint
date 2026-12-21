import { getPath } from './catalog';
import { normalize } from './design';
import { KfCatalog, KfDesign, KfDesignRow, KfObject, KfPreset, KfWords } from './models';
import { cutText } from './text';

/**
 * The designs of the demo build, kept in the browser instead of on the server.
 * The same rules as server/DesignStore.cs (names, presets, order, colours), so
 * both builds behave alike. Pure logic: the storage comes in from outside.
 */

/** What the designs need from a key-value store; the browser's localStorage is one. */
export interface KfKeyValue {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A key-value store in memory: for a browser that refuses localStorage, and for tests. */
export class KfMemoryStorage implements KfKeyValue {
  protected readonly map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

/** Every key the demo writes starts with this, so a reset can find them and nothing else. */
export const DEMO_PREFIX = 'kiosk-demo.';
const DESIGN_KEY = DEMO_PREFIX + 'design.';
const SEEDED_KEY = DEMO_PREFIX + 'seeded';

/** A refusal with words in both languages; the message is the English one. */
export class KfLocalError extends Error {
  constructor(
    readonly words: KfWords,
    readonly status = 400,
  ) {
    super(words.en);
  }
}

export const LOCAL_ERRORS = {
  notFound: { ar: 'هذا التصميم غير موجود.', en: 'This design does not exist.' },
  nameRequired: { ar: 'الاسم مطلوب.', en: 'The name is required.' },
  storageFull: {
    ar: 'امتلأت مساحة التخزين في هذا المتصفح، فلم يُحفظ التغيير. احذف تصميماً أو أعد ضبط الديمو، ثم حاول مرة أخرى.',
    en: "This browser's storage is full, so the change was not saved. Delete a design or reset the demo, then try again.",
  },
  storageRefused: {
    ar: 'رفض المتصفح الحفظ (قد تمنعه إعدادات الخصوصية أو التصفح الخاص).',
    en: 'The browser refused to save (privacy settings or private browsing may block it).',
  },
} satisfies Record<string, KfWords>;

/** Whether an error is the browser saying its storage is full (each browser says it its own way). */
export function isQuotaError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const { name, code } = e as { name?: unknown; code?: unknown };
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014;
}

const PRESETS: readonly KfPreset[] = ['neutral', 'demo', 'cafe'];

/** As the server: an unknown preset is the neutral one. */
export function cleanPreset(p: unknown): KfPreset {
  return PRESETS.includes(p as KfPreset) ? (p as KfPreset) : 'neutral';
}

/** As the server: trimmed, required, at most 120 characters. */
export function cleanName(name: unknown): string {
  const n = typeof name === 'string' ? name.trim() : '';
  if (!n) throw new KfLocalError(LOCAL_ERRORS.nameRequired);
  return cutText(n, 120);
}

/** As the server: blank is none; otherwise trimmed, at most 1000 characters. */
export function cleanDescription(d: unknown): string | null {
  const t = typeof d === 'string' ? d.trim() : '';
  return t ? cutText(t, 1000) : null;
}

/** A design card's colours: primary, secondary, accent, background ("" when not set). */
export function rowColors(draft: KfObject): string[] {
  return ['primary', 'secondary', 'accent', 'background'].map((k) => {
    const v = getPath(draft, `branding.colors.${k}`);
    return typeof v === 'string' ? v : '';
  });
}

const isObject = (v: unknown): v is KfObject => !!v && typeof v === 'object' && !Array.isArray(v);

/** A stored design read back, or null when it is broken (not JSON, or not the shape of a design). */
export function readDesign(text: string | null, id: string): KfDesign | null {
  if (text === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(v)) return null;
  const { name, draft, createdAtUtc, updatedAtUtc } = v;
  if (
    v['id'] !== id ||
    typeof name !== 'string' ||
    !name.trim() ||
    !isObject(draft) ||
    typeof createdAtUtc !== 'string' ||
    typeof updatedAtUtc !== 'string'
  )
    return null;
  return {
    id,
    name,
    description: cleanDescription(v['description']),
    basePreset: cleanPreset(v['basePreset']),
    createdAtUtc,
    updatedAtUtc,
    draft,
  };
}

export class KfLocalDesigns {
  constructor(
    private readonly kv: KfKeyValue,
    private readonly catalog: () => Promise<KfCatalog>,
    private readonly now: () => Date = () => new Date(),
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  /** Every design that reads back whole; a broken one is left out and the rest still show. */
  all(): KfDesign[] {
    const out: KfDesign[] = [];
    for (const id of this.ids()) {
      const d = readDesign(this.kv.getItem(DESIGN_KEY + id), id);
      if (d) out.push(d);
    }
    return out;
  }

  /** The designs page's cards, the latest edited first. */
  rows(): KfDesignRow[] {
    return this.all()
      .sort((a, b) => (a.updatedAtUtc < b.updatedAtUtc ? 1 : a.updatedAtUtc > b.updatedAtUtc ? -1 : 0))
      .map((d) => ({
        id: d.id,
        name: d.name,
        description: d.description,
        basePreset: d.basePreset,
        updatedAtUtc: d.updatedAtUtc,
        colors: rowColors(d.draft),
      }));
  }

  /** A design as it was stored; throws when there is none (or it is broken). */
  raw(id: string): KfDesign {
    const d = readDesign(this.kv.getItem(DESIGN_KEY + id), id);
    if (!d) throw new KfLocalError(LOCAL_ERRORS.notFound, 404);
    return d;
  }

  /** A design brought up to the catalog, as the server build's design() gives it. */
  async get(id: string): Promise<KfDesign> {
    const d = this.raw(id);
    return { ...d, draft: normalize(await this.catalog(), d.draft, d.basePreset) };
  }

  /** A new design from a preset; returns its id. */
  async create(name: string, preset: KfPreset, description: string | null): Promise<string> {
    const p = cleanPreset(preset);
    return this.add(name, description, p, normalize(await this.catalog(), {}, p));
  }

  /** A design with the settings given (a new one, or one read from a file); returns its id. */
  add(name: unknown, description: unknown, preset: unknown, draft: KfObject): string {
    const at = this.now().toISOString();
    const d: KfDesign = {
      id: this.newId(),
      name: cleanName(name),
      description: cleanDescription(description),
      basePreset: cleanPreset(preset),
      createdAtUtc: at,
      updatedAtUtc: at,
      draft: clone(draft),
    };
    this.write(d);
    return d.id;
  }

  save(id: string, draft: KfObject): string {
    const d = { ...this.raw(id), draft: clone(draft), updatedAtUtc: this.now().toISOString() };
    this.write(d);
    return d.updatedAtUtc;
  }

  rename(id: string, name: string, description: string | null): void {
    this.write({
      ...this.raw(id),
      name: cleanName(name),
      description: cleanDescription(description),
      updatedAtUtc: this.now().toISOString(),
    });
  }

  /** A copy with its own settings (changing one leaves the other); returns its id. */
  duplicate(id: string, name: string): string {
    const d = this.raw(id);
    const at = this.now().toISOString();
    const copy: KfDesign = { ...d, id: this.newId(), name: cleanName(name), createdAtUtc: at, updatedAtUtc: at, draft: clone(d.draft) };
    this.write(copy);
    return copy.id;
  }

  remove(id: string): void {
    this.raw(id);
    this.kv.removeItem(DESIGN_KEY + id);
  }

  /**
   * The first visit: a ready design, so the page is not empty. Once only: a visitor
   * who deletes every design then sees the empty page (a reset clears the mark).
   */
  async seedOnce(name: string): Promise<void> {
    if (this.kv.getItem(SEEDED_KEY) !== null) return;
    if (!this.ids().length) await this.create(name, 'demo', null);
    this.set(SEEDED_KEY, '1');
  }

  /** Deletes every key the demo wrote (designs and the first-visit mark); other keys, such as the language, stay. */
  clearAll(): void {
    const keys: string[] = [];
    for (let i = 0; i < this.kv.length; i++) {
      const k = this.kv.key(i);
      if (k?.startsWith(DEMO_PREFIX)) keys.push(k);
    }
    for (const k of keys) this.kv.removeItem(k);
  }

  private ids(): string[] {
    const out: string[] = [];
    for (let i = 0; i < this.kv.length; i++) {
      const k = this.kv.key(i);
      if (k?.startsWith(DESIGN_KEY)) out.push(k.slice(DESIGN_KEY.length));
    }
    return out;
  }

  private write(d: KfDesign) {
    this.set(DESIGN_KEY + d.id, JSON.stringify(d));
  }

  /** One write; the browser either keeps all of it or none, so a refused write leaves the old value. */
  private set(key: string, value: string) {
    try {
      this.kv.setItem(key, value);
    } catch (e) {
      throw new KfLocalError(isQuotaError(e) ? LOCAL_ERRORS.storageFull : LOCAL_ERRORS.storageRefused, 507);
    }
  }
}

const clone = (o: KfObject): KfObject => JSON.parse(JSON.stringify(o)) as KfObject;
