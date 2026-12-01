import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { KfStoredMedia } from '../core/local-media';
import { MEDIA_DB, deleteMediaDb, openMediaDb } from './idb-blob-store';

/** A kept file with the given id. */
const media = (id: string, text = 'bytes'): KfStoredMedia => ({
  info: {
    id,
    fileName: `${id}.png`,
    contentType: 'image/png',
    size: text.length,
    kind: 'image',
    width: 10,
    height: 20,
    durationSeconds: null,
  },
  blob: new Blob([text], { type: 'image/png' }),
});

describe('IdbBlobStore (on fake-indexeddb)', () => {
  it('keeps, finds, lists and deletes files with their real bytes', async () => {
    const store = (await openMediaDb(new IDBFactory()))!;
    expect(store).not.toBeNull();
    await store.put(media('a', 'first'));
    await store.put(media('b'));
    const a = await store.get('a');
    expect(a?.info).toEqual(media('a', 'first').info);
    expect(await a?.blob.text()).toBe('first');
    expect((await store.ids()).sort()).toEqual(['a', 'b']);
    await store.delete('a');
    expect(await store.get('a')).toBeNull();
    await store.clear();
    expect(await store.ids()).toEqual([]);
    store.close();
  });

  it('replaces a file put again under the same id', async () => {
    const store = (await openMediaDb(new IDBFactory()))!;
    await store.put(media('a', 'old'));
    await store.put(media('a', 'new'));
    expect(await (await store.get('a'))?.blob.text()).toBe('new');
    store.close();
  });

  it('keeps the files for the next visit (a new connection)', async () => {
    const factory = new IDBFactory();
    const first = (await openMediaDb(factory))!;
    await first.put(media('a'));
    first.close();
    const second = (await openMediaDb(factory))!;
    expect(await second.ids()).toEqual(['a']);
    second.close();
  });

  it('passes a failed write on as an error', async () => {
    const store = (await openMediaDb(new IDBFactory()))!;
    const bad = { info: { id: 'x' }, blob: () => 0 } as unknown as KfStoredMedia; // a function cannot be stored
    await expect(store.put(bad)).rejects.toBeDefined();
    store.close();
  });
});

describe('openMediaDb when IndexedDB is not there', () => {
  it('gives null without IndexedDB', async () => {
    expect(await openMediaDb(undefined)).toBeNull();
  });

  it('gives null when opening throws (some private windows)', async () => {
    const throwing = {
      open: () => {
        throw new DOMException('denied', 'InvalidStateError');
      },
    } as unknown as IDBFactory;
    expect(await openMediaDb(throwing)).toBeNull();
  });

  it('gives null when opening fails', async () => {
    const failing = {
      open: () => {
        const req = {} as IDBOpenDBRequest;
        setTimeout(() => req.onerror?.(new Event('error')));
        return req;
      },
    } as unknown as IDBFactory;
    expect(await openMediaDb(failing)).toBeNull();
  });

  it('gives null when the browser never answers, after the time-out', async () => {
    const silent = { open: () => ({}) } as unknown as IDBFactory;
    const started = Date.now();
    expect(await openMediaDb(silent, 30)).toBeNull();
    expect(Date.now() - started).toBeGreaterThanOrEqual(25);
  });
});

