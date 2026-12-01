import { beforeEach, describe, expect, it } from 'vitest';
import { KfLocalError } from './local-designs';
import { DEMO_MEDIA_LIMITS } from './media';
import {
  KfBlobStore,
  KfLocalMedia,
  KfStoredMedia,
  MEDIA_ERRORS,
  MEDIA_GRACE_MS,
  base64ToBytes,
  bytesToBase64,
  cleanFileName,
} from './local-media';

/** A store of files in memory, that can refuse writes like a full disk. */
class MemoryBlobStore implements KfBlobStore {
  readonly map = new Map<string, KfStoredMedia>();
  full = false;
  async put(m: KfStoredMedia) {
    if (this.full) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    this.map.set(m.info.id, m);
  }
  async get(id: string) {
    return this.map.get(id) ?? null;
  }
  async ids() {
    return [...this.map.keys()];
  }
  async delete(id: string) {
    this.map.delete(id);
  }
  async clear() {
    this.map.clear();
  }
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52];
const MP4 = [0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0];
/** A file that starts with these bytes and is `size` bytes long. */
const file = (start: number[], size = start.length, type = '') => {
  const b = new Uint8Array(size);
  b.set(start.slice(0, size));
  return new Blob([b], { type });
};

let store: MemoryBlobStore;
let media: KfLocalMedia;
let ids: number;
/** The clock the media read, in ms; a test moves it on. */
let clock: number;
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  store = new MemoryBlobStore();
  ids = 0;
  clock = Date.UTC(2026, 0, 1);
  media = new KfLocalMedia(
    store,
    () => `00000000-0000-0000-0000-00000000000${++ids}`,
    () => clock,
  );
});

describe('add', () => {
  it('keeps a picture with what it is, and gives it a new id', async () => {
    const info = await media.add({ blob: file(PNG, 100), fileName: 'logo.png', type: 'image/png', width: 512, height: 256 });
    expect(info).toEqual({
      id: '00000000-0000-0000-0000-000000000001',
      fileName: 'logo.png',
      contentType: 'image/png',
      size: 100,
      kind: 'image',
      width: 512,
      height: 256,
      durationSeconds: null,
    });
    expect(store.map.get(info.id)?.blob.size).toBe(100);
  });

  it('keeps a video with its length', async () => {
    const info = await media.add({
      blob: file(MP4, 64),
      fileName: 'welcome.mp4',
      type: 'video/mp4',
      width: 1080,
      height: 1920,
      duration: 12.5,
    });
    expect(info).toMatchObject({ kind: 'video', durationSeconds: 12.5 });
  });

  it('keeps the id it is given (a file opened from a design), in lower case', async () => {
    const info = await media.add({ id: 'ABCDEF00-0000-0000-0000-000000000000', blob: file(PNG), fileName: 'a.png', type: 'image/png' });
    expect(info.id).toBe('abcdef00-0000-0000-0000-000000000000');
  });

  it('cleans what it keeps as the server does: name, type, sizes', async () => {
    const info = await media.add({
      blob: file(PNG),
      fileName: '  C:\\photos\\menu.png ',
      type: 'IMAGE/PNG; x=1',
      width: 0,
      height: 200_000,
      duration: -1,
    });
    expect(info).toMatchObject({ fileName: 'menu.png', contentType: 'image/png', width: null, height: null, durationSeconds: null });
    expect(store.map.get(info.id)?.blob.type).toBe('image/png');
  });

  it('refuses a type the designer does not take, and keeps nothing', async () => {
    await expect(media.add({ blob: file([0x3c, 0x73, 0x76, 0x67]), fileName: 'a.svg', type: 'image/svg+xml' })).rejects.toMatchObject({
      words: MEDIA_ERRORS.badType,
    });
    expect(store.map.size).toBe(0);
  });

  it('refuses a file that is not what its type says', async () => {
    await expect(media.add({ blob: file(MP4), fileName: 'fake.png', type: 'image/png' })).rejects.toMatchObject({
      words: MEDIA_ERRORS.mismatch,
    });
    expect(store.map.size).toBe(0);
  });

  it('takes a picture of exactly 5 MB and refuses one byte more', async () => {
    await media.add({ blob: file(PNG, DEMO_MEDIA_LIMITS.image), fileName: 'a.png', type: 'image/png' });
    await expect(media.add({ blob: file(PNG, DEMO_MEDIA_LIMITS.image + 1), fileName: 'b.png', type: 'image/png' })).rejects.toMatchObject({
      words: MEDIA_ERRORS.imageTooBig,
      status: 413,
    });
    expect(store.map.size).toBe(1);
  });

  it('takes a video of exactly 20 MB and refuses one byte more', async () => {
    await media.add({ blob: file(MP4, DEMO_MEDIA_LIMITS.video), fileName: 'a.mp4', type: 'video/mp4' });
    await expect(media.add({ blob: file(MP4, DEMO_MEDIA_LIMITS.video + 1), fileName: 'b.mp4', type: 'video/mp4' })).rejects.toMatchObject({
      words: MEDIA_ERRORS.videoTooBig,
    });
  });

  it('a full store is a clear error, not a silent loss', async () => {
    store.full = true;
    const e = await media.add({ blob: file(PNG), fileName: 'a.png', type: 'image/png' }).catch((x) => x);
    expect(e).toBeInstanceOf(KfLocalError);
    expect(e.words).toEqual(MEDIA_ERRORS.storageFull);
  });
});

