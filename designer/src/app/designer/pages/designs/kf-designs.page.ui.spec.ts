import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KfDesignsPage } from './kf-designs.page';
import { STEPS } from '../../core/steps';
import {
  MemoryStore,
  allByText,
  byLabel,
  byText,
  click,
  settle,
  setupUi,
  testDesign,
  testFile,
  textOf,
  type,
} from '../../../../testing/ui-harness';

async function page(opts: { lang?: 'ar' | 'en'; store?: MemoryStore } = {}) {
  const store = setupUi({
    lang: opts.lang,
    store:
      opts.store ??
      new MemoryStore(testDesign('a', 'demo', {}, 'Corner'), {
        ...testDesign('b', 'cafe', {}, 'Harbour'),
        updatedAtUtc: '2026-02-01T00:00:00Z',
      }),
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const f = TestBed.createComponent(KfDesignsPage);
  f.detectChanges();
  await settle(f);
  return { f, el: f.nativeElement as HTMLElement, store, navigate };
}

/** Picks a file in the "Open file" picker. */
async function pick(f: Awaited<ReturnType<typeof page>>['f'], el: HTMLElement, file: File) {
  const input = el.querySelector<HTMLInputElement>('input[type=file]')!;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  await settle(f);
}

describe('KfDesignsPage (the designs)', () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('lists the designs, each with a card that opens it', async () => {
    const { f, el, navigate } = await page();
    expect(allByText(el, '.kf-dcard b', /./).map(textOf)).toEqual(['Harbour', 'Corner']);
    await click(f, el.querySelectorAll<HTMLElement>('.kd-card-open')[1]);
    expect(navigate).toHaveBeenCalledWith(['/designs', 'a']);
  });

  it('says "Loading…" until the list comes', async () => {
    const store = new MemoryStore();
    const release = store.hold('rows');
    setupUi({ store });
    const f = TestBed.createComponent(KfDesignsPage);
    f.detectChanges();
    expect(textOf(f.nativeElement)).toContain('Loading…');
    release();
    await settle(f);
    expect(textOf(f.nativeElement)).not.toContain('Loading…');
  });

  it('shows "How it works" on a first visit, and remembers when it is hidden', async () => {
    const { f, el } = await page();
    expect(textOf(el.querySelector('.kd-how'))).toContain('Design step by step');
    await click(f, byLabel(el, 'Hide this'));
    expect(el.querySelector('.kd-how')).toBeNull();
    TestBed.resetTestingModule();
    const again = await page();
    expect(again.el.querySelector('.kd-how')).toBeNull();
    await click(again.f, byLabel(again.el, 'How it works'));
    expect(again.el.querySelector('.kd-how')).not.toBeNull();
    expect(localStorage.getItem('kiosk-designer.howto')).toBeNull();
  });

  it('numbers "How it works" in Arabic digits in Arabic', async () => {
    const { el } = await page({ lang: 'ar' });
    expect(allByText(el, '.kd-how i', /./).map(textOf)).toEqual(['١', '٢', '٣']);
  });

  it('invites a first design when there is none', async () => {
    const { f, el } = await page({ store: new MemoryStore() });
    expect(textOf(el.querySelector('.kd-first h2'))).toBe('No designs yet');
    // As many steps as the guided editor has, each named.
    const steps = textOf(el.querySelector('.kd-first p'));
    expect(steps).toBe('Seven steps: brand, colours, welcome, menu, payment and receipt, the kiosk device, then publish.');
    expect(steps.split(': ')[1].split(/, (?:then )?/)).toHaveLength(STEPS.length);
    await click(f, byText(el, 'button', 'New design'));
    expect(el.querySelector('.ui-modal')).not.toBeNull();
  });

  it('says the first-visit steps in Arabic too', async () => {
    const { el } = await page({ lang: 'ar', store: new MemoryStore() });
    const steps = textOf(el.querySelector('.kd-first p'));
    expect(steps).toBe('سبع خطوات: العلامة، الألوان، الترحيب، المنيو، الدفع والفاتورة، جهاز الكشك، ثم النشر.');
    expect(steps.split(': ')[1].split(/، (?:ثم )?/)).toHaveLength(STEPS.length);
  });

  it('says why the list could not be read, never "No designs yet", and reads it again on request', async () => {
    const store = new MemoryStore();
    store.failNext('rows', new Error('The designer server could not be reached.'));
    const { f, el } = await page({ store });
    expect(textOf(el.querySelector('.ui-alert-error'))).toBe('The designer server could not be reached.');
    expect(el.querySelector('.kd-first')).toBeNull();
    expect(textOf(el.querySelector('.kd-list-failed p'))).toBe('The designs could not be listed.');
    await click(f, byText(el, '.kd-list-failed button', 'Try again'));
    expect(el.querySelector('.kd-list-failed')).toBeNull();
    expect(el.querySelector('.ui-alert-error')).toBeNull();
    expect(textOf(el.querySelector('.kd-first h2'))).toBe('No designs yet'); // read again, the list is known to be empty
  });

  it('creates a design from the chosen start, with its name and description, and opens it', async () => {
    const { f, el, store, navigate } = await page();
    await click(f, byText(el, '.kf-dcard-new', 'New design'));
    const create = byText<HTMLButtonElement>(el, '.ui-modal-foot button', 'Create');
    expect(create.disabled).toBe(true);
    await type(f, el.querySelector('.ui-modal input.ui-input')!, '  Night Market  ');
    await type(f, el.querySelector('.ui-modal textarea')!, ' Late hours ');
    await click(f, el.querySelector('input[value=cafe]')!);
    expect(create.disabled).toBe(false);
    await click(f, create);
    expect(store.callsOf('create')).toEqual([['Night Market', 'cafe', 'Late hours']]);
    expect(navigate).toHaveBeenCalledWith(['/designs', 'new-1']);
    expect(el.querySelector('.ui-modal')).toBeNull();
  });

  it('names its window, starts on the name, and gives the focus back', async () => {
    const { f, el } = await page();
    document.body.appendChild(f.nativeElement);
    const opener = byText<HTMLElement>(el, '.kf-dcard-new', 'New design');
    opener.focus();
    await click(f, opener);
    const window = el.querySelector('[role="dialog"]')!;
    expect(textOf(el.querySelector('#' + window.getAttribute('aria-labelledby')))).toBe('New design');
    expect(document.activeElement).toBe(window.querySelector('input.ui-input'));
    await click(f, byLabel(el, 'Close'));
    expect(el.querySelector('.ui-modal')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('creates on Enter in the name, and starts from neutral', async () => {
    const { f, el, store } = await page();
    await click(f, byText(el, '.kf-dcard-new', 'New design'));
    const name = el.querySelector<HTMLInputElement>('.ui-modal input.ui-input')!;
    await type(f, name, 'Quick');
    name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await settle(f);
    expect(store.callsOf('create')).toEqual([['Quick', 'neutral', null]]);
  });

  it('keeps a new design’s dialog open on a click outside once a name is typed', async () => {
    const { f, el } = await page();
    await click(f, byText(el, '.kf-dcard-new', 'New design'));
    await click(f, el.querySelector('.ui-modal-backdrop')!);
    expect(el.querySelector('.ui-modal')).toBeNull();
    await click(f, byText(el, '.kf-dcard-new', 'New design'));
    await type(f, el.querySelector('.ui-modal input.ui-input')!, 'Typed');
    await click(f, el.querySelector('.ui-modal-backdrop')!);
    expect(el.querySelector('.ui-modal')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle(f);
    expect(el.querySelector('.ui-modal')).toBeNull();
  });

  it('shows a refusal inside the dialog and keeps it open', async () => {
    const { f, el, store } = await page();
    store.failNext('create', new Error('A design with this name exists.'));
    await click(f, byText(el, '.kf-dcard-new', 'New design'));
    await type(f, el.querySelector('.ui-modal input.ui-input')!, 'Corner');
    await click(f, byText(el, '.ui-modal-foot button', 'Create'));
    expect(textOf(el.querySelector('.ui-modal .ui-alert-error'))).toBe('A design with this name exists.');
  });

  it('duplicates a design under "(copy)", then lists it and says so', async () => {
    const { f, el, store } = await page();
    await click(f, byText(el, '.kf-more-list button', 'Duplicate'));
    expect(el.querySelector<HTMLInputElement>('.ui-modal input.ui-input')!.value).toBe('Harbour (copy)');
    expect(el.querySelector('.ui-modal textarea')).toBeNull();
    await click(f, byText(el, '.ui-modal-foot button', 'Save'));
    expect(store.callsOf('duplicate')).toEqual([['b', 'Harbour (copy)']]);
    expect(textOf(el.querySelector('.kf-toast'))).toContain('The design was duplicated.');
    expect(allByText(el, '.kf-dcard b', /./)).toHaveLength(3);
    await click(f, byLabel(el, 'Close'));
    expect(el.querySelector('.kf-toast')).toBeNull();
  });

  it('renames a design with its description', async () => {
    const { f, el, store } = await page();
    await click(f, byText(el, '.kf-more-list button', 'Rename'));
    await type(f, el.querySelector('.ui-modal input.ui-input')!, 'Harbour Café');
    await type(f, el.querySelector('.ui-modal textarea')!, 'By the sea');
    await click(f, byText(el, '.ui-modal-foot button', 'Save'));
    expect(store.callsOf('rename')).toEqual([['b', 'Harbour Café', 'By the sea']]);
    expect(textOf(el.querySelector('.kf-toast'))).toContain('Renamed.');
  });

  it('deletes a design only after the browser’s question is answered yes', async () => {
    const { f, el, store } = await page();
    const ask = vi.fn(() => false);
    vi.stubGlobal('confirm', ask);
    await click(f, byText(el, '.kf-more-list button', 'Delete'));
    expect(ask).toHaveBeenCalledWith('Delete "Harbour"? This cannot be undone.');
    expect(store.callsOf('remove')).toEqual([]);
    ask.mockReturnValue(true);
    await click(f, byText(el, '.kf-more-list button', 'Delete'));
    expect(store.callsOf('remove')).toEqual([['b']]);
    expect(textOf(el.querySelector('.kf-toast'))).toContain('Deleted.');
    expect(allByText(el, '.kf-dcard b', /./).map(textOf)).toEqual(['Corner']);
  });

  it('downloads a design, and says why when it cannot', async () => {
    const { f, el, store } = await page();
    await click(f, byText(el, '.kf-more-list button', 'Download as a file'));
    expect(store.callsOf('download')).toEqual([['b']]);
    store.failNext('download', new Error('Not available.'));
    await click(f, byText(el, '.kf-more-list button', 'Download as a file'));
    expect(textOf(el.querySelector('.ui-alert-error'))).toBe('Not available.');
  });

  it('opens a design file and goes to it, or says why not', async () => {
    const { f, el, store, navigate } = await page();
    await pick(f, el, testFile('Shop.kiosk.json', 'application/json'));
    expect(navigate).toHaveBeenCalledWith(['/designs', 'opened-1']);
    store.failNext('open', new Error('This file is not a kiosk design.'));
    await pick(f, el, testFile('x.json', 'application/json'));
    expect(textOf(el.querySelector('.ui-alert-error'))).toBe('This file is not a kiosk design.');
  });

  it("a failure that brings no words of its own is said in the designer's language", async () => {
    const { f, el, store } = await page({ lang: 'ar' });
    store.failNext('open', new Error(''));
    await pick(f, el, testFile('x.json', 'application/json'));
    expect(textOf(el.querySelector('.ui-alert-error'))).toBe('حدث خطأ.');
  });

  it('says when each design was last edited, in the card and its spoken name', async () => {
    const { el } = await page();
    const card = el.querySelector('.kd-card-open')!;
    expect(textOf(card.querySelector('small'))).not.toBe('');
    expect(card.getAttribute('aria-label')).toContain('Harbour');
  });
});
