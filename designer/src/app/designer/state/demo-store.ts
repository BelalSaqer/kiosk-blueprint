import { Injectable, inject } from '@angular/core';
import { Lang } from './lang';
import { DesignStore } from './store';
import { KfDemoControls } from './demo';
import { IdbBlobStore, deleteMediaDb, openMediaDb } from './idb-blob-store';
import { imageSize, videoSize } from './media-measure';
import { mediaIdsOf } from '../core/design';
import { KfKeyValue, KfLocalDesigns, KfLocalError, KfMemoryStorage, cleanName } from '../core/local-designs';
import { KfLocalMedia, MEDIA_ERRORS, base64ToBytes, bytesToBase64 } from '../core/local-media';
import { KfFileMedia, buildDesignFile, designFileName, parseDesignFile } from '../core/design-file';
import { DEMO_MEDIA_LIMITS_MB, mediaTypeOf } from '../core/media';
import { KfDesign, KfDesignRow, KfMediaInfo, KfMediaUpload, KfObject, KfPreset } from '../core/models';

/**
 * The designs kept in this browser only, for the demo build (no server). The
 * rules live in core/ (local-designs.ts, local-media.ts); this class connects
 * them to the browser (localStorage, IndexedDB, object URLs, file downloads)
 * and puts refusals in the designer's language.
 */
@Injectable({ providedIn: 'root' })
export class DemoDesignStore extends DesignStore implements KfDemoControls {
  private readonly s = inject(Lang);
  private readonly kv = browserStorage();
  readonly persistent = !(this.kv instanceof KfMemoryStorage);
  readonly mediaLimitsMb = DEMO_MEDIA_LIMITS_MB;
  private readonly local = new KfLocalDesigns(this.kv, () => this.catalog());
  /** The IndexedDB connection, opened on first use; null when the browser offers none. */
  private idb: Promise<IdbBlobStore | null> | null = null;
  private mediaP: Promise<KfLocalMedia> | null = null;
  /**
   * One object URL per kept file, made once and reused: a design opened again gets
   * the same address, so nothing piles up. Freed when the file is deleted.
   */
  private readonly urls = new Map<string, string>();

  // ── Designs ──

  rows(): Promise<KfDesignRow[]> {
    return this.run(async () => {
      await this.local.seedOnce(this.s.t('مطعم تجريبي', 'Sample restaurant'));
      return this.local.rows();
    });
  }

  design(id: string): Promise<KfDesign> {
    return this.run(() => this.local.get(id));
  }

  create(name: string, preset: KfPreset, description: string | null): Promise<string> {
    return this.run(() => this.local.create(name, preset, description));
  }

  save(id: string, draft: KfObject): Promise<void> {
    return this.run(() => {
      this.local.save(id, draft);
    });
  }
  duplicate(id: string, name: string): Promise<string> {
    return this.run(() => this.local.duplicate(id, name));
  }
  rename(id: string, name: string, description: string | null): Promise<void> {
    return this.run(() => this.local.rename(id, name, description));
  }

  /** Deletes a design, then the files no other design uses (as the server does). */
  remove(id: string): Promise<void> {
    return this.run(async () => {
      this.local.remove(id);
      const used = new Set<string>();
      for (const d of this.local.all()) mediaIdsOf(d.draft, used);
      for (const gone of await (await this.media()).prune(used)) this.forget(gone);
    });
  }

  // ── Download and open a design file (built here instead of by the server, in the same format) ──

  download(id: string): Promise<void> {
    return this.run(async () => {
      const d = this.local.raw(id);
      const media = await this.media();
      const files: Record<string, KfFileMedia> = {};
      for (const mid of mediaIdsOf(d.draft)) {
        const m = await media.get(mid);
        if (!m) continue; // as the server: a missing file is left out
        files[mid] = {
          fileName: m.info.fileName,
          contentType: m.info.contentType,
          data: `data:${m.info.contentType};base64,${bytesToBase64(new Uint8Array(await m.blob.arrayBuffer()))}`,
        };
      }
      saveFile(new Blob([JSON.stringify(buildDesignFile(d, files))], { type: 'application/json' }), designFileName(d.name));
    });
  }

