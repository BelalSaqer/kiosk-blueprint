import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { KfSimulatorComponent } from './kf-simulator.component';
import { SimStateId } from './sim-states';
import { propertyOf, setPath } from '../core/catalog';
import { KfObject } from '../core/models';
import { allByText, setupUi, settle, testCatalog, testDesign, textOf } from '../../../testing/ui-harness';

const SCREENS = [
  'welcome',
  'menu',
  'addOns',
  'cart',
  'payment',
  'paymentFailed',
  'confirmation',
  'idle',
  'receipt',
  'diagnostics',
  'staffLogin',
  'cashier',
  'statusLight',
];

/** The preview of a design (the restaurant preset unless given) on one screen. */
async function sim(
  opts: {
    preset?: 'demo' | 'cafe' | 'neutral';
    screen?: string;
    en?: boolean;
    draft?: KfObject;
    mode?: 'pick' | 'play';
    focus?: string;
    pickable?: (k: string) => boolean;
    pretend?: SimStateId;
    ledState?: string;
  } = {},
) {
  setupUi();
  const catalog = testCatalog();
  const draft = opts.draft ?? testDesign('d', opts.preset ?? 'demo').draft;
  const f = TestBed.createComponent(KfSimulatorComponent);
  const set = (k: string, v: unknown) => f.componentRef.setInput(k, v);
  set('catalog', catalog);
  set('draft', draft);
  set('en', opts.en ?? true);
  set('screen', opts.screen ?? 'welcome');
  if (opts.mode) set('mode', opts.mode);
  if (opts.focus) set('focus', opts.focus);
  if (opts.pickable) set('pickable', opts.pickable);
  if (opts.pretend) set('pretend', opts.pretend);
  if (opts.ledState) set('ledState', opts.ledState);
  const picked: string[] = [];
  const moved: string[] = [];
  f.componentInstance.pick.subscribe((k) => picked.push(k));
  f.componentInstance.screenChange.subscribe((s) => moved.push(s));
  f.detectChanges();
  await settle(f);
  const el = f.nativeElement as HTMLElement;
  return { f, el, catalog, draft, picked, moved, text: () => textOf(el), set };
}

