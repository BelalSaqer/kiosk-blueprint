// Shared by the component specs (*.ui.spec.ts): the real catalog, a store kept in memory, the
// designer's language, and a few ways to find and use what the page shows.
import { Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import catalogJson from '../../public/catalog.json';
import { KfHttpError, mediaIdsOf, normalize } from '../app/designer/core/design';
import { KfCatalog, KfDesign, KfDesignRow, KfMediaInfo, KfMediaUpload, KfObject, KfPreset } from '../app/designer/core/models';
import { Lang } from '../app/designer/state/lang';
import { DesignStore } from '../app/designer/state/store';

/** A fresh copy of the catalog the app ships. */
export function testCatalog(): KfCatalog {
  return structuredClone(catalogJson) as unknown as KfCatalog;
}

/** A design as the store keeps it: normalized from a preset, with the changes given. */
export function testDesign(id: string, preset: KfPreset = 'demo', changes: KfObject = {}, name = `Design ${id}`): KfDesign {
  const draft = normalize(testCatalog(), structuredClone(changes), preset);
  return {
    id,
    name,
    description: null,
    basePreset: preset,
    createdAtUtc: '2026-01-01T00:00:00Z',
    updatedAtUtc: '2026-01-02T00:00:00Z',
    draft,
  };
}

/** What a test makes the next call of a store method do instead of answering. */
type Failure = Error | (() => Promise<never>);

/**
 * The designs and media in memory. Each call is recorded in `calls`; `failNext(method, error)` makes the
 * next call of that method fail; `hold(method)` keeps the next call waiting until its `release` runs.
 */
export class MemoryStore extends DesignStore {
  readonly designs = new Map<string, KfDesign>();
  readonly media = new Map<string, KfMediaInfo>();
  readonly calls: { method: string; args: unknown[] }[] = [];
  private readonly failures = new Map<string, Failure>();
  private readonly holds = new Map<string, Promise<void>>();
  private next = 1;

  constructor(...designs: KfDesign[]) {
    super();
    for (const d of designs) this.designs.set(d.id, structuredClone(d));
  }

  override catalog(): Promise<KfCatalog> {
    return this.run('catalog', [], () => testCatalog());
  }

  failNext(method: string, error: Error = new KfHttpError(500, null, '500 Internal Server Error')) {
    this.failures.set(method, error);
  }

  /** The next call of `method` waits; the returned function lets it go on. */
  hold(method: string): () => void {
    let release!: () => void;
    this.holds.set(method, new Promise<void>((r) => (release = r)));
    return release;
  }

  callsOf(method: string) {
    return this.calls.filter((c) => c.method === method).map((c) => c.args);
  }

  rows(): Promise<KfDesignRow[]> {
    return this.run('rows', [], () =>
      [...this.designs.values()]
        .sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc))
        .map((d) => ({
          id: d.id,
          name: d.name,
          description: d.description,
          basePreset: d.basePreset,
          updatedAtUtc: d.updatedAtUtc,
          colors: [],
        })),
    );
  }

  design(id: string): Promise<KfDesign> {
    return this.run('design', [id], () => {
      const d = this.designs.get(id);
      if (!d) throw new KfHttpError(404, 'Design not found.', 'Design not found.');
      return structuredClone(d);
    });
  }

  create(name: string, preset: KfPreset, description: string | null): Promise<string> {
    return this.run('create', [name, preset, description], () => {
      const id = `new-${this.next++}`;
      this.designs.set(id, { ...testDesign(id, preset, {}, name), description });
      return id;
    });
  }

  save(id: string, draft: KfObject): Promise<void> {
    return this.run('save', [id, structuredClone(draft)], () => {
      const d = this.designs.get(id);
      if (d) this.designs.set(id, { ...d, draft: structuredClone(draft) });
    });
  }

  duplicate(id: string, name: string): Promise<string> {
    return this.run('duplicate', [id, name], () => {
      const d = this.designs.get(id)!;
      const copy = `copy-${this.next++}`;
      this.designs.set(copy, { ...structuredClone(d), id: copy, name });
      return copy;
    });
  }

  rename(id: string, name: string, description: string | null): Promise<void> {
    return this.run('rename', [id, name, description], () => {
      const d = this.designs.get(id)!;
      this.designs.set(id, { ...d, name, description });
    });
  }

  remove(id: string): Promise<void> {
    return this.run('remove', [id], () => void this.designs.delete(id));
  }

  download(id: string): Promise<void> {
    return this.run('download', [id], () => undefined);
  }

  open(file: File): Promise<string> {
    return this.run('open', [file.name], () => {
      const id = `opened-${this.next++}`;
      this.designs.set(id, testDesign(id, 'neutral', {}, file.name.replace(/\.[^.]*$/, '')));
      return id;
    });
  }

  uploadMedia(file: File): Promise<KfMediaUpload> {
    return this.run('uploadMedia', [file.name], () => {
      const mediaId = `m${this.next++}`;
      const kind = file.type.startsWith('video/') ? 'video' : 'image';
      const info: KfMediaInfo = {
        id: mediaId,
        fileName: file.name,
        contentType: file.type,
        size: file.size,
        kind,
        width: 1080,
        height: 1920,
        durationSeconds: kind === 'video' ? 10 : null,
      };
      this.media.set(mediaId, info);
      return {
        mediaId,
        url: `media/${mediaId}`,
        fileName: file.name,
        contentType: file.type,
        size: file.size,
        kind,
        width: 1080,
        height: 1920,
        durationSeconds: info.durationSeconds,
        videoCodec: null,
      };
    });
  }

  mediaUrls(config: unknown): Promise<Record<string, string>> {
    return this.run('mediaUrls', [], () => Object.fromEntries([...mediaIdsOf(config)].map((id) => [id, `media/${id}`])));
  }

  mediaInfo(config: unknown): Promise<Map<string, KfMediaInfo>> {
    return this.run(
      'mediaInfo',
      [],
      () => new Map([...mediaIdsOf(config)].filter((id) => this.media.has(id)).map((id) => [id, this.media.get(id)!])),
    );
  }

  private async run<T>(method: string, args: unknown[], answer: () => T): Promise<T> {
    this.calls.push({ method, args });
    const held = this.holds.get(method);
    if (held) {
      this.holds.delete(method);
      await held;
    }
    const failure = this.failures.get(method);
    if (failure) {
      this.failures.delete(method);
      if (typeof failure === 'function') return failure();
      throw failure;
    }
    return answer();
  }
}

