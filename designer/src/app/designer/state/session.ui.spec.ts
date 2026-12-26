import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KfEditorSession } from './session';
import { KfHttpError } from '../core/design';
import { KfObject } from '../core/models';
import { MemoryStore, setupUi, settle, testDesign } from '../../../testing/ui-harness';

function session(opts: { lang?: 'ar' | 'en'; designs?: ReturnType<typeof testDesign>[] } = {}) {
  const store = new MemoryStore(...(opts.designs ?? [testDesign('d1', 'demo', {}, 'Corner')]));
  setupUi({ lang: opts.lang, store, providers: [KfEditorSession] });
  return { s: TestBed.inject(KfEditorSession), store };
}

const brand = (draft: KfObject) => draft['branding'] as Record<string, unknown>;

describe('KfEditorSession (one open design)', () => {
  afterEach(() => {
    localStorage.clear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('measures a picture kept without its size (from a design file), and still refuses one that is no picture', async () => {
    const ids = { good: 'aaaaaaaa-0000-4000-8000-000000000001', bad: 'aaaaaaaa-0000-4000-8000-000000000002' };
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        naturalWidth = 640;
        naturalHeight = 320;
        decode = () => (this.src.includes(ids.bad) ? Promise.reject(new Error('not a picture')) : Promise.resolve());
      },
    );
    const logoIssues = async (id: string) => {
      TestBed.resetTestingModule();
      const { s, store } = session({ designs: [testDesign('d1', 'demo', { branding: { logo: { mediaId: id } } })] });
      const file = { fileName: 'logo.png', contentType: 'image/png', size: 900, kind: 'image' as const };
      store.media.set(id, { id, ...file, width: null, height: null, durationSeconds: null });
      await s.load('d1');
      const live = s
        .issues()!
        .filter((i) => i.path === 'branding.logo')
        .map((i) => i.code);
      await s.validate();
      expect(
        s
          .issues()!
          .filter((i) => i.path === 'branding.logo')
          .map((i) => i.code),
      ).toEqual(live);
      return live;
    };
    expect(await logoIssues(ids.good)).toEqual([]);
    expect(await logoIssues(ids.bad)).toEqual(['format']);
  });

  it('loads a design with the catalog: an own copy of its draft, saved, and checked at once', async () => {
    const { s, store } = session();
    await s.load('d1');
    expect(s.catalog()).not.toBeNull();
    expect(s.design()?.name).toBe('Corner');
    expect(s.draft).toEqual(store.designs.get('d1')!.draft);
    expect(s.draft).not.toBe(store.designs.get('d1')!.draft);
    expect([s.dirty(), s.saveState()]).toEqual([false, 'saved']);
    expect(s.issues()).not.toBeNull();
  });

  it('shows the preview in the language the kiosk would start in', async () => {
    const { s } = session({
      designs: [
        testDesign('en', 'neutral', { localization: { languages: ['en'] } }),
        testDesign('ar', 'neutral', { localization: { languages: ['ar', 'en'], defaultLanguage: 'ar' } }),
      ],
    });
    await s.load('en');
    expect(s.en()).toBe(true);
    await s.load('ar');
    expect(s.en()).toBe(false);
  });

  it('says a design could not be loaded, with the store’s words or its own in the designer’s language', async () => {
    const { s, store } = session({ lang: 'ar' });
    await s.load('missing');
    expect(s.loadError()).toBe('Design not found.');
    store.failNext('design', new Error(''));
    await s.load('d1');
    expect(s.loadError()).toBe('تعذّر تحميل التصميم.');
  });

  it('marks an edit as not saved, and saves it to the store', async () => {
    const { s, store } = session();
    await s.load('d1');
    brand(s.draft)['brandName'] = 'New name';
    s.changed();
    expect(s.saveState()).toBe('dirty');
    expect(await s.save()).toBe(true);
    expect(brand(store.callsOf('save')[0][1] as KfObject)['brandName']).toBe('New name');
    expect([s.saveState(), s.info(), s.error()]).toEqual(['saved', 'Saved.', '']);
  });

  it('saves nothing when nothing changed', async () => {
    const { s, store } = session();
    await s.load('d1');
    expect(await s.save()).toBe(true);
    expect(store.callsOf('save')).toEqual([]);
  });

  it('shows "Saved." for five seconds', async () => {
    vi.useFakeTimers();
    const { s } = session();
    const loaded = s.load('d1');
    await vi.runAllTimersAsync();
    await loaded;
    brand(s.draft)['brandName'] = 'X';
    s.changed();
    await s.save();
    TestBed.tick();
    expect(s.info()).toBe('Saved.');
    await vi.advanceTimersByTimeAsync(4900);
    expect(s.info()).toBe('Saved.');
    await vi.advanceTimersByTimeAsync(200);
    expect(s.info()).toBe('');
  });

  it('keeps a failed save’s changes, says why, and stays "Couldn’t save" until the next edit', async () => {
    const { s, store } = session();
    await s.load('d1');
    brand(s.draft)['brandName'] = 'X';
    s.changed();
    store.failNext('save', new KfHttpError(500, null, '500 Internal Server Error'));
    expect(await s.save()).toBe(false);
    expect([s.saveState(), s.error(), s.errorCode()]).toEqual([
      'failed',
      "Couldn't save: the server returned an error. Please try again.",
      500,
    ]);
    brand(s.draft)['brandName'] = 'Y';
    s.changed();
    expect(s.saveState()).toBe('dirty');
  });

  it('gives a refusal the server explained in the server’s words, and any other failure in its own', async () => {
    const { s, store } = session();
    await s.load('d1');
    brand(s.draft)['brandName'] = 'X';
    s.changed();
    store.failNext('save', new KfHttpError(400, 'The name is too long.', 'The name is too long.'));
    await s.save();
    expect([s.error(), s.errorCode()]).toEqual(['The name is too long.', 400]);
    store.failNext('save', new Error('Disk full'));
    await s.save();
    expect([s.error(), s.errorCode()]).toEqual(['Disk full', null]);
  });

  it('says "Saving…" while a save is in flight', async () => {
    const { s, store } = session();
    await s.load('d1');
    brand(s.draft)['brandName'] = 'X';
    s.changed();
    const release = store.hold('save');
    const saving = s.save();
    await settle();
    expect([s.saveState(), s.busy()]).toEqual(['saving', true]);
    release();
    await saving;
    expect(s.saveState()).toBe('saved');
  });

  it('checks the design on demand too, and gives each setting its findings', async () => {
    const { s } = session({ designs: [testDesign('d1', 'neutral', { branding: { brandName: '' } })] });
    await s.load('d1');
    await s.validate();
    const issues = s.issues()!;
    expect(issues.length).toBeGreaterThan(0);
    expect(s.errorCount() + s.warningCount()).toBe(issues.length);
    const owned = issues.map((i) => s.issuesFor(i.path)).find((l) => l.length);
    expect(owned?.length).toBeGreaterThan(0);
  });

  it('says why a check failed', async () => {
    const { s, store } = session();
    await s.load('d1');
    store.failNext('mediaInfo', new Error('Media unavailable'));
    await s.validate();
    expect([s.error(), s.validating()]).toEqual(['Media unavailable', false]);
  });

  it('checks by itself after each edit, asking for the media again only when the files change', async () => {
    vi.useFakeTimers();
    const { s, store } = session();
    const loaded = s.load('d1');
    await vi.runAllTimersAsync();
    await loaded;
    expect(s.issues()).not.toBeNull();
    const asked = store.callsOf('mediaInfo').length;
    brand(s.draft)['brandName'] = '';
    s.changed();
    await vi.advanceTimersByTimeAsync(399);
    const before = s.issues();
    await vi.advanceTimersByTimeAsync(10);
    expect(s.issues()).not.toBe(before);
    expect(store.callsOf('mediaInfo').length).toBe(asked);
    brand(s.draft)['logo'] = { mediaId: 'new-file' };
    s.changed();
    await vi.advanceTimersByTimeAsync(500);
    expect(store.callsOf('mediaInfo').length).toBe(asked + 1);
  });

  it('remembers on this device which steps were opened, per design', async () => {
    const { s } = session({ designs: [testDesign('d1'), testDesign('d2')] });
    await s.load('d1');
    s.markVisited('brand');
    s.markVisited('colors');
    s.markVisited('brand');
    await s.load('d2');
    expect([...s.visited()]).toEqual([]);
    await s.load('d1');
    expect([...s.visited()].sort()).toEqual(['brand', 'colors']);
  });

  it('asks the browser to confirm closing the page only with unsaved changes', async () => {
    const { s } = session();
    await s.load('d1');
    const ev = () => Object.assign(new Event('beforeunload', { cancelable: true }), { returnValue: true }) as unknown as BeforeUnloadEvent;
    const clean = ev();
    s.onUnload(clean);
    expect(clean.defaultPrevented).toBe(false);
    s.changed();
    brand(s.draft)['brandName'] = 'X';
    s.changed();
    const dirty = ev();
    s.onUnload(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });
});