  /**
   * Adds a design from a file. Every picture and video is checked before anything
   * is kept, so a refused file leaves nothing half-added. Without IndexedDB the
   * design still opens, without its media.
   */
  open(file: File): Promise<string> {
    return this.run(async () => {
      const f = parseDesignFile(await file.text());
      const name = cleanName(f.name); // before any file is kept: a file without a name leaves nothing behind
      const media = await this.media();
      const keep: { id: string; fileName: string; blob: Blob }[] = [];
      if (media.available) {
        for (const m of f.media) {
          const bytes = base64ToBytes(m.base64);
          if (!bytes) continue; // as the server: not base64, skipped
          const blob = new Blob([bytes as BlobPart], { type: m.contentType });
          try {
            await media.check(blob, m.contentType);
          } catch (e) {
            throw e instanceof KfLocalError
              ? new KfLocalError({ ar: `${m.fileName}: ${e.words.ar}`, en: `${m.fileName}: ${e.words.en}` }, e.status)
              : e;
          }
          keep.push({ id: m.id, fileName: m.fileName, blob });
        }
      }
      for (const m of keep) {
        // A file already kept under this id stays, as on the server: other designs may show it.
        if (await media.get(m.id.toLowerCase())) continue;
        await media.add({ id: m.id, blob: m.blob, fileName: m.fileName, type: m.blob.type });
      }
      return this.local.add(name, f.description, f.basePreset, f.config);
    });
  }

  // ── Media ──

  /** Keeps a picture or video in IndexedDB, with the size the browser measured (as the server build sends it). */
  uploadMedia(file: File): Promise<KfMediaUpload> {
    return this.run(async () => {
      const media = await this.media();
      media.ensureAvailable();
      // AVI and MKV often come without a type, or with another spelling: the one their name gives.
      const type = mediaTypeOf(file.name, file.type || '');
      const kind = await media.check(file, type);
      const size = kind === 'image' ? await imageSize(file) : await videoSize(file);
      const m = await media.add({ blob: file, fileName: file.name, type, width: size.width, height: size.height, duration: size.duration });
      return {
        mediaId: m.id,
        url: this.urlOf(m.id, file),
        fileName: m.fileName,
        contentType: m.contentType,
        size: m.size,
        kind: m.kind,
        width: m.width,
        height: m.height,
        durationSeconds: m.durationSeconds,
        videoCodec: null,
      };
    });
  }

  /** Addresses of the media a configuration uses: object URLs of the kept files (missing ones are left out). */
  async mediaUrls(config: unknown): Promise<Record<string, string>> {
    const media = await this.media();
    const out: Record<string, string> = {};
    for (const id of mediaIdsOf(config)) {
      if (this.urls.has(id)) {
        out[id] = this.urls.get(id)!;
        continue;
      }
      const m = await media.get(id);
      if (m) out[id] = this.urlOf(id, m.blob);
    }
    return out;
  }

  /** What each media file a configuration uses is (missing ones are left out). */
  async mediaInfo(config: unknown): Promise<Map<string, KfMediaInfo>> {
    return (await this.media()).info(mediaIdsOf(config));
  }

  // ── Reset ──

  /**
   * Deletes every design and file the demo kept. The designs go at once; the files go
   * with the database, after this page's own connection is closed (deleteMediaDb).
   */
  async reset(): Promise<'deleted' | 'blocked' | 'failed'> {
    this.local.clearAll();
    for (const id of [...this.urls.keys()]) this.forget(id);
    const open = this.idb ? await this.idb : null;
    this.idb = null;
    this.mediaP = null;
    return deleteMediaDb(typeof indexedDB === 'undefined' ? undefined : indexedDB, open);
  }

  // ── Helpers ──

  private media(): Promise<KfLocalMedia> {
    // Another demo tab holding the database open can block it: then an upload says so, not "not available".
    let blocked = false;
    this.idb ??= openMediaDb(typeof indexedDB === 'undefined' ? undefined : indexedDB, undefined, () => {
      blocked = true;
    });
    this.mediaP ??= this.idb.then(
      (db) => new KfLocalMedia(db, undefined, undefined, blocked ? MEDIA_ERRORS.blocked : MEDIA_ERRORS.unavailable),
    );
    return this.mediaP;
  }

  private urlOf(id: string, blob: Blob): string {
    let url = this.urls.get(id);
    if (!url) {
      url = URL.createObjectURL(blob);
      this.urls.set(id, url);
    }
    return url;
  }

  /** A deleted file's address is freed, so the browser lets go of its bytes. */
  private forget(id: string) {
    const url = this.urls.get(id);
    if (url) URL.revokeObjectURL(url);
    this.urls.delete(id);
  }

  /** Runs one step; a refusal comes back in the designer's language. */
  private async run<T>(step: () => T | Promise<T>): Promise<T> {
    try {
      return await step();
    } catch (e) {
      throw e instanceof KfLocalError ? new Error(this.s.t(e.words.ar, e.words.en)) : e;
    }
  }
}

/** localStorage, or memory when the browser refuses it (the designer still works; designs last until a reload). */
function browserStorage(): KfKeyValue {
  try {
    const s = window.localStorage;
    s.getItem('kiosk-demo.probe');
    return s;
  } catch {
    return new KfMemoryStorage();
  }
}

/** Hands the browser a file to save. */
function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Freed once the browser has taken the file; at once could cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