/** TestBed with the store, a router (the routes given, if any), the designer's language and the screen's size. Returns the store. */
export function setupUi(
  opts: { lang?: 'ar' | 'en'; store?: MemoryStore; providers?: Provider[]; routes?: Routes; width?: number; height?: number } = {},
): MemoryStore {
  const store = opts.store ?? new MemoryStore();
  (globalThis as { mediaSize?: [number, number] }).mediaSize = [opts.width ?? 1280, opts.height ?? 800];
  TestBed.configureTestingModule({
    providers: [
      { provide: DesignStore, useValue: store },
      provideRouter(opts.routes ?? [], withComponentInputBinding()),
      ...(opts.providers ?? []),
    ],
  });
  TestBed.inject(Lang).setArabic((opts.lang ?? 'en') === 'ar');
  return store;
}

/**
 * Lets pending promises and timers of 0 ms run, redrawing after each round. It does not wait for Angular to be
 * "stable": the preview's one-second tick never lets it be.
 */
export async function settle(f?: ComponentFixture<unknown>, rounds = 3): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await new Promise((r) => setTimeout(r, 0));
    f?.detectChanges();
  }
}

/** The text of an element, with its spaces made single. */
export function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Every element matching `selector` whose text contains `text` (or matches it). */
export function allByText<E extends Element = HTMLElement>(root: Element, selector: string, text: string | RegExp): E[] {
  return [...root.querySelectorAll<E>(selector)].filter((e) =>
    typeof text === 'string' ? textOf(e).includes(text) : text.test(textOf(e)),
  );
}

/** The one element matching `selector` with that text; fails the test when there is none. */
export function byText<E extends Element = HTMLElement>(root: Element, selector: string, text: string | RegExp): E {
  const found = allByText<E>(root, selector, text);
  if (!found.length) throw new Error(`No ${selector} with text ${String(text)} in: ${textOf(root).slice(0, 400)}`);
  return found[0];
}

