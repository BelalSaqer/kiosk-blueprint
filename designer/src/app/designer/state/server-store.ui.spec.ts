import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { ServerDesignStore } from './server-store';
import { KfHttpError } from '../core/design';
import { Lang } from './lang';
import { recordLinks, restoreFetch, setupUi, stubFetch, testCatalog, testFile } from '../../../testing/ui-harness';

function store(lang: 'ar' | 'en' = 'en') {
  setupUi({ lang });
  return TestBed.inject(ServerDesignStore);
}

/** The error a promise fails with. */
async function failure(p: Promise<unknown>): Promise<Error> {
  try {
    await p;
  } catch (e) {
    return e as Error;
  }
  throw new Error('expected a failure');
}

describe('ServerDesignStore (the designer server, over a stubbed fetch)', () => {
  afterEach(() => restoreFetch());

  it('lists the designs, marking each call as the designer’s own', async () => {
    const calls = stubFetch((m, url) => (m === 'GET' && url === 'api/designs' ? { json: [{ id: 'a', name: 'A' }] } : undefined));
    expect(await store().rows()).toEqual([{ id: 'a', name: 'A' }]);
    expect(calls[0].headers['X-Requested-With']).toBe('XMLHttpRequest');
  });

  it('brings a loaded design up to the catalog, and reads an unknown preset as the neutral one', async () => {
    stubFetch((_m, url) =>
      url === 'api/designs/a%2Fb'
        ? { json: { id: 'a/b', name: 'A', basePreset: 'something', draft: { branding: { brandName: 'Kept' } } } }
        : undefined,
    );
    const d = await store().design('a/b');
    expect(d.basePreset).toBe('neutral');
    expect((d.draft['branding'] as Record<string, unknown>)['brandName']).toBe('Kept');
    expect(d.draft['localization']).toBeDefined();
  });

  it('creates a design from its preset, with the whole draft', async () => {
    const calls = stubFetch((m, url) => (m === 'POST' && url === 'api/designs' ? { status: 201, json: { id: 'new' } } : undefined));
    expect(await store().create('Corner', 'cafe', 'Small')).toBe('new');
    const body = calls.find((c) => c.url === 'api/designs')!.body as Record<string, unknown>;
    expect(body).toMatchObject({ name: 'Corner', description: 'Small', basePreset: 'cafe' });
    expect(Object.keys(body['draft'] as object).length).toBeGreaterThan(3);
    expect(testCatalog().properties.length).toBeGreaterThan(0);
  });

  it('saves, copies, renames and deletes at the design’s own address', async () => {
    const calls = stubFetch((m) => (m === 'POST' ? { json: { id: 'copy' } } : { status: 204 }));
    const s = store();
    await s.save('x y', { a: 1 });
    expect(await s.duplicate('x y', 'Copy')).toBe('copy');
    await s.rename('x y', 'New', null);
    await s.remove('x y');
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'PUT api/designs/x%20y',
      'POST api/designs/x%20y/duplicate',
      'POST api/designs/x%20y/rename',
      'DELETE api/designs/x%20y',
    ]);
    expect(calls.map((c) => c.body)).toEqual([{ draft: { a: 1 } }, { name: 'Copy' }, { name: 'New', description: null }, undefined]);
  });

  it('gives a refusal the server explained in its own words, with its status', async () => {
    stubFetch(() => ({ status: 409, json: { error: 'A design with this name exists.' } }));
    const e = await failure(store().rename('a', 'Taken', null));
    expect(e).toBeInstanceOf(KfHttpError);
    expect((e as KfHttpError).status).toBe(409);
    expect((e as KfHttpError).serverMessage).toBe('A design with this name exists.');
    expect(e.message).toBe('A design with this name exists.');
  });

  it('gives the status line when the answer has no words', async () => {
    stubFetch(() => ({ status: 500, text: '<html>oops</html>' }));
    const e = (await failure(store().rows())) as KfHttpError;
    expect([e.status, e.serverMessage, e.message]).toEqual([500, null, '500 Server Error']);
  });

  it('says the server could not be reached, in the designer’s language', async () => {
    stubFetch(() => 'offline');
    expect((await failure(store('en').rows())).message).toBe('The designer server could not be reached.');
    TestBed.resetTestingModule();
    expect((await failure(store('ar').rows())).message).toBe('تعذّر الوصول لخادم المصمّم.');
  });

  it('downloads a design through a link to its file', async () => {
    const links = recordLinks();
    await store().download('a b');
    expect(links).toHaveLength(1);
    expect(links[0].href).toMatch(/api\/designs\/a%20b\/file$/);
    expect(document.querySelectorAll('a').length).toBe(0);
  });

  it('opens a design file by sending what it holds, and refuses a file that is not JSON', async () => {
    const calls = stubFetch((m, url) => (m === 'POST' && url === 'api/designs/file' ? { json: { id: 'opened' } } : undefined));
    const s = store();
    const file = new File([JSON.stringify({ format: 'kiosk-design', name: 'X' })], 'x.kiosk.json', { type: 'application/json' });
    expect(await s.open(file)).toBe('opened');
    expect(calls.at(-1)!.body).toEqual({ format: 'kiosk-design', name: 'X' });
    expect((await failure(s.open(new File(['not json'], 'x.txt')))).message).toBe('This file is not a kiosk design.');
  });

  it('uploads a picture as a form, and gives back its details with the id in lower case', async () => {
    const calls = stubFetch((m, url) =>
      m === 'POST' && url === 'api/media'
        ? {
            json: {
              mediaId: 'ABC',
              url: 'media/abc',
              fileName: 'logo.png',
              contentType: 'image/png',
              size: 16,
              kind: 'image',
              width: null,
              height: null,
              durationSeconds: null,
            },
          }
        : undefined,
    );
    const up = await store().uploadMedia(testFile('logo.png', 'image/png'));
    expect(up).toMatchObject({ mediaId: 'abc', url: 'media/abc', kind: 'image', videoCodec: null });
    const form = calls.at(-1)!.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect((form.get('file') as File).name).toBe('logo.png');
  });

  it('refuses a file that is neither a picture nor a video before sending anything', async () => {
    const calls = stubFetch(() => undefined);
    expect((await failure(store().uploadMedia(testFile('notes.txt', 'text/plain')))).message).toBe('Choose a picture or a video.');
    expect(calls).toEqual([]);
  });

  it('says why it refuses a file in Arabic when the designer is in Arabic', async () => {
    const calls = stubFetch(() => undefined);
    const s = store('ar');
    expect((await failure(s.open(new File(['not json'], 'x.txt')))).message).toBe('هذا الملف ليس تصميم كشك.');
    expect((await failure(s.uploadMedia(testFile('notes.txt', 'text/plain')))).message).toBe('اختر صورة أو فيديو.');
    expect(calls).toEqual([]);
  });

  it('gives each media file of a design its address', async () => {
    const draft = { branding: { logo: { mediaId: 'm1' } }, welcome: { slides: [{ mediaId: 'm 2' }] } };
    expect(await store().mediaUrls(draft)).toEqual({ m1: 'media/m1', 'm 2': 'media/m%202' });
  });

  it('reads each media file’s details, and leaves out one the server does not have', async () => {
    stubFetch((_m, url) =>
      url === 'api/media/m1'
        ? { json: { fileName: 'a.mp4', contentType: 'video/mp4', size: 9, kind: 'video', width: 1080, height: 1920, durationSeconds: 12 } }
        : { status: 404 },
    );
    const info = await store().mediaInfo({ a: { mediaId: 'm1' }, b: { mediaId: 'm2' } });
    expect(info.get('m1')).toMatchObject({ id: 'm1', kind: 'video', durationSeconds: 12 });
    expect(info.has('m2')).toBe(false);
  });

  it('does not take a server that could not answer for a missing file', async () => {
    const s = store();
    stubFetch((_m, url) => (url === 'api/media/m1' ? { status: 500 } : { status: 404 }));
    expect((await failure(s.mediaInfo({ a: { mediaId: 'm1' } }))).message).toMatch(/^500/);
    stubFetch(() => 'offline');
    expect((await failure(s.mediaInfo({ a: { mediaId: 'm1' } }))).message).toBe('The designer server could not be reached.');
  });

  it('reads the catalog once per visit, and again after a failed read', async () => {
    let fail = true;
    const calls = stubFetch((_m, url) => (url === 'catalog.json' && fail ? { status: 503 } : undefined));
    const s = store();
    expect((await failure(s.catalog())).message).toBe('catalog.json: 503');
    fail = false;
    await s.catalog();
    await s.catalog();
    expect(calls.filter((c) => c.url === 'catalog.json')).toHaveLength(2);
    expect(TestBed.inject(Lang).arabic()).toBe(false);
  });
});
