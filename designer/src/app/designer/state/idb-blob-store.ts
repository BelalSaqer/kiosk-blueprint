import { KfBlobStore, KfStoredMedia } from '../core/local-media';

/**
 * The demo's pictures and videos in IndexedDB (localStorage holds only a few
 * megabytes of text; IndexedDB keeps files). One database, one store, each
 * file under its id. Every call ends: a browser that refuses or never answers
 * gives null (media off) instead of a page that waits forever.
 */

export const MEDIA_DB = 'kiosk-designer-demo';
const STORE = 'media';
const OPEN_TIMEOUT_MS = 5000;
const DELETE_TIMEOUT_MS = 3000;

export class IdbBlobStore implements KfBlobStore {
  constructor(private readonly db: IDBDatabase) {
    // Another tab deleting the database (a reset there) must not wait on this one.
    db.onversionchange = () => db.close();
  }

  async put(media: KfStoredMedia): Promise<void> {
    await this.run('readwrite', (s) => s.put(media));
  }
  async get(id: string): Promise<KfStoredMedia | null> {
    return ((await this.run('readonly', (s) => s.get(id))) as KfStoredMedia | undefined) ?? null;
  }
  async ids(): Promise<string[]> {
    return (await this.run('readonly', (s) => s.getAllKeys())).map(String);
  }
  async delete(id: string): Promise<void> {
    await this.run('readwrite', (s) => s.delete(id));
  }
  async clear(): Promise<void> {
    await this.run('readwrite', (s) => s.clear());
  }
  close() {
    this.db.close();
  }

  /** One request in its own transaction; done when the transaction is (so a write is really kept), or its error. */
  private run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, mode);
      const req = ask(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      // A full disk shows here as the transaction's QuotaExceededError.
      tx.onerror = () => reject(tx.error ?? req.error);
      tx.onabort = () => reject(tx.error ?? new DOMException('The transaction was aborted.', 'AbortError'));
    });
  }
}

/**
 * Opens the media database, or null when the browser has none, refuses it, or does not answer in time.
 *
 * It opens whatever version is there (a new database starts at 1 with its store). A database
 * that exists without the store (a page that opened it without creating it) is opened again one
 * version up, which creates the store; nothing is lost, as there was no store to lose. Another
 * tab holding the old version open blocks that upgrade: then onBlocked is called and the answer
 * is null at once, rather than a page that waits (the upgrade goes on once that tab closes).
 */
export function openMediaDb(
  factory: IDBFactory | undefined = globalThis.indexedDB,
  timeoutMs = OPEN_TIMEOUT_MS,
  onBlocked?: () => void,
): Promise<IdbBlobStore | null> {
  return new Promise((resolve) => {
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (db: IDBDatabase | null) => {
      if (done) {
        db?.close();
        return;
      } // answered after the time-out or the block: not used, so closed
      done = true;
      clearTimeout(timer);
      resolve(db ? new IdbBlobStore(db) : null);
    };
    timer = setTimeout(() => finish(null), timeoutMs);
    const createStore = (db: IDBDatabase) => {
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'info.id' });
    };
    try {
      if (!factory) return finish(null);
      const req = factory.open(MEDIA_DB);
      req.onupgradeneeded = () => createStore(req.result);
      req.onerror = () => finish(null);
      req.onsuccess = () => {
        const db = req.result;
        if (db.objectStoreNames.contains(STORE)) return finish(db);
        const version = db.version + 1;
        db.close(); // its own connection would block the upgrade
        const up = factory.open(MEDIA_DB, version);
        up.onupgradeneeded = () => createStore(up.result);
        up.onsuccess = () => finish(up.result);
        up.onerror = () => finish(null);
        up.onblocked = () => {
          onBlocked?.();
          finish(null);
        };
      };
    } catch {
      finish(null); // some private windows throw at open
    }
  });
}

/**
 * Deletes the media database (the demo's reset). Closes this page's own connection
 * first, or the delete would wait on it. "blocked": another tab still has it open
 * (the delete goes on once that tab closes); it never waits longer than the time-out.
 */
export function deleteMediaDb(
  factory: IDBFactory | undefined = globalThis.indexedDB,
  open: IdbBlobStore | null = null,
  timeoutMs = DELETE_TIMEOUT_MS,
): Promise<'deleted' | 'blocked' | 'failed'> {
  open?.close();
  return new Promise((resolve) => {
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (r: 'deleted' | 'blocked' | 'failed') => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        resolve(r);
      }
    };
    timer = setTimeout(() => finish('blocked'), timeoutMs);
    try {
      if (!factory) return finish('failed');
      const req = factory.deleteDatabase(MEDIA_DB);
      req.onsuccess = () => finish('deleted');
      req.onerror = () => finish('failed');
      req.onblocked = () => finish('blocked');
    } catch {
      finish('failed');
    }
  });
}