/** The control whose aria-label (or label text) is `label`. */
export function byLabel<E extends Element = HTMLElement>(root: Element, label: string | RegExp): E {
  const match = (s: string | null) => s !== null && (typeof label === 'string' ? s === label : label.test(s));
  const el = [...root.querySelectorAll<E>('[aria-label],[title]')].find(
    (e) => match(e.getAttribute('aria-label')) || match(e.getAttribute('title')),
  );
  if (el) return el;
  const lab = [...root.querySelectorAll('label')].find((l) => match(textOf(l)));
  const target = lab?.htmlFor
    ? root.querySelector<E>(`#${CSS.escape(lab.htmlFor)}`)
    : (lab?.querySelector<E>('input,select,textarea,button') ?? null);
  if (!target) throw new Error(`No control labelled ${String(label)}`);
  return target;
}

/** Clicks an element and redraws. */
export async function click(f: ComponentFixture<unknown>, el: Element): Promise<void> {
  (el as HTMLElement).click();
  await settle(f);
}

/** Types into an input or text area as a person would (the value, then an input event), and redraws. */
export async function type(f: ComponentFixture<unknown>, el: Element, value: string): Promise<void> {
  const input = el as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await settle(f);
}

/** A file as a picker would give it. */
export function testFile(name: string, type: string, bytes = 16): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

/** The blob behind an object URL made in a test (ui-setup.ts). */
export function blobOfUrl(url: string): Blob | undefined {
  return (globalThis as { blobOfUrl?: (url: string) => Blob | undefined }).blobOfUrl?.(url);
}

/** Records the links clicked (downloads) from now on. */
export function recordLinks(): { href: string; download: string }[] {
  const list: { href: string; download: string }[] = [];
  (globalThis as { clickedLinks?: typeof list }).clickedLinks = list;
  return list;
}

/** One answer of the stubbed fetch: a JSON body (or none), a status, or a network failure. */
export type FetchAnswer = { status?: number; json?: unknown; text?: string } | 'offline';

/**
 * Replaces fetch: `route(method, url, body)` answers each call; every call is recorded. `catalog.json` answers with
 * the real catalog unless the route says otherwise. Undo with `restoreFetch()`.
 */
const realFetch = globalThis.fetch;

/** Puts the real fetch back (after `stubFetch`). */
export function restoreFetch() {
  globalThis.fetch = realFetch;
}

export function stubFetch(route: (method: string, url: string, body: unknown) => FetchAnswer | undefined) {
  const calls: { method: string; url: string; body: unknown; headers: Record<string, string> }[] = [];
  const fetchStub = async (input: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    calls.push({ method, url: input, body, headers: (init.headers ?? {}) as Record<string, string> });
    const a =
      route(method, input, body) ?? (input === 'catalog.json' ? { json: testCatalog() } : { status: 404, json: { error: 'Not found.' } });
    if (a === 'offline') throw new TypeError('Failed to fetch');
    const status = a.status ?? 200;
    const text = a.text ?? (a.json === undefined ? '' : JSON.stringify(a.json));
    return new Response(status === 204 ? null : text, {
      status,
      statusText: status >= 500 ? 'Server Error' : status === 404 ? 'Not Found' : 'OK',
    });
  };
  globalThis.fetch = fetchStub as typeof fetch;
  return calls;
}

/** Records the elements scrolled into view from now on (ui-setup.ts). */
export function recordScrolls(): Element[] {
  const list: Element[] = [];
  (globalThis as { scrolledTo?: Element[] }).scrolledTo = list;
  return list;
}

/**
 * The whole designer at an address (the app's own routes), with the store's designs (one restaurant design "d1",
 * "Corner", unless given); waits for the design to load. `el()` is the open page, `clickOn` clicks and redraws.
 */
export async function openApp(url: string, opts: { lang?: 'ar' | 'en'; store?: MemoryStore; width?: number; height?: number } = {}) {
  const { routes } = await import('../app/app.routes');
  const { RouterTestingHarness } = await import('@angular/router/testing');
  const store = opts.store ?? new MemoryStore(testDesign('d1', 'demo', {}, 'Corner'));
  setupUi({ lang: opts.lang, store, routes, width: opts.width, height: opts.height });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  await settle(harness.fixture, 6);
  const el = () => harness.routeNativeElement as HTMLElement;
  const go = async (to: string) => {
    await harness.navigateByUrl(to);
    await settle(harness.fixture, 6);
  };
  const clickOn = async (target: Element) => {
    (target as HTMLElement).click();
    await settle(harness.fixture, 6);
  };
  const { Router } = await import('@angular/router');
  return { harness, f: harness.fixture as ComponentFixture<unknown>, store, el, go, clickOn, router: TestBed.inject(Router) };
}
