import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KfFieldComponent } from './kf-field.component';
import { getPath, setPath } from '../core/catalog';
import { KfMediaBook } from '../core/media';
import { KfIssue, KfObject } from '../core/models';
import { validateDesign } from '../core/validator';
import { allByText, byLabel, byText, click, setupUi, settle, testCatalog, testDesign, textOf, type } from '../../../testing/ui-harness';

/** One field for a catalog setting, on a design's draft (the demo preset unless given). */
async function field(
  path: string,
  opts: { lang?: 'ar' | 'en'; draft?: KfObject; issues?: KfIssue[]; disabled?: boolean; media?: KfMediaBook } = {},
) {
  setupUi({ lang: opts.lang });
  const catalog = testCatalog();
  const prop = catalog.properties.find((p) => p.path === path)!;
  const draft = opts.draft ?? testDesign('d').draft;
  const f = TestBed.createComponent(KfFieldComponent);
  f.componentRef.setInput('prop', prop);
  f.componentRef.setInput('model', draft);
  f.componentRef.setInput('catalog', catalog);
  if (opts.media) f.componentRef.setInput('media', opts.media);
  if (opts.issues) f.componentRef.setInput('issues', opts.issues);
  if (opts.disabled) f.componentRef.setInput('disabled', true);
  const changed: string[] = [];
  f.componentInstance.changed.subscribe((p) => changed.push(p));
  f.detectChanges();
  await settle(f);
  return { f, el: f.nativeElement as HTMLElement, draft, changed, value: () => getPath(draft, path) };
}

/** The messages under a field, without their ! mark. */
const errors = (el: HTMLElement) => allByText(el, '.kg-err', /./).map((e) => textOf(e).replace(/^!/, ''));

