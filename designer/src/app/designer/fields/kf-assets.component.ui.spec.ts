import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { KfAssetsComponent } from './kf-assets.component';
import { getPath } from '../core/catalog';
import { KfMediaBook } from '../core/media';
import { KfObject, KfProperty } from '../core/models';
import { KfEditorSession } from '../state/session';
import { KF_DEMO } from '../state/demo';
import { MemoryStore, allByText, byLabel, click, setupUi, settle, testCatalog, testDesign, textOf } from '../../../testing/ui-harness';

const prop = (path: string): KfProperty => testCatalog().properties.find((p) => p.path === path)!;
const png = (name = 'logo.png', bytes = 64) => {
  const b = new Uint8Array(bytes);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return new File([b], name, { type: 'image/png' });
};

async function assets(
  path: string,
  opts: { lang?: 'ar' | 'en'; draft?: KfObject; only?: 'image' | 'video'; look?: 'box' | 'logo'; demo?: boolean } = {},
) {
  const store = setupUi({
    lang: opts.lang,
    providers: opts.demo ? [{ provide: KF_DEMO, useValue: { mediaLimitsMb: { image: 5, video: 20 } } }] : [],
  });
  const draft = opts.draft ?? testDesign('d', 'neutral').draft;
  const media = new KfMediaBook();
  const f = TestBed.createComponent(KfAssetsComponent);
  f.componentRef.setInput('prop', prop(path));
  f.componentRef.setInput('model', draft);
  f.componentRef.setInput('media', media);
  f.componentRef.setInput('title', 'Logo');
  if (opts.look) f.componentRef.setInput('look', opts.look);
  if (opts.only) f.componentRef.setInput('only', opts.only);
  const changed: string[] = [];
  f.componentInstance.changed.subscribe((p) => changed.push(p));
  f.detectChanges();
  await settle(f);
  const pick = async (...files: File[]) => {
    const input = f.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
    await settle(f, 6);
  };
  return { f, el: f.nativeElement as HTMLElement, draft, media, store, changed, pick, value: () => getPath(draft, path) };
}

