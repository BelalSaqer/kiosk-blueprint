import { Injectable, inject } from '@angular/core';
import { Lang } from './lang';
import { KfHttpError, mediaIdsOf, normalize } from '../core/design';
import { mediaTypeOf } from '../core/media';
import { KfCatalog, KfDesign, KfDesignRow, KfMediaInfo, KfMediaUpload, KfObject, KfPreset } from '../core/models';

const asPreset = (p: unknown): KfPreset => (p === 'demo' || p === 'cafe' ? p : 'neutral');

/**
 * The designs and their media, kept by the designer's server (server/). Every
 * address is relative, so the designer works under whatever path the server
 * serves it from.
 */
@Injectable({ providedIn: 'root' })
export class DesignStore {
  private readonly s = inject(Lang);
  private catalogP: Promise<KfCatalog> | null = null;

  /** The catalog, read once per visit. */
  catalog(): Promise<KfCatalog> {
    this.catalogP ??= fetch('catalog.json')
      .then((r) => { if (!r.ok) throw new Error(`catalog.json: ${r.status}`); return r.json() as Promise<KfCatalog>; })
      .catch((e) => { this.catalogP = null; throw e; });
    return this.catalogP;
  }

  // ── Designs ──

  rows(): Promise<KfDesignRow[]> { return this.call<KfDesignRow[]>('GET', 'api/designs'); }

  async design(id: string): Promise<KfDesign> {
    const d = await this.call<KfDesign>('GET', `api/designs/${encodeURIComponent(id)}`);
    const preset = asPreset(d.basePreset);
    return { ...d, basePreset: preset, draft: normalize(await this.catalog(), d.draft ?? {}, preset) };
  }

  async create(name: string, preset: KfPreset, description: string | null): Promise<string> {
    const draft = normalize(await this.catalog(), {}, preset);
    return (await this.call<{ id: string }>('POST', 'api/designs', { name, description, basePreset: preset, draft })).id;
  }

  async save(id: string, draft: KfObject): Promise<void> {
    await this.call('PUT', `api/designs/${encodeURIComponent(id)}`, { draft });
  }

  async duplicate(id: string, name: string): Promise<string> {
    return (await this.call<{ id: string }>('POST', `api/designs/${encodeURIComponent(id)}/duplicate`, { name })).id;
  }

  async rename(id: string, name: string, description: string | null): Promise<void> {
    await this.call('POST', `api/designs/${encodeURIComponent(id)}/rename`, { name, description });
  }

  /** Deletes a design; the server drops the media no other design uses. */
  async remove(id: string): Promise<void> {
    await this.call('DELETE', `api/designs/${encodeURIComponent(id)}`);
  }

  // ── Download and open a design file ──

  /** The design as one file: its settings and, inside it, every picture and video it uses. */
  download(id: string) {
    const a = document.createElement('a');
    a.href = `api/designs/${encodeURIComponent(id)}/file`;
    a.download = '';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /** Adds a design from a downloaded file; returns its id. */
  async open(file: File): Promise<string> {
    let body: unknown;
    try { body = JSON.parse(await file.text()); } catch { throw new Error('This file is not a kiosk design.'); }
    return (await this.call<{ id: string }>('POST', 'api/designs/file', body)).id;
  }

  // ── Media ──

  /** Sends a picture or video to the server, with the size the browser measured. */
  async uploadMedia(file: File): Promise<KfMediaUpload> {
    // AVI and MKV often come without a type, or with another spelling: the server takes the one their name gives.
    const type = mediaTypeOf(file.name, file.type || '');
    const kind = type.startsWith('video/') ? 'video' : type.startsWith('image/') ? 'image' : null;
    if (!kind) throw new Error('Choose a picture or a video.');
    const size = kind === 'image' ? await imageSize(file) : await videoSize(file);
    const form = new FormData();
    form.append('file', type === file.type ? file : new Blob([file], { type }), file.name);
    if (size.width) form.append('width', String(size.width));
    if (size.height) form.append('height', String(size.height));
    if (size.duration) form.append('duration', String(size.duration));
    const m = await this.call<{ mediaId: string; url: string; fileName: string; contentType: string; size: number; kind: string;
      width: number | null; height: number | null; durationSeconds: number | null }>('POST', 'api/media', form);
    return { mediaId: m.mediaId.toLowerCase(), url: m.url, fileName: m.fileName, contentType: m.contentType, size: m.size, kind: m.kind,
      width: m.width, height: m.height, durationSeconds: m.durationSeconds, videoCodec: null };
  }

  /** Addresses of the media a configuration uses. */
  async mediaUrls(config: unknown): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    for (const id of mediaIdsOf(config)) out[id] = `media/${encodeURIComponent(id)}`;
    return out;
  }

  /** What each media file a configuration uses is (missing ones are left out). */
  async mediaInfo(config: unknown): Promise<Map<string, KfMediaInfo>> {
    const out = new Map<string, KfMediaInfo>();
    for (const id of mediaIdsOf(config)) {
      const r = await fetch(`api/media/${encodeURIComponent(id)}`);
      if (!r.ok) continue;
      const m = await r.json() as { fileName: string; contentType: string; size: number; kind: string; width: number | null; height: number | null; durationSeconds: number | null };
      out.set(id, { id, fileName: m.fileName, contentType: m.contentType, size: m.size, kind: m.kind === 'video' ? 'video' : 'image',
        width: m.width, height: m.height, durationSeconds: m.durationSeconds });
    }
    return out;
  }

  /** One call to the server; its refusal comes back as an Error with the server's words. */
  private async call<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    let r: Response;
    try { r = await fetch(url, { method, headers, body: payload }); }
    catch { throw new Error(this.s.t('تعذّر الوصول لخادم المصمّم.', 'The designer server could not be reached.')); }
    if (!r.ok) {
      let said: string | null = null;
      try { said = ((await r.json()) as { error?: string }).error ?? null; } catch { /* not JSON */ }
      throw new KfHttpError(r.status, said, said ?? `${r.status} ${r.statusText}`);
    }
    return (r.status === 204 ? undefined : await r.json()) as T;
  }
}

async function imageSize(file: Blob): Promise<{ width: number | null; height: number | null; duration: null }> {
  try {
    const b = await createImageBitmap(file);
    const out = { width: b.width, height: b.height, duration: null };
    b.close();
    return out;
  } catch {
    return { width: null, height: null, duration: null };
  }
}

function videoSize(file: Blob): Promise<{ width: number | null; height: number | null; duration: number | null }> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (w: number | null, h: number | null, d: number | null) => { URL.revokeObjectURL(url); resolve({ width: w, height: h, duration: d }); };
    const timer = setTimeout(() => done(null, null, null), 8000);
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => { clearTimeout(timer); done(v.videoWidth || null, v.videoHeight || null, isFinite(v.duration) ? v.duration : null); };
    v.onerror = () => { clearTimeout(timer); done(null, null, null); };
    v.src = url;
  });
}