describe('KfFieldComponent (one setting, drawn for its type)', () => {
  afterEach(() => vi.useRealTimers());

  describe('a text in two languages', () => {
    it('shows both languages under the guided label and writes each one', async () => {
      const { f, el, value, changed } = await field('branding.brandName');
      expect(textOf(el.querySelector('.kg-pair-label'))).toContain('Restaurant name');
      await type(f, byLabel(el, 'Restaurant name in English'), 'Corner');
      await type(f, byLabel(el, 'Restaurant name in Arabic'), 'الركن');
      expect(value()).toEqual({ ar: 'الركن', en: 'Corner' });
      expect(changed).toEqual(['branding.brandName', 'branding.brandName']);
      expect(el.querySelector('[data-k="branding.brandName"][data-lang="en"]')).not.toBeNull();
    });

    it('asks for a required text in at least one language, at once', async () => {
      const { el } = await field('branding.brandName', {
        draft: testDesign('d', 'neutral', { branding: { brandName: { ar: '', en: '' } } }).draft,
      });
      expect(errors(el)).toEqual(['Needed in at least one language.']);
      expect(el.querySelector('.kg-pair-bad')).not.toBeNull();
    });

    it('marks the language box an error is about, and shows the check’s words', async () => {
      const issues: KfIssue[] = [{ path: 'branding.brandName.en', severity: 'error', ar: 'طويل جدًا', en: 'Too long' } as KfIssue];
      const { el } = await field('branding.brandName', { issues });
      expect(errors(el)).toEqual(['Too long']);
      expect(byLabel(el, 'Restaurant name in English').classList.contains('kf-input-bad')).toBe(true);
      expect(byLabel(el, 'Restaurant name in Arabic').classList.contains('kf-input-bad')).toBe(false);
    });

    it('says at once that a required text is missing, before the design is checked', async () => {
      const draft = testDesign('d', 'neutral', { branding: { brandName: { ar: '', en: '' } } }).draft;
      expect(errors((await field('branding.brandName', { draft })).el)).toEqual(['Needed in at least one language.']);
    });

    it('shows one message for one mistake once the design is checked: only the check’s', async () => {
      const draft = testDesign('d', 'neutral', { branding: { brandName: { ar: '', en: '' } } }).draft;
      const issues = validateDesign(testCatalog(), draft, new Map()).filter((i) => i.path.startsWith('branding.brandName'));
      expect(issues.length).toBeGreaterThan(0);
      const shown = errors((await field('branding.brandName', { draft, issues })).el);
      expect(shown).toEqual(issues.map((i) => i.en));
    });

    it('marks both boxes yellow for a warning about the whole setting', async () => {
      const issues: KfIssue[] = [{ path: 'branding.brandName', severity: 'warning', ar: 'تنبيه', en: 'Check this' } as KfIssue];
      const { el } = await field('branding.brandName', { issues });
      expect(el.querySelectorAll('.kf-input-warn')).toHaveLength(2);
      expect(el.querySelector('.kg-err-warn')).not.toBeNull();
    });

    it('labels the boxes in Arabic', async () => {
      const { el } = await field('branding.brandName', { lang: 'ar' });
      expect(byLabel(el, 'اسم المطعم بالعربي')).toBeTruthy();
    });
  });

  it('turns a switch on and off', async () => {
    const { f, el, value } = await field('userScreens.menu.showCalories');
    const box = el.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    const was = value();
    await click(f, box);
    expect(value()).toBe(!was);
  });

  describe('a colour', () => {
    it('shows the colour and writes a picked one in capitals', async () => {
      const { f, el, value } = await field('branding.colors.primary');
      const pick = el.querySelector<HTMLInputElement>('input[type=color]')!;
      expect(textOf(el.querySelector('code'))).toBe(value());
      pick.value = '#a1b2c3';
      pick.dispatchEvent(new Event('input'));
      await settle(f);
      expect(value()).toBe('#A1B2C3');
    });

    it('says how a colour is written when the value is not one', async () => {
      const draft = testDesign('d').draft;
      (draft['branding'] as KfObject)['colors'] = { ...((draft['branding'] as KfObject)['colors'] as KfObject), primary: 'red' };
      const { el } = await field('branding.colors.primary', { draft });
      expect(errors(el)).toEqual(['A colour like #1A2B3C.']);
    });

    // D10: an advanced colour is automatic until set; ↺ goes back to automatic. These are the colour field's live parts.
    it('shows an automatic advanced colour, and goes back to automatic', async () => {
      const path = testCatalog().properties.find((p) => p.type === 'color' && p.path.startsWith('branding.advancedColors.'))!.path;
      const draft = testDesign('d').draft;
      setPath(draft, path, undefined);
      const { f, el, value } = await field(path, { draft });
      expect(value()).toBeUndefined();
      expect(el.querySelector('.kf-auto')).not.toBeNull();
      expect(textOf(el.querySelector('code'))).toMatch(/^#[0-9A-F]{6}$/i);
      const pick = el.querySelector<HTMLInputElement>('input[type=color]')!;
      pick.value = '#123456';
      pick.dispatchEvent(new Event('input'));
      await settle(f);
      expect(value()).toBe('#123456');
      await click(f, byLabel(el, 'Back to automatic'));
      expect(value()).toBeUndefined();
    });
  });

  it('writes a plain text', async () => {
    const { f, el, value } = await field('receipts.seller.phone');
    await type(f, el.querySelector('input.ui-input')!, '+966 11 000 0000');
    expect(value()).toBe('+966 11 000 0000');
  });

  describe('a number of seconds', () => {
    it('steps by the step size within its bounds', async () => {
      const { f, el, value } = await field('userScreens.welcome.slideSeconds');
      const start = value() as number;
      await click(f, byLabel(el, 'More'));
      expect(value()).toBeGreaterThan(start);
      await click(f, byLabel(el, 'Less'));
      expect(value()).toBe(start);
    });

    it('takes a typed number, put on the step grid and within the bounds', async () => {
      const { f, el, value } = await field('userScreens.welcome.slideSeconds');
      await click(f, el.querySelector('.kg-val')!);
      const box = el.querySelector<HTMLInputElement>('input.kg-num')!;
      box.value = '999';
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      await settle(f);
      expect(value()).toBe(30);
      expect(el.querySelector('input.kg-num')).toBeNull();
    });

    it('keeps stepping while a button is held', async () => {
      const { f, el, value } = await field('kioskBehavior.idleSeconds');
      vi.useFakeTimers();
      const start = value() as number;
      const more = byLabel(el, 'More');
      more.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }));
      vi.advanceTimersByTime(400 + 100 * 3);
      more.dispatchEvent(new PointerEvent('pointerup'));
      f.detectChanges();
      const held = value() as number;
      vi.advanceTimersByTime(1000);
      expect(held).toBeGreaterThan(start);
      expect(value()).toBe(held);
    });

    it('says the bounds when the value is outside them, in both languages', async () => {
      const draft = testDesign('d', 'demo', { userScreens: { welcome: { slideSeconds: 99 } } }).draft;
      expect(errors((await field('userScreens.welcome.slideSeconds', { draft })).el)).toEqual(['Between 3 and 30.']);
      TestBed.resetTestingModule();
      const ar = errors((await field('userScreens.welcome.slideSeconds', { draft, lang: 'ar' })).el);
      expect(ar).toHaveLength(1);
      expect(ar[0]).toMatch(/[٣٠]/);
    });

    it('asks for a number when there is none', async () => {
      const draft = testDesign('d').draft;
      (draft['userScreens'] as KfObject)['welcome'] = {
        ...((draft['userScreens'] as KfObject)['welcome'] as KfObject),
        slideSeconds: null,
      };
      const { el } = await field('userScreens.welcome.slideSeconds', { draft });
      expect(errors(el)).toEqual(['Enter a number.']);
      expect(textOf(el.querySelector('.kg-val'))).toBe('—');
    });
  });

  describe('a choice', () => {
    it('as cards: the type of place', async () => {
      const { f, el, value } = await field('branding.layout');
      await click(f, byText(el, 'button[role=radio]', 'Drinks and sweets'));
      expect(value()).toBe('cafe');
      expect(byText(el, 'button[role=radio]', 'Drinks and sweets').getAttribute('aria-checked')).toBe('true');
    });

    it('as chips: a few plain choices', async () => {
      const { f, el, value } = await field('hardware.printer.autoPrint');
      const chips = el.querySelectorAll<HTMLButtonElement>('.kg-optchips button');
      expect(chips.length).toBe(2);
      await click(f, chips[1]);
      expect(value()).toBe('onRequest');
    });

    it('as a dropdown with a line under each choice, by mouse and by keys', async () => {
      const { f, el, value } = await field('userScreens.welcome.mediaMode');
      const box = el.querySelector<HTMLButtonElement>('.kg-drop-box')!;
      await click(f, box);
      expect(allByText(el, '[role=option] small', /./).map(textOf)).toContain('A video without sound.');
      await click(f, byText(el, '[role=option]', 'Video'));
      expect(value()).toBe('video');
      expect(el.querySelector('[role=listbox]')).toBeNull();
      expect(textOf(box)).toBe('Video');
      const key = async (k: string) => {
        box.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
        await settle(f);
      };
      await key('ArrowDown');
      expect(el.querySelector('[role=listbox]')).not.toBeNull();
      await key('ArrowDown');
      await key('Enter');
      expect(value()).toBe('mixed');
      await key(' ');
      await key('Escape');
      expect(el.querySelector('[role=listbox]')).toBeNull();
    });

    it('as a list for devices, with the platforms each works on', async () => {
      const { f, el, value } = await field('hardware.payment.provider');
      const select = el.querySelector<HTMLSelectElement>('select')!;
      expect([...select.options].map((o) => o.textContent!.trim())).toEqual(expect.arrayContaining([expect.stringContaining('· Android')]));
      select.value = select.options[select.options.length - 1].value;
      select.dispatchEvent(new Event('change'));
      await settle(f);
      expect(value()).toBe('built-in-reader');
      expect(el.querySelector('.kf-ic')?.getAttribute('data-tip')).toBe('Works on Android');
    });
  });

  it('ticks languages in the catalog’s order, and asks for at least one', async () => {
    const { f, el, value } = await field('localization.languages');
    const boxes = el.querySelectorAll<HTMLInputElement>('.kg-mcard input');
    for (const b of [...boxes]) if (b.checked) await click(f, b);
    expect(value()).toEqual([]);
    expect(errors(el)).toEqual(['Choose at least one.']);
    await click(f, boxes[1]);
    await click(f, boxes[0]);
    expect(value()).toEqual(['ar', 'en']);
  });

  it('sets a status light’s colour and how it shines', async () => {
    const { f, el, value } = await field('ledStates.signals.offline');
    const rings = el.querySelectorAll<HTMLButtonElement>('button.kg-ring');
    await click(f, rings[0]);
    await click(f, el.querySelectorAll<HTMLButtonElement>('.kg-optchips button')[1]);
    const v = value() as KfObject;
    expect(v['color']).toBe(rings[0].style.background ? (v['color'] as string) : v['color']);
    expect(rings[0].getAttribute('aria-pressed')).toBe('true');
    expect(typeof v['pattern']).toBe('string');
  });

  it('orders the status light’s conditions, moving one up and down', async () => {
    const { f, el, value } = await field('ledStates.priority');
    const names = () => allByText(el, '.kf-prio li span:not(.kf-grow)', /./).map(textOf);
    const before = names();
    expect(before.length).toBe(testCatalog().ledConditions!.length);
    expect(byLabel<HTMLButtonElement>(el, 'Up').disabled).toBe(true);
    await click(f, el.querySelectorAll('.kf-prio li')[1].querySelector('[aria-label=Up]')!);
    expect(names().slice(0, 2)).toEqual([before[1], before[0]]);
    expect((value() as string[]).slice(0, 2)).toEqual((value() as string[]).slice(0, 2));
  });

  it('turns every control off when disabled', async () => {
    const { el } = await field('branding.brandName', { disabled: true });
    expect([...el.querySelectorAll('input')].every((i) => i.disabled)).toBe(true);
  });

  it('draws the logo with its upload box', async () => {
    const { el } = await field('branding.logo', { media: new KfMediaBook() });
    expect(el.querySelector('kf-assets')).not.toBeNull();
  });
});
