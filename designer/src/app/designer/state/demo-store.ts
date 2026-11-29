import { Injectable, inject } from '@angular/core';
import { Lang } from './lang';
import { DesignStore } from './store';
import { KfDemoControls } from './demo';
import { KfKeyValue, KfLocalDesigns, KfLocalError, KfMemoryStorage } from '../core/local-designs';
import { buildDesignFile, designFileName, parseDesignFile } from '../core/design-file';
import { KfDesign, KfDesignRow, KfMediaInfo, KfMediaUpload, KfObject, KfPreset } from '../core/models';

/**
 * The designs kept in this browser only, for the demo build (no server). The
 * rules live in core/local-designs.ts; this class connects them to the browser
 * (localStorage, file downloads) and puts refusals in the designer's language.
 */
@Injectable({ providedIn: 'root' })
export class DemoDesignStore extends DesignStore implements KfDemoControls {
  private readonly s = inject(Lang);
  private readonly kv = browserStorage();
  readonly persistent = !(this.kv instanceof KfMemoryStorage);
  private readonly local = new KfLocalDesigns(this.kv, () => this.catalog());

  // ── Designs ──

  rows(): Promise<KfDesignRow[]> {
    return this.run(async () => {
      await this.local.seedOnce(this.s.t('مطعم تجريبي', 'Sample restaurant'));
      return this.local.rows();
    });
  }

  design(id: string): Promise<KfDesign> { return this.run(() => this.local.get(id)); }

  create(name: string, preset: KfPreset, description: string | null): Promise<string> {
    return this.run(() => this.local.create(name, preset, description));
  }

  save(id: string, draft: KfObject): Promise<void> { return this.run(() => { this.local.save(id, draft); }); }
  duplicate(id: string, name: string): Promise<string> { return this.run(() => this.local.duplicate(id, name)); }
  rename(id: string, name: string, description: string | null): Promise<void> { return this.run(() => this.local.rename(id, name, description)); }
  remove(id: string): Promise<void> { return this.run(() => this.local.remove(id)); }

  // ── Download and open a design file (built here instead of by the server, in the same format) ──

  download(id: string): Promise<void> {
    return this.run(() => {
      const d = this.local.raw(id);
      saveFile(new Blob([JSON.stringify(buildDesignFile(d))], { type: 'application/json' }), designFileName(d.name));
    });
  }

  open(file: File): Promise<string> {
    return this.run(async () => {
      const f = parseDesignFile(await file.text());
      return this.local.add(f.name, f.description, f.basePreset, f.config);
    });
  }

  // ── Media (kept in IndexedDB: the next step) ──

  uploadMedia(_file: File): Promise<KfMediaUpload> {
    return Promise.reject(new Error(this.s.t('رفع الصور والفيديوهات غير متاح في الديمو بعد.', 'Pictures and videos cannot be added in the demo yet.')));
  }

  async mediaUrls(_config: unknown): Promise<Record<string, string>> { return {}; }
  async mediaInfo(_config: unknown): Promise<Map<string, KfMediaInfo>> { return new Map(); }

  /** Runs one step; a refusal comes back in the designer's language. */
  private async run<T>(step: () => T | Promise<T>): Promise<T> {
    try { return await step(); }
    catch (e) { throw e instanceof KfLocalError ? new Error(this.s.t(e.words.ar, e.words.en)) : e; }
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