describe('KfAssetsComponent (pictures and videos of a setting)', () => {
  it('uploads a logo, shows it, and writes its id into the design', async () => {
    const { el, pick, value, changed, store } = await assets('branding.logo', { look: 'logo' });
    expect(textOf(el)).toContain('Upload the logo');
    await pick(png());
    expect(store.callsOf('uploadMedia')).toEqual([['logo.png']]);
    expect(value()).toEqual({ mediaId: 'm1' });
    expect(changed).toEqual(['branding.logo']);
    expect(el.querySelector('img')?.getAttribute('src')).toBe('media/m1');
    expect(textOf(el)).toContain('Change the logo');
  });

  it('removes the logo', async () => {
    const draft = testDesign('d', 'neutral', { branding: { logo: { mediaId: 'old' } } }).draft;
    const { f, el, value } = await assets('branding.logo', { look: 'logo', draft });
    await click(f, byLabel(el, 'Remove the logo'));
    expect(value()).toBeUndefined();
  });

  it('says "Uploading…" while a file is on its way', async () => {
    const { f, el, store, pick } = await assets('branding.logo', { look: 'logo' });
    const release = store.hold('uploadMedia');
    const going = pick(png());
    await settle(f);
    expect(textOf(el)).toContain('Uploading…');
    expect(el.querySelector<HTMLInputElement>('input[type=file]')!.disabled).toBe(true);
    release();
    await going;
    await settle(f);
    expect(textOf(el)).not.toContain('Uploading…');
  });

  it('adds several pictures to a list, in order, and removes one', async () => {
    const { f, el, pick, value } = await assets('userScreens.welcome.media', { only: 'image' });
    expect(textOf(el)).toContain('Add pictures');
    await pick(png('a.png'), png('b.png'));
    expect(value()).toEqual([{ mediaId: 'm1' }, { mediaId: 'm2' }]);
    expect(el.querySelectorAll('.kg-tile img')).toHaveLength(2);
    await click(f, el.querySelectorAll('.kg-tile-x')[0]);
    expect(value()).toEqual([{ mediaId: 'm2' }]);
  });

  it('refuses what the setting does not take, saying why, and keeps the rest', async () => {
    const { el, pick, value } = await assets('userScreens.welcome.media', { only: 'image' });
    await pick(new File(['x'], 'clip.mp4', { type: 'video/mp4' }), png('ok.png'));
    expect(allByText(el, '[role=alert] p', /./).map(textOf)).toEqual(['clip.mp4: not the right kind of file.']);
    expect(value()).toEqual([{ mediaId: 'm1' }]);
  });

  it('adds the store’s refusal to the list, in the designer’s words when it has none', async () => {
    const { el, store, pick } = await assets('branding.logo', { look: 'logo' });
    store.failNext('uploadMedia', new Error('The file is too big for the server.'));
    await pick(png());
    expect(textOf(el.querySelector('[role=alert]'))).toBe('The file is too big for the server.');
    store.failNext('uploadMedia', new Error(''));
    await pick(png());
    expect(textOf(el.querySelector('[role=alert]'))).toBe('The file could not be added.');
  });

  it('states the logo’s rule, and the suggested size for the welcome pictures', async () => {
    expect(textOf((await assets('branding.logo', { look: 'logo' })).el)).toContain('up to 5 MB · at least 256×128 · up to 2048×2048');
    TestBed.resetTestingModule();
    expect(textOf((await assets('userScreens.welcome.media', { only: 'image' })).el)).toContain(
      'Suggested size: 1080×1920 · JPG or PNG pictures',
    );
    TestBed.resetTestingModule();
    expect(textOf((await assets('userScreens.welcome.media', { only: 'image', lang: 'ar' })).el)).toContain('المقاس المقترح: ١٠٨٠×١٩٢٠');
  });

  it('turns away a picture over the demo’s limit, which the full version takes', async () => {
    const big = () => png('big.png', 6 * 1024 * 1024);
    const full = await assets('userScreens.welcome.media', { only: 'image' });
    await full.pick(big());
    expect(full.value()).toEqual([{ mediaId: 'm1' }]);
    TestBed.resetTestingModule();
    const demo = await assets('userScreens.welcome.media', { only: 'image', demo: true });
    await demo.pick(big());
    expect(textOf(demo.el.querySelector('[role=alert]'))).toBe('big.png is over 5 MB.');
    expect(demo.value()).toEqual([]);
  });

  it('shows only the box’s kind, and offers a video box', async () => {
    const draft = testDesign('d', 'neutral', { userScreens: { welcome: { media: [{ mediaId: 'pic' }] } } }).draft;
    const { el } = await assets('userScreens.welcome.media', { only: 'video', draft });
    expect(textOf(el)).toContain('Add a video');
    expect(el.querySelectorAll('.kg-tile')).toHaveLength(0);
  });

  it('writes its words in Arabic', async () => {
    const { el } = await assets('branding.logo', { look: 'logo', lang: 'ar' });
    expect(textOf(el)).toContain('رفع الشعار');
  });
});

/** A step that shows the logo field and can be left while an upload is on its way. */
@Component({
  imports: [KfAssetsComponent],
  providers: [KfEditorSession],
  template: `@if (shown()) {
    <kf-assets [prop]="logo" [model]="session.draft" [media]="session.media" look="logo" title="Logo" (changed)="session.changed()" />
  }`,
})
class StepHost {
  readonly session = inject(KfEditorSession);
  readonly shown = signal(true);
  readonly logo = prop('branding.logo');
}

describe('an upload that ends after its step is left', () => {
  it('still puts the file in the design', async () => {
    const store = new MemoryStore(testDesign('d1', 'neutral'));
    setupUi({ store });
    const f = TestBed.createComponent(StepHost);
    const session = f.componentInstance.session;
    await session.load('d1');
    f.detectChanges();
    expect(session.saveState()).toBe('saved');
    const release = store.hold('uploadMedia');
    const input = f.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [png()], configurable: true });
    input.dispatchEvent(new Event('change'));
    await settle(f);
    f.componentInstance.shown.set(false);
    f.detectChanges();
    release();
    await settle(f, 6);
    expect(getPath(session.draft, 'branding.logo')).toEqual({ mediaId: 'm1' });
    // D1: nobody hears the field's "changed" any more, so the design still says "Saved" and a save would skip it.
    expect(session.saveState()).toBe('saved');
  });
});
