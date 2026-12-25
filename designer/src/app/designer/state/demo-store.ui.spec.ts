import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoDesignStore } from './demo-store';
import { blobOfUrl, recordLinks, restoreFetch, setupUi, stubFetch } from '../../../testing/ui-harness';

/** A file that starts like a PNG picture, as the demo's type check reads it. */
const png = (name = 'logo.png', bytes = 64) => {
  const b = new Uint8Array(bytes);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return new File([b], name, { type: 'image/png' });
};

function store(lang: 'ar' | 'en' = 'en') {
  setupUi({ lang });
  return TestBed.inject(DemoDesignStore);
}

async function failure(p: Promise<unknown>): Promise<Error> {
  try {
    await p;
  } catch (e) {
    return e as Error;
  }
  throw new Error('expected a failure');
}

describe('DemoDesignStore (this browser: localStorage and IndexedDB)', () => {
  beforeEach(() => {
    localStorage.clear();
    stubFetch(() => undefined);
  });
  afterEach(async () => {
    await TestBed.inject(DemoDesignStore).reset();
    restoreFetch();
  });

  it('keeps its designs between page loads', () => expect(store().persistent).toBe(true));

  it('starts with one sample design, named in the designer’s language, once only', async () => {
    const s = store('ar');
    const rows = await s.rows();
    expect(rows.map((r) => [r.name, r.basePreset])).toEqual([['مطعم تجريبي', 'demo']]);
    await s.remove(rows[0].id);
    expect(await s.rows()).toEqual([]);
  });

  it('creates, saves, copies, renames and deletes designs', async () => {
    const s = store();
    await s.rows();
    const id = await s.create('Corner', 'cafe', 'Small');
    const d = await s.design(id);
    expect([d.name, d.description, d.basePreset]).toEqual(['Corner', 'Small', 'cafe']);
    await s.save(id, { ...d.draft, branding: { ...(d.draft['branding'] as object), brandName: 'Changed' } });
    expect(((await s.design(id)).draft['branding'] as Record<string, unknown>)['brandName']).toBe('Changed');
    const copy = await s.duplicate(id, 'Corner 2');
    await s.rename(copy, 'Second', 'Copy');
    expect((await s.rows()).map((r) => r.name).sort()).toEqual(['Corner', 'Sample restaurant', 'Second']);
    await s.remove(id);
    expect((await s.rows()).map((r) => r.name).sort()).toEqual(['Sample restaurant', 'Second']);
  });

  it('says in the designer’s language that a design is gone', async () => {
    const en = (await failure(store('en').design('nope'))).message;
    TestBed.resetTestingModule();
    const ar = (await failure(store('ar').design('nope'))).message;
    expect(en).not.toBe(ar);
    expect(ar).toMatch(/[\u0600-\u06ff]/);
  });

  it('keeps an uploaded picture and gives it an address, the same one each time', async () => {
    const s = store();
    const up = await s.uploadMedia(png());
    expect(up).toMatchObject({ fileName: 'logo.png', contentType: 'image/png', kind: 'image', videoCodec: null });
    expect(up.url).toMatch(/^blob:/);
    const draft = { branding: { logo: { mediaId: up.mediaId } } };
    expect(await s.mediaUrls(draft)).toEqual({ [up.mediaId]: up.url });
    expect((await s.mediaInfo(draft)).get(up.mediaId)).toMatchObject({ kind: 'image', fileName: 'logo.png' });
  });

  it('refuses a file that is not a picture or a video, in the designer’s language', async () => {
    expect((await failure(store('en').uploadMedia(new File(['hello'], 'notes.txt', { type: 'text/plain' })))).message).toBe(
      'Choose a PNG, JPEG, WebP or GIF picture, or an MP4, MOV, M4V, WebM, MKV or AVI video.',
    );
  });

  it('refuses a file whose bytes are not what its type says', async () => {
    expect((await failure(store().uploadMedia(new File([new Uint8Array(64)], 'fake.png', { type: 'image/png' })))).message).toBe(
      'The file is not what its type says.',
    );
  });

  it('downloads a design as one file with its pictures, which opens again as a new design', async () => {
    const s = store();
    await s.rows();
    const up = await s.uploadMedia(png());
    const id = await s.create('With logo', 'demo', null);
    const d = await s.design(id);
    await s.save(id, { ...d.draft, branding: { ...(d.draft['branding'] as object), logo: { mediaId: up.mediaId } } });
    const links = recordLinks();
    await s.download(id);
    expect(links).toHaveLength(1);
    expect(links[0].download).toMatch(/With logo/);
    const file = blobOfUrl(links[0].href)!;
    const parsed = JSON.parse(await file.text()) as { format: string; media: Record<string, { data: string }> };
    expect(parsed.format).toBe('kiosk-design');
    expect(parsed.media[up.mediaId].data).toMatch(/^data:image\/png;base64,/);

    await s.remove(id);
    // A file just uploaded outlives the design for a while (as on the server), so an undo or another tab still finds it.
    expect((await s.mediaInfo({ a: { mediaId: up.mediaId } })).size).toBe(1);
    const opened = await s.open(new File([await file.text()], 'with-logo.kiosk.json'));
    const back = await s.design(opened);
    expect(back.name).toBe('With logo');
    expect((await s.mediaInfo(back.draft)).get(up.mediaId)?.fileName).toBe('logo.png');
  });

  it('keeps the picture it already has when an opened file brings another under the same id', async () => {
    const s = store();
    const mine = await s.uploadMedia(png('mine.png'));
    const base64 = btoa(String.fromCharCode(...new Uint8Array(await png().arrayBuffer())));
    const file = {
      format: 'kiosk-design',
      name: 'From someone else',
      config: { branding: { logo: { mediaId: mine.mediaId } } },
      media: { [mine.mediaId]: { fileName: 'other.png', contentType: 'image/png', data: `data:image/png;base64,${base64}` } },
    };
    const id = await s.open(new File([JSON.stringify(file)], 'other.kiosk.json'));
    expect((await s.mediaInfo((await s.design(id)).draft)).get(mine.mediaId)?.fileName).toBe('mine.png');
  });

  it('refuses a design file without a name, and keeps none of its pictures', async () => {
    const s = store();
    const picture = '0f8fad5b-d9cb-469f-a165-70867728950e';
    const base64 = btoa(String.fromCharCode(...new Uint8Array(await png().arrayBuffer())));
    const file = {
      format: 'kiosk-design',
      name: '  ',
      config: { branding: { logo: { mediaId: picture } } },
      media: { [picture]: { fileName: 'logo.png', contentType: 'image/png', data: `data:image/png;base64,${base64}` } },
    };
    expect((await failure(s.open(new File([JSON.stringify(file)], 'unnamed.kiosk.json')))).message).toBe('The name is required.');
    expect((await s.mediaInfo({ a: { mediaId: picture } })).size).toBe(0);
  });

  it('refuses a file that is not a design, in the designer’s language', async () => {
    const en = (await failure(store('en').open(new File(['{"x":1}'], 'x.json')))).message;
    expect(en).toMatch(/design/i);
  });

  it('deletes, with an old design, the old files no other design uses', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-01T00:00:00Z') });
    try {
      const s = store();
      await s.rows();
      const shared = await s.uploadMedia(png('shared.png'));
      const own = await s.uploadMedia(png('own.png'));
      const a = await s.create('A', 'demo', null);
      const b = await s.duplicate(a, 'B');
      const logo = (id: string, mediaId: string) =>
        s.design(id).then((d) =>
          s.save(id, {
            ...d.draft,
            branding: { ...(d.draft['branding'] as object), logo: { mediaId } },
            welcome: { slides: [{ mediaId: own.mediaId }] },
          }),
        );
      await logo(a, shared.mediaId);
      await s.save(b, {
        ...(await s.design(b)).draft,
        branding: { ...((await s.design(b)).draft['branding'] as object), logo: { mediaId: shared.mediaId } },
      });
      vi.setSystemTime(new Date('2026-01-03T00:00:00Z'));
      await s.remove(a);
      const left = await s.mediaInfo({ x: { mediaId: shared.mediaId }, y: { mediaId: own.mediaId } });
      expect([...left.keys()]).toEqual([shared.mediaId]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('resets: every design and file goes, and the sample design comes back', async () => {
    const s = store();
    await s.rows();
    await s.create('Mine', 'cafe', null);
    const up = await s.uploadMedia(png());
    expect(await s.reset()).toBe('deleted');
    expect((await s.rows()).map((r) => r.name)).toEqual(['Sample restaurant']);
    expect((await s.mediaInfo({ x: { mediaId: up.mediaId } })).size).toBe(0);
  });
});