describe('KfSimulatorComponent (the live kiosk preview)', () => {
  describe.each([
    ['restaurant', 'demo'],
    ['café', 'cafe'],
  ] as const)('the %s screens', (_name, preset) => {
    it.each(SCREENS)('draws %s, and every part it offers opens a real setting', async (screen) => {
      const { el, picked, catalog, f } = await sim({ preset, screen });
      expect(textOf(el).length).toBeGreaterThan(20);
      const parts = [...el.querySelectorAll<HTMLElement>('.kf-part')];
      for (const p of parts) p.click();
      f.detectChanges();
      expect(picked.length).toBe(parts.length);
      expect(picked.filter((k) => !propertyOf(catalog, k))).toEqual([]);
    });
  });

  it('says each screen’s words, in English and in Arabic', async () => {
    expect((await sim({ screen: 'welcome' })).text()).toContain('Where are you eating today?');
    TestBed.resetTestingModule();
    expect((await sim({ screen: 'confirmation' })).text()).toContain('Order confirmed');
    TestBed.resetTestingModule();
    expect((await sim({ screen: 'staffLogin' })).text()).toContain('Staff sign-in');
    TestBed.resetTestingModule();
    const ar = await sim({ screen: 'payment', en: false });
    expect(ar.text()).toContain('١٠١٫٠٠');
    expect(ar.el.querySelector('.kx-canvas')?.getAttribute('dir')).toBe('rtl');
  });

  it('shows a change to the design at once', async () => {
    const { f, draft, text } = await sim({ screen: 'menu' });
    setPath(draft, 'branding.brandName', { ar: 'الميناء', en: 'Harbour Grill' });
    f.detectChanges();
    expect(text()).toContain('Harbour Grill');
  });

  it('outlines the parts of the setting being edited', async () => {
    const { el } = await sim({ screen: 'addOns', focus: 'userScreens.addOns.title' });
    expect(textOf(el.querySelector('.kf-hl'))).not.toBe('');
  });

  it('lets only the pickable parts answer a tap', async () => {
    const { el, picked } = await sim({ screen: 'addOns', pickable: (k) => k === 'userScreens.addOns.title' });
    for (const p of el.querySelectorAll<HTMLElement>('.kf-part, .kf-still')) p.click();
    expect(picked).toEqual(['userScreens.addOns.title']);
    expect(el.querySelectorAll('.kf-still').length).toBeGreaterThan(0);
  });

  it('pretends a declined payment by opening its screen, and an offline kiosk with its banner', async () => {
    const declined = await sim({ screen: 'payment', pretend: 'pay:declined' });
    await settle(declined.f);
    expect(declined.moved).toEqual(['paymentFailed']);
    TestBed.resetTestingModule();
    const offline = await sim({ screen: 'menu', pretend: 'offline' });
    expect(textOf(offline.el.querySelector('.kx-offline'))).toContain('No internet');
  });

  it('pauses the kiosk when the status light shows paper out', async () => {
    const { el } = await sim({ screen: 'menu', ledState: 'paperOut' });
    expect(textOf(el.querySelector('.kx-paused'))).toContain('The kiosk is paused');
  });

  it('says on the confirmation what happens to the receipt', async () => {
    const asks = testDesign('d', 'demo', { hardware: { printer: { autoPrint: 'onRequest' } } }).draft;
    const ask = await sim({ screen: 'confirmation', draft: asks });
    expect(ask.text()).not.toContain('Receipt printed');
    TestBed.resetTestingModule();
    const none = testDesign('d', 'demo', { hardware: { printer: { enabled: false } } }).draft;
    expect((await sim({ screen: 'confirmation', draft: none })).text()).toContain('This kiosk has no printer');
    TestBed.resetTestingModule();
    expect((await sim({ screen: 'confirmation', pretend: 'printerError' })).text()).not.toContain('Receipt printed');
  });

  it('marks the QR code of a tax invoice as a sample; an order receipt has none', async () => {
    const words = { ar: 'مطعم', en: 'Restaurant' };
    const seller = { name: words, address: words, vatNumber: '300000000000003' };
    const invoice = await sim({ screen: 'receipt', draft: testDesign('d', 'demo', { receipts: { seller } }).draft });
    expect(textOf(invoice.el.querySelector('.kx-r-qr'))).toBe('رمز الاستجابة السريعة (نموذج)QR CODE (SAMPLE)QR');
    TestBed.resetTestingModule();
    expect((await sim({ screen: 'receipt' })).el.querySelector('.kx-r-qr')).toBeNull();
  });

  it.each(['posters', 'images', 'video', 'mixed', 'none'])('draws the welcome screen with "%s" on top, in both layouts', async (mode) => {
    for (const preset of ['demo', 'cafe'] as const) {
      TestBed.resetTestingModule();
      const draft = testDesign('d', preset, { userScreens: { welcome: { mediaMode: mode, media: [{ mediaId: 'pic' }] } } }).draft;
      const { text } = await sim({ preset, draft });
      expect(text().length).toBeGreaterThan(20);
    }
  });

  describe('play (Review’s walk through the kiosk)', () => {
    it('marks no part as editable, and ignores taps that would pick a setting', async () => {
      const { el, picked } = await sim({ mode: 'play' });
      // The outline and pointer of a part that opens its setting would tell the user to tap to edit.
      expect(el.querySelectorAll('.kf-part')).toHaveLength(0);
      expect(el.querySelectorAll('.kf-still').length).toBeGreaterThan(0);
      for (const p of el.querySelectorAll<HTMLElement>('.kx-canvas *')) p.click();
      expect(picked).toEqual([]);
    });

    /** Taps the first element matching `sel` (or the last one saying `text`) and redraws. */
    const tapper = (f: Awaited<ReturnType<typeof sim>>['f'], el: HTMLElement) => async (sel: string, text?: string | RegExp) => {
      const target = text ? allByText(el, sel, text).at(-1) : el.querySelector<HTMLElement>(sel);
      if (!target) throw new Error(`no ${sel} ${text ?? ''} in: ${textOf(el).slice(0, 300)}`);
      target.click();
      f.detectChanges();
      await settle(f);
    };

    it('walks a restaurant order from the welcome screen to the confirmation and back', async () => {
      const { f, el, moved } = await sim({ mode: 'play' });
      const tap = tapper(f, el);
      await tap('.kb-type');
      expect(moved).toEqual(['menu']);
      await tap('.kb-tile');
      if (moved.at(-1) === 'addOns') await tap('.kb-btn-line');
      await tap('.kb-review');
      expect(moved.at(-1)).toBe('cart');
      expect(textOf(el)).toContain('Classic burger');
      await tap('.kb-checkout');
      expect(moved.at(-1)).toBe('payment');
      await tap('.kb-modal');
      expect(moved.at(-1)).toBe('confirmation');
      await tap('.kb-done-back');
      expect(moved.at(-1)).toBe('welcome');
    });

    it('walks a café order: a drink, its choices, then the cart', async () => {
      const { f, el, moved } = await sim({ preset: 'cafe', mode: 'play' });
      const tap = tapper(f, el);
      await tap('.kb-type, [class*=type]', /Dine In/);
      expect(moved).toEqual(['menu']);
      await tap('.kc-tile');
      expect(moved.at(-1)).toBe('addOns');
      for (let i = 0; i < 6 && moved.at(-1) === 'addOns'; i++) await tap('.kc-go');
      expect(moved.at(-1)).toBe('menu');
      await tap('.kc-cat:nth-child(2)');
      expect(textOf(el)).toContain('Fruit Tea');
    });
  });
});
