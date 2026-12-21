import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { normalize } from './design';
import {
  DEMO_PREFIX,
  KfLocalDesigns,
  KfLocalError,
  KfMemoryStorage,
  LOCAL_ERRORS,
  cleanDescription,
  cleanName,
  cleanPreset,
  isQuotaError,
  readDesign,
  rowColors,
} from './local-designs';
import { KfCatalog, KfObject } from './models';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;
const DESIGN = DEMO_PREFIX + 'design.';

/** A storage that refuses writes the way a full browser does, while `full` is on. */
class FullableStorage extends KfMemoryStorage {
  full = false;
  error: unknown = new DOMException('The quota has been exceeded.', 'QuotaExceededError');
  override setItem(key: string, value: string) {
    if (this.full) throw this.error;
    super.setItem(key, value);
  }
}

let kv: FullableStorage;
let clock: number;
let ids: number;
let store: KfLocalDesigns;

beforeEach(() => {
  kv = new FullableStorage();
  clock = Date.UTC(2026, 0, 1);
  ids = 0;
  // Each call is one second later, and ids count up, so the order and the ids can be checked.
  store = new KfLocalDesigns(
    kv,
    async () => catalog,
    () => new Date((clock += 1000)),
    () => `id-${++ids}`,
  );
});

/** The error a call throws, so its words can be checked. */
function refusal(f: () => unknown): KfLocalError {
  try {
    f();
  } catch (e) {
    if (e instanceof KfLocalError) return e;
    throw e;
  }
  throw new Error('expected a refusal');
}