describe('without IndexedDB', () => {
  const off = () => new KfLocalMedia(null);

  it('says the media are not available, with clear words', async () => {
    expect(off().available).toBe(false);
    expect(() => off().ensureAvailable()).toThrow(MEDIA_ERRORS.unavailable.en);
    await expect(off().add({ blob: file(PNG), fileName: 'a.png', type: 'image/png' })).rejects.toMatchObject({
      words: MEDIA_ERRORS.unavailable,
    });
  });

  it('still answers every read, with nothing, so designs open', async () => {
    expect(await off().get('x')).toBeNull();
    expect(await off().info(['x'])).toEqual(new Map());
    expect(await off().prune(new Set())).toEqual([]);
    await off().clear();
  });
});

describe('get, info, prune', () => {
  it('finds a file whatever the case of its id', async () => {
    const { id } = await media.add({ blob: file(PNG), fileName: 'a.png', type: 'image/png' });
    expect((await media.get(id.toUpperCase()))?.info.id).toBe(id);
  });

  it('gives what each file is, leaving out a missing one', async () => {
    const a = await media.add({ blob: file(PNG), fileName: 'a.png', type: 'image/png' });
    const info = await media.info([a.id, 'missing']);
    expect([...info.keys()]).toEqual([a.id]);
    expect(info.get(a.id)?.fileName).toBe('a.png');
  });

  it('a store that fails to read counts as missing, not as a crash', async () => {
    store.get = async () => {
      throw new Error('broken');
    };
    expect(await media.get('x')).toBeNull();
  });

  it('deletes only the files no design uses, and says which', async () => {
    const used = await media.add({ blob: file(PNG), fileName: 'a.png', type: 'image/png' });
    const orphan = await media.add({ blob: file(PNG), fileName: 'b.png', type: 'image/png' });
    clock += 2 * DAY;
    expect(await media.prune(new Set([used.id]))).toEqual([orphan.id]);
    expect([...store.map.keys()]).toEqual([used.id]);
  });

  it('clears every file', async () => {
    await media.add({ blob: file(PNG), fileName: 'a.png', type: 'image/png' });
    await media.clear();
    expect(store.map.size).toBe(0);
  });
});

describe('base64 for design files', () => {
  it('gives back the same bytes, also for a file bigger than one slice', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => (i * 7) % 256);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
    expect(bytesToBase64(new Uint8Array([104, 105]))).toBe('aGk=');
  });

  it('gives null for text that is not base64', () => {
    expect(base64ToBytes('***')).toBeNull();
  });
});

describe('cleanFileName', () => {
  it('keeps the name only, trimmed, at most 200 characters', () => {
    expect(cleanFileName('a/b/c.png')).toBe('c.png');
    expect(cleanFileName('   ')).toBe('file');
    expect(cleanFileName('folder/')).toBe('file');
    expect(cleanFileName('x'.repeat(300))).toHaveLength(200);
  });
});

describe('the grace period (as on the server)', () => {
  const add = (name: string) => media.add({ blob: file(PNG), fileName: name, type: 'image/png' });

  it('records when each file was kept', async () => {
    const { id } = await add('a.png');
    expect(store.map.get(id)?.savedAt).toBe(clock);
  });

  it('keeps an orphan younger than a day: an open editing session may still save it', async () => {
    const { id } = await add('fresh.png');
    clock += 23 * 60 * 60 * 1000;
    expect(await media.prune(new Set())).toEqual([]);
    expect(store.map.has(id)).toBe(true);
  });

  it('drops it once the day is over, and keeps the files in use whatever their age', async () => {
    const used = await add('used.png');
    const orphan = await add('orphan.png');
    clock += MEDIA_GRACE_MS + 1;
    expect(await media.prune(new Set([used.id]))).toEqual([orphan.id]);
    expect([...store.map.keys()]).toEqual([used.id]);
  });

  it('keeps an orphan at exactly the grace period, and drops it a moment later', async () => {
    const { id } = await add('edge.png');
    clock += MEDIA_GRACE_MS - 1;
    expect(await media.prune(new Set())).toEqual([]);
    clock += 1;
    expect(await media.prune(new Set())).toEqual([id]);
  });

  it('counts a file kept before times were recorded as old', async () => {
    const { id } = await add('old.png');
    delete store.map.get(id)!.savedAt;
    expect(await media.prune(new Set())).toEqual([id]);
  });

  it('a file kept again (a design file opened twice) starts its day again', async () => {
    const { id } = await add('a.png');
    clock += 2 * DAY;
    await media.add({ id, blob: file(PNG), fileName: 'a.png', type: 'image/png' });
    expect(await media.prune(new Set())).toEqual([]);
  });
});

describe('when the media are off', () => {
  it('says why it was given: held by another tab', async () => {
    const blocked = new KfLocalMedia(null, undefined, undefined, MEDIA_ERRORS.blocked);
    expect(() => blocked.ensureAvailable()).toThrow(MEDIA_ERRORS.blocked.en);
    await expect(blocked.add({ blob: file(PNG), fileName: 'a.png', type: 'image/png' })).rejects.toMatchObject({
      words: MEDIA_ERRORS.blocked,
    });
  });

  it('says "not available" when given no reason', () => {
    expect(() => new KfLocalMedia(null).ensureAvailable()).toThrow(MEDIA_ERRORS.unavailable.en);
  });
});