describe('deleteMediaDb (the reset)', () => {
  it("deletes the files, closing this page's own connection first so it does not wait on it", async () => {
    const factory = new IDBFactory();
    const store = (await openMediaDb(factory))!;
    await store.put(media('a'));
    expect(await deleteMediaDb(factory, store)).toBe('deleted');
    const fresh = (await openMediaDb(factory))!;
    expect(await fresh.ids()).toEqual([]);
    fresh.close();
  });

  it('closes the connection it is given even without the close-on-request handler (both guards work alone)', async () => {
    const factory = new IDBFactory();
    const store = (await openMediaDb(factory))!;
    (store as unknown as { db: IDBDatabase }).db.onversionchange = null; // only the explicit close is left
    expect(await deleteMediaDb(factory, store, 2000)).toBe('deleted');
  });

  it('another tab with the store open closes itself on the reset, so it is not blocked', async () => {
    const factory = new IDBFactory();
    const otherTab = (await openMediaDb(factory))!;
    expect(await deleteMediaDb(factory, null)).toBe('deleted');
    await expect(otherTab.ids()).rejects.toBeDefined(); // its connection is closed now
  });

  it('says "blocked", and does not hang, when another connection will not close', async () => {
    const factory = new IDBFactory();
    // A connection that ignores the request to close (an old tab, say).
    await new Promise<void>((resolve) => {
      const req = factory.open(MEDIA_DB, 1);
      req.onsuccess = () => resolve();
    });
    expect(await deleteMediaDb(factory, null, 2000)).toBe('blocked');
  });

  it('says "blocked" after the time-out when the browser never answers', async () => {
    const silent = { deleteDatabase: () => ({}) } as unknown as IDBFactory;
    expect(await deleteMediaDb(silent, null, 30)).toBe('blocked');
  });

  it('says "failed" without IndexedDB', async () => {
    expect(await deleteMediaDb(undefined)).toBe('failed');
  });
});

describe('openMediaDb with a database that lost its store (N6)', () => {
  /** A database at this version with no media store, as a page that opened it without creating the store leaves it. */
  const withoutStore = (factory: IDBFactory, version = 1) =>
    new Promise<void>((resolve) => {
      const req = factory.open(MEDIA_DB, version);
      req.onsuccess = () => {
        req.result.close();
        resolve();
      };
    });
  const versionOf = (factory: IDBFactory) =>
    new Promise<number>((resolve) => {
      const req = factory.open(MEDIA_DB);
      req.onsuccess = () => {
        const v = req.result.version;
        req.result.close();
        resolve(v);
      };
    });

  it('opens one version up, creating the store, and works', async () => {
    const factory = new IDBFactory();
    await withoutStore(factory);
    const store = (await openMediaDb(factory))!;
    expect(store).not.toBeNull();
    await store.put(media('a'));
    expect(await (await store.get('a'))?.blob.text()).toBe('bytes');
    store.close();
    expect(await versionOf(factory)).toBe(2);
  });

  it('opens a database already one version up, with its store, as it is', async () => {
    const factory = new IDBFactory();
    await withoutStore(factory);
    (await openMediaDb(factory))!.close(); // now at 2, with its store
    const again = (await openMediaDb(factory))!; // a later visit: no VersionError, no upgrade
    expect(again).not.toBeNull();
    again.close();
    expect(await versionOf(factory)).toBe(2);
  });

  it('starts a new database at version 1 with its store', async () => {
    const factory = new IDBFactory();
    (await openMediaDb(factory))!.close();
    expect(await versionOf(factory)).toBe(1);
  });

  it('says "blocked" at once, without waiting, when another tab holds the old version open', async () => {
    const factory = new IDBFactory();
    await withoutStore(factory);
    // An old tab: it holds the database open and ignores the request to close.
    await new Promise<void>((resolve) => {
      const req = factory.open(MEDIA_DB, 1);
      req.onsuccess = () => resolve();
    });
    let blocked = false;
    const started = Date.now();
    expect(
      await openMediaDb(factory, 5000, () => {
        blocked = true;
      }),
    ).toBeNull();
    expect(blocked).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it('two demo tabs open it together without blocking each other', async () => {
    const factory = new IDBFactory();
    const otherTab = (await openMediaDb(factory))!;
    let blocked = false;
    const mine = await openMediaDb(factory, 5000, () => {
      blocked = true;
    });
    expect(mine).not.toBeNull();
    expect(blocked).toBe(false);
    mine!.close();
    otherTab.close();
  });
});