describe('rules shared with the server', () => {
  it('trims a name, keeps at most 120 characters and refuses an empty one', () => {
    expect(cleanName('  Lunch  ')).toBe('Lunch');
    expect(cleanName('x'.repeat(200))).toHaveLength(120);
    expect(cleanName('x'.repeat(119) + '🍔')).toBe('x'.repeat(119)); // as the server: no half emoji
    expect(refusal(() => cleanName('   ')).words).toEqual(LOCAL_ERRORS.nameRequired);
    expect(refusal(() => cleanName(42)).words).toEqual(LOCAL_ERRORS.nameRequired);
  });

  it('makes a blank description none and cuts a long one to 1000', () => {
    expect(cleanDescription('  ')).toBeNull();
    expect(cleanDescription(null)).toBeNull();
    expect(cleanDescription(' a ')).toBe('a');
    expect(cleanDescription('y'.repeat(1500))).toHaveLength(1000);
  });

  it('turns an unknown preset into the neutral one', () => {
    expect(cleanPreset('cafe')).toBe('cafe');
    expect(cleanPreset('demo')).toBe('demo');
    expect(cleanPreset('bakery')).toBe('neutral');
    expect(cleanPreset(undefined)).toBe('neutral');
  });

  it('reads the four card colours, "" for one not set or not text', () => {
    const draft = { branding: { colors: { primary: '#111111', accent: 5, background: '#ffffff' } } } as unknown as KfObject;
    expect(rowColors(draft)).toEqual(['#111111', '', '', '#ffffff']);
    expect(rowColors({})).toEqual(['', '', '', '']);
  });

  it('knows the full-storage error of each browser, and nothing else', () => {
    expect(isQuotaError(new DOMException('', 'QuotaExceededError'))).toBe(true);
    expect(isQuotaError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' })).toBe(true);
    expect(isQuotaError({ code: 22 })).toBe(true);
    expect(isQuotaError(new DOMException('', 'SecurityError'))).toBe(false);
    expect(isQuotaError(null)).toBe(false);
    expect(isQuotaError('QuotaExceededError')).toBe(false);
  });
});

describe('create and read', () => {
  it('creates a design from the preset, brought up to the catalog', async () => {
    const id = await store.create('  Lunch  ', 'demo', '  noon menu ');
    const d = await store.get(id);
    expect(d).toMatchObject({ id: 'id-1', name: 'Lunch', description: 'noon menu', basePreset: 'demo' });
    expect(d.createdAtUtc).toBe(d.updatedAtUtc);
    expect(d.draft).toEqual(normalize(catalog, {}, 'demo'));
  });

  it('refuses a design without a name, and writes nothing', async () => {
    await expect(store.create(' ', 'demo', null)).rejects.toMatchObject({ words: LOCAL_ERRORS.nameRequired });
    expect(kv.length).toBe(0);
  });

  it('says a missing design does not exist, with the 404 the server gives', async () => {
    await expect(store.get('nope')).rejects.toMatchObject({ words: LOCAL_ERRORS.notFound, status: 404 });
  });

  it('fills a setting the stored draft lacks when reading (as the server build does)', async () => {
    const id = store.add('Old', null, 'cafe', {});
    expect(store.raw(id).draft).toEqual({});
    expect((await store.get(id)).draft).toEqual(normalize(catalog, {}, 'cafe'));
  });
});

describe('save', () => {
  it('keeps the new draft and moves the edit time', async () => {
    const id = await store.create('A', 'neutral', null);
    const before = store.raw(id).updatedAtUtc;
    const draft = { ...store.raw(id).draft, extra: 'x' } as KfObject;
    store.save(id, draft);
    expect(store.raw(id).draft['extra']).toBe('x');
    expect(store.raw(id).updatedAtUtc > before).toBe(true);
  });

  it('keeps a copy: changing the object afterwards changes nothing stored', async () => {
    const id = await store.create('A', 'neutral', null);
    const draft: KfObject = { a: 1 };
    store.save(id, draft);
    draft['a'] = 2;
    expect(store.raw(id).draft['a']).toBe(1);
  });

  it('refuses to save a design that does not exist', () => {
    expect(refusal(() => store.save('nope', {})).status).toBe(404);
  });
});

describe('duplicate, rename, remove', () => {
  it('duplicates under a new id with settings of its own', async () => {
    const id = await store.create('A', 'cafe', 'desc');
    const copy = store.duplicate(id, 'A (copy)');
    expect(copy).not.toBe(id);
    expect(store.raw(copy)).toMatchObject({ name: 'A (copy)', description: 'desc', basePreset: 'cafe' });
    store.save(copy, { changed: true });
    expect(store.raw(id).draft['changed']).toBeUndefined();
  });

  it('renames, cleaning the name and the description', async () => {
    const id = await store.create('A', 'neutral', 'old');
    store.rename(id, '  B ', '   ');
    expect(store.raw(id)).toMatchObject({ name: 'B', description: null });
    expect(refusal(() => store.rename(id, '', null)).words).toEqual(LOCAL_ERRORS.nameRequired);
    expect(store.raw(id).name).toBe('B');
  });

  it('removes one design and leaves the others', async () => {
    const a = await store.create('A', 'neutral', null);
    const b = await store.create('B', 'neutral', null);
    store.remove(a);
    expect(store.rows().map((r) => r.id)).toEqual([b]);
    expect(refusal(() => store.remove(a)).status).toBe(404);
  });
});

describe('rows', () => {
  it('lists the latest edited first, with the card colours', async () => {
    const a = await store.create('A', 'demo', null);
    const b = await store.create('B', 'neutral', null);
    expect(store.rows().map((r) => r.name)).toEqual(['B', 'A']);
    store.rename(a, 'A2', null);
    const rows = store.rows();
    expect(rows.map((r) => r.id)).toEqual([a, b]);
    expect(rows[0].colors).toEqual(rowColors(store.raw(a).draft));
    expect(rows[0].colors[0]).toMatch(/^#/);
  });

  it('leaves out keys that are not demo designs', async () => {
    kv.setItem('kiosk-designer.lang', 'en');
    await store.create('A', 'neutral', null);
    expect(store.rows()).toHaveLength(1);
  });
});

describe('a full storage', () => {
  it('refuses a save with a clear error and keeps the design as it was', async () => {
    const id = await store.create('A', 'neutral', null);
    const before = kv.getItem(DESIGN + id);
    kv.full = true;
    const e = refusal(() => store.save(id, { big: 'x'.repeat(10) }));
    expect(e.words).toEqual(LOCAL_ERRORS.storageFull);
    expect(e.message).toBe(LOCAL_ERRORS.storageFull.en);
    expect(kv.getItem(DESIGN + id)).toBe(before);
  });

  it('refuses a new design and adds no card', async () => {
    kv.full = true;
    await expect(store.create('A', 'neutral', null)).rejects.toMatchObject({ words: LOCAL_ERRORS.storageFull });
    expect(store.rows()).toEqual([]);
  });

  it('works again once there is room', async () => {
    kv.full = true;
    await expect(store.create('A', 'neutral', null)).rejects.toBeInstanceOf(KfLocalError);
    kv.full = false;
    await store.create('A', 'neutral', null);
    expect(store.rows()).toHaveLength(1);
  });

  it('says the browser refused for any other storage error', async () => {
    kv.full = true;
    kv.error = new DOMException('', 'SecurityError');
    await expect(store.create('A', 'neutral', null)).rejects.toMatchObject({ words: LOCAL_ERRORS.storageRefused });
  });
});

describe('broken data in the storage', () => {
  it('skips a design that is not JSON and shows the rest', async () => {
    const good = await store.create('Good', 'neutral', null);
    kv.setItem(DESIGN + 'broken', '{not json');
    expect(store.rows().map((r) => r.id)).toEqual([good]);
    await expect(store.get('broken')).rejects.toMatchObject({ status: 404 });
  });

  it('skips JSON that is not a design', async () => {
    await store.create('Good', 'neutral', null);
    const base = { id: 'x', name: 'X', draft: {}, createdAtUtc: 't', updatedAtUtc: 't' };
    const bad = [
      null,
      7,
      [],
      'text',
      { ...base, id: 'other' },
      { ...base, name: ' ' },
      { ...base, draft: [] },
      { ...base, updatedAtUtc: 3 },
    ];
    bad.forEach((v, i) => kv.setItem(`${DESIGN}x${i}`, JSON.stringify(v)));
    expect(store.rows().map((r) => r.name)).toEqual(['Good']);
  });

  it('repairs what can be repaired: an unknown preset and a blank description', () => {
    const d = readDesign(
      JSON.stringify({ id: 'x', name: 'X', description: '  ', basePreset: 'zzz', draft: {}, createdAtUtc: 't', updatedAtUtc: 't' }),
      'x',
    );
    expect(d).toMatchObject({ basePreset: 'neutral', description: null });
  });

  it('a broken entry does not stop new designs', async () => {
    kv.setItem(DESIGN + 'broken', '{not json');
    await store.create('New', 'neutral', null);
    expect(store.rows()).toHaveLength(1);
  });
});

describe('the first visit', () => {
  it('creates the Restaurant design once', async () => {
    await store.seedOnce('Sample restaurant');
    await store.seedOnce('Sample restaurant');
    const rows = store.rows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Sample restaurant', basePreset: 'demo' });
  });

  it('does not bring it back after the visitor deletes every design', async () => {
    await store.seedOnce('Sample restaurant');
    store.remove(store.rows()[0].id);
    await store.seedOnce('Sample restaurant');
    expect(store.rows()).toEqual([]);
  });

  it('brings it back once the mark is cleared (a reset)', async () => {
    await store.seedOnce('Sample restaurant');
    store.remove(store.rows()[0].id);
    kv.removeItem(DEMO_PREFIX + 'seeded');
    await store.seedOnce('Sample restaurant');
    expect(store.rows()).toHaveLength(1);
  });

  it('adds nothing when designs are already there', async () => {
    await store.create('Mine', 'neutral', null);
    await store.seedOnce('Sample restaurant');
    expect(store.rows().map((r) => r.name)).toEqual(['Mine']);
  });

  it('a full storage on the first visit is a clear error, not an empty page', async () => {
    kv.full = true;
    await expect(store.seedOnce('Sample restaurant')).rejects.toMatchObject({ words: LOCAL_ERRORS.storageFull });
  });
});

describe('clearAll (the reset)', () => {
  it('deletes every demo design and the first-visit mark, and nothing else', async () => {
    kv.setItem('kiosk-designer.lang', 'en');
    kv.setItem('kiosk-designer.howto', 'hidden');
    await store.seedOnce('Sample restaurant');
    await store.create('Mine', 'neutral', null);
    kv.setItem(DESIGN + 'broken', '{not json');
    store.clearAll();
    expect(store.rows()).toEqual([]);
    expect([...Array(kv.length).keys()].map((i) => kv.key(i)).sort()).toEqual(['kiosk-designer.howto', 'kiosk-designer.lang']);
  });

  it('brings the Restaurant design back on the next visit', async () => {
    await store.seedOnce('Sample restaurant');
    store.clearAll();
    await store.seedOnce('Sample restaurant');
    expect(store.rows().map((r) => r.name)).toEqual(['Sample restaurant']);
  });

  it('does nothing harmful on an empty storage', () => {
    store.clearAll();
    expect(kv.length).toBe(0);
  });
});
