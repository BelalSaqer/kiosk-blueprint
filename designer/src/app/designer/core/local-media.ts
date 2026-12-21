import { KfLocalError, isQuotaError } from './local-designs';
import { DEMO_MEDIA_LIMITS, SNIFF_BYTES, sniffMedia } from './media';
import { KfMediaInfo, KfWords } from './models';
import { cutText } from './text';

/**
 * The pictures and videos of the demo build, kept in the browser. The same
 * checks as the server (the type list and first bytes of server/MediaTypes.cs, the clean
 * file name and sizes) plus the demo's smaller size limit. Pure logic: the
 * store comes in from outside (IndexedDB in the browser, memory in tests).
 */

/** One kept file: what it is, its bytes, and when it was kept (ms; missing on files kept before this was recorded). */
export interface KfStoredMedia {
  info: KfMediaInfo;
  blob: Blob;
  savedAt?: number;
}

/**
 * How long a file no design uses is kept, as on the server: a file belongs to a design only once
 * the design is saved, so a file uploaded in an editing session still open survives a delete.
 */
export const MEDIA_GRACE_MS = 24 * 60 * 60 * 1000;

/** What the media need from a store of files; state/idb-blob-store.ts is the IndexedDB one. */
export interface KfBlobStore {
  put(media: KfStoredMedia): Promise<void>;
  get(id: string): Promise<KfStoredMedia | null>;
  ids(): Promise<string[]>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export const MEDIA_ERRORS = {
  unavailable: {
    ar: 'الصور والفيديوهات غير متاحة في هذا المتصفح (ربما بسبب التصفح الخاص). باقي المصمم يعمل.',
    en: 'Pictures and videos are not available in this browser (private browsing may block them). The rest of the designer works.',
  },
  blocked: {
    ar: 'الصور والفيديوهات مشغولة في تبويب آخر للديمو. أغلق تبويبات الديمو الأخرى ثم أعد تحميل الصفحة.',
    en: 'Pictures and videos are held by another demo tab. Close the other demo tabs, then reload the page.',
  },
  badType: {
    ar: 'اختر صورة PNG أو JPEG أو WebP أو GIF، أو فيديو MP4 أو MOV أو M4V أو WebM أو MKV أو AVI.',
    en: 'Choose a PNG, JPEG, WebP or GIF picture, or an MP4, MOV, M4V, WebM, MKV or AVI video.',
  },
  mismatch: { ar: 'الملف ليس كما يقول نوعه.', en: 'The file is not what its type says.' },
  imageTooBig: {
    ar: 'هذه الصورة أكبر من حد الديمو (٥ ميجا). النسخة الكاملة تقبل حتى ١٠٠ ميجا.',
    en: 'This picture is over the demo limit (5 MB). The full version takes up to 100 MB.',
  },
  videoTooBig: {
    ar: 'هذا الفيديو أكبر من حد الديمو (٢٠ ميجا). النسخة الكاملة تقبل حتى ١٠٠ ميجا.',
    en: 'This video is over the demo limit (20 MB). The full version takes up to 100 MB.',
  },
  storageFull: {
    ar: 'امتلأت مساحة الصور والفيديوهات في هذا المتصفح. احذف تصميماً أو أعد ضبط الديمو، ثم حاول مرة أخرى.',
    en: "This browser's space for pictures and videos is full. Delete a design or reset the demo, then try again.",
  },
  storageRefused: {
    ar: 'رفض المتصفح حفظ الملف.',
    en: 'The browser refused to keep the file.',
  },
} satisfies Record<string, KfWords>;

/** A file to keep: its bytes, name and type, and the size the browser measured. */
export interface KfMediaInput {
  /** Kept when a file is opened (the design refers to it by this id); a new one otherwise. */
  id?: string;
  blob: Blob;
  fileName: string;
  type: string;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
}

/** As the server: the name without folders, trimmed, at most 200 characters, else "file". */
export function cleanFileName(name: string): string {
  const n = (name.split(/[\\/]/).pop() ?? '').trim();
  return n ? cutText(n, 200) : 'file';
}

const positive = (v: number | null | undefined) => (v && v > 0 && v < 100_000 ? v : null);
const seconds = (v: number | null | undefined) => (v && v > 0 && v < 86_400 ? v : null);
const cleanType = (type: string) => type.split(';')[0].trim().toLowerCase();

export class KfLocalMedia {
  /**
   * store: null when the browser offers no IndexedDB (or another tab holds it); the media are then
   * off and the rest works, and `off` is what an upload is told (not available, or held elsewhere).
   */
  constructor(
    private readonly store: KfBlobStore | null,
    private readonly newId: () => string = () => crypto.randomUUID(),
    private readonly now: () => number = () => Date.now(),
    private readonly off: KfWords = MEDIA_ERRORS.unavailable,
  ) {}

  get available(): boolean {
    return this.store !== null;
  }

  /** Throws the clear refusal (not available, or held by another tab) when the media are off. */
  ensureAvailable(): void {
    this.need();
  }

  /** Checks a file as the server does (type, first bytes), and against the demo's limit; returns its kind. */
  async check(blob: Blob, type: string): Promise<'image' | 'video'> {
    const head = new Uint8Array(await blob.slice(0, SNIFF_BYTES).arrayBuffer());
    const kind = sniffMedia(type, head);
    if (kind === 'badType') throw new KfLocalError(MEDIA_ERRORS.badType);
    if (kind === 'mismatch') throw new KfLocalError(MEDIA_ERRORS.mismatch);
    if (blob.size > DEMO_MEDIA_LIMITS[kind])
      throw new KfLocalError(kind === 'image' ? MEDIA_ERRORS.imageTooBig : MEDIA_ERRORS.videoTooBig, 413);
    return kind;
  }

  /** Keeps a file after checking it; returns what it is. */
  async add(input: KfMediaInput): Promise<KfMediaInfo> {
    const store = this.need();
    const type = cleanType(input.type);
    const kind = await this.check(input.blob, type);
    const info: KfMediaInfo = {
      id: (input.id ?? this.newId()).toLowerCase(),
      fileName: cleanFileName(input.fileName),
      contentType: type,
      size: input.blob.size,
      kind,
      width: positive(input.width),
      height: positive(input.height),
      durationSeconds: seconds(input.duration),
    };
    const blob = input.blob.type === type ? input.blob : new Blob([input.blob], { type });
    try {
      await store.put({ info, blob, savedAt: this.now() });
    } catch (e) {
      throw new KfLocalError(isQuotaError(e) ? MEDIA_ERRORS.storageFull : MEDIA_ERRORS.storageRefused, 507);
    }
    return info;
  }

  /** A kept file, or null (missing, media off, or the store would not read). */
  async get(id: string): Promise<KfStoredMedia | null> {
    if (!this.store) return null;
    try {
      return await this.store.get(id.toLowerCase());
    } catch {
      return null;
    }
  }

  /** What each kept file of these ids is; missing ones are left out. */
  async info(ids: Iterable<string>): Promise<Map<string, KfMediaInfo>> {
    const out = new Map<string, KfMediaInfo>();
    for (const id of ids) {
      const m = await this.get(id);
      if (m) out.set(id.toLowerCase(), m.info);
    }
    return out;
  }

  /**
   * Deletes the files no design uses and that are older than MEDIA_GRACE_MS (as the server does
   * after a delete); returns their ids. A file kept before its time was recorded counts as old.
   */
  async prune(used: ReadonlySet<string>): Promise<string[]> {
    if (!this.store) return [];
    const gone: string[] = [];
    for (const id of await this.store.ids()) {
      if (used.has(id.toLowerCase())) continue;
      const savedAt = (await this.store.get(id))?.savedAt;
      if (savedAt !== undefined && this.now() - savedAt < MEDIA_GRACE_MS) continue;
      await this.store.delete(id);
      gone.push(id);
    }
    return gone;
  }

  async clear(): Promise<void> {
    await this.store?.clear();
  }

  private need(): KfBlobStore {
    if (!this.store) throw new KfLocalError(this.off, 503);
    return this.store;
  }
}

/** Bytes as base64, for a design file's data: addresses (in slices, so a big video does not overflow the call stack). */
export function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** base64 as bytes, or null when it is not base64 (the server skips such a file). */
export function base64ToBytes(b64: string): Uint8Array | null {
  let s: string;
  try {
    s = atob(b64);
  } catch {
    return null;
  }
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
