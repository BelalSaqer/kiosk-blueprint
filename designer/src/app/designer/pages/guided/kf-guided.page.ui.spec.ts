import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KfGuidedPage } from './kf-guided.page';
import { routes } from '../../../../app/app.routes';
import { STEPS } from '../../core/steps';
import { pageOfStep } from '../../core/all-settings';
import { KfObject } from '../../core/models';
import { MemoryStore, allByText, byLabel, byText, setupUi, settle, testDesign, textOf, type } from '../../../../testing/ui-harness';

/** The app at an address, with the store's designs; waits for the design to load. */
async function app(url: string, opts: { lang?: 'ar' | 'en'; store?: MemoryStore; width?: number } = {}) {
  const store = opts.store ?? new MemoryStore(testDesign('d1', 'demo', {}, 'Corner'));
  setupUi({ lang: opts.lang, store, routes, width: opts.width });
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
  const page = () =>
    harness.fixture.debugElement.query((d) => d.componentInstance instanceof KfGuidedPage)?.componentInstance as KfGuidedPage;
  return { harness, store, el, go, clickOn, page, router: TestBed.inject(Router) };
}

/** The settings the open step shows, by their data-k keys. */
const fieldKeys = (el: HTMLElement) => [...new Set([...el.querySelectorAll('.kg-form [data-k]')].map((e) => e.getAttribute('data-k')))];

describe('KfGuidedPage (the guided editor)', () => {
  afterEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it('opens a design on its first step, named and saved', async () => {
    const { el, router } = await app('/designs/d1');
    expect(router.url).toBe('/designs/d1/guided/brand');
    expect(textOf(el().querySelector('.kg-title h1'))).toBe('Corner');
    expect(textOf(el().querySelector('.kg-state'))).toBe('Saved');
    expect(textOf(el().querySelector('.kg-form h2'))).toBe('Logo and name');
    expect(textOf(el().querySelector('.kg-count'))).toBe('Step 1 of 7');
  });

  it('shows the Brand step’s logo, name, type of place and languages', async () => {
    const { el } = await app('/designs/d1/guided/brand');
    const keys = fieldKeys(el());
    expect(keys).toEqual(
      expect.arrayContaining(['branding.brandName', 'branding.layout', 'localization.languages', 'localization.defaultLanguage']),
    );
    expect(el().querySelector('.kg-form kf-assets, .kg-form .kg-logo-card')).not.toBeNull();
  });

  it('sets the starting language in the Brand step, with its help, in English and in Arabic', async () => {
    const { el, clickOn, store } = await app('/designs/d1/guided/brand', {
      store: new MemoryStore(testDesign('d1', 'neutral', {}, 'Corner')),
    });
    const box = () => el().querySelector<HTMLElement>('.kg-form [data-k="localization.defaultLanguage"]')!;
    expect(textOf(el().querySelector('.kg-form'))).toContain('Kiosk languages');
    expect(textOf(box())).toContain('Language for each new customer');
    await clickOn(box().querySelector('.kg-drop-box')!);
    expect(allByText(box(), '[role=option] small', /./).map(textOf)).toContain(
      'Arabic when the device (or the browser) is in Arabic, otherwise English.',
    );
    await clickOn(byText(box(), '[role=option]', 'Device language'));
    await clickOn(byText(el(), 'button.kg-save', 'Save'));
    expect((store.designs.get('d1')!.draft['localization'] as KfObject)['defaultLanguage']).toBe('device');
    TestBed.resetTestingModule();

    const ar = await app('/designs/d1/guided/brand', { lang: 'ar' });
    expect(textOf(ar.el().querySelector('.kg-form'))).toContain('لغات الكشك');
    expect(textOf(ar.el().querySelector('.kg-form'))).toContain('اللغة عند كل زبون جديد');
  });

  it('walks through all seven steps with Next, each with its title', async () => {
    const { el, clickOn, router } = await app('/designs/d1/guided/brand');
    const titles = [textOf(el().querySelector('.kg-form h2'))];
    for (let i = 1; i < STEPS.length; i++) {
      await clickOn(byText(el(), 'a.kg-go', 'Next:'));
      titles.push(textOf(el().querySelector('.kg-form h2')));
    }
    expect(titles).toEqual(STEPS.map((s) => s.title.en));
    expect(router.url).toBe('/designs/d1/guided/review');
    await clickOn(byText(el(), 'a.kg-go', 'Previous'));
    expect(router.url).toBe('/designs/d1/guided/device');
  });

  it('opens a damaged design whole, with something else than a text wherever a text belongs', async () => {
    const odd = [7, true, [], { a: 1 }];
    for (const layout of ['restaurant', 'cafe']) {
      TestBed.resetTestingModule();
      const design = testDesign('d1', layout === 'cafe' ? 'cafe' : 'demo', {}, 'Damaged');
      let n = 0;
      const damage = (o: KfObject) => {
        for (const k of Object.keys(o)) {
          const v = o[k];
          if (v && typeof v === 'object' && !Array.isArray(v)) damage(v);
          else if (typeof v === 'string') o[k] = odd[n++ % odd.length];
        }
      };
      damage(design.draft);
      (design.draft['branding'] as KfObject)['layout'] = layout;
      const { el, go } = await app('/designs/d1/guided/brand', { store: new MemoryStore(design) });
      for (const st of STEPS) {
        await go(`/designs/d1/guided/${st.id}`);
        expect(textOf(el().querySelector('.kg-form h2'))).toBe(st.title.en);
        expect(el().querySelector('.kg-foot .kg-go')).not.toBeNull();
      }
      for (const chip of ['Welcome', 'Menu', 'Add-ons', 'Cart', 'Payment', 'Receipt']) {
        await go('/designs/d1/guided/brand');
        (byText(el(), '.kg-chips button', chip) as HTMLElement).click();
        await go('/designs/d1/guided/brand');
      }
    }
  });

  it('goes back to Brand from an unknown step', async () => {
    const { router } = await app('/designs/d1/guided/nowhere');
    expect(router.url).toBe('/designs/d1/guided/brand');
  });

  it('says a design could not be opened, with a way back', async () => {
    const { el } = await app('/designs/missing/guided/brand');
    expect(textOf(el().querySelector('.ui-alert-error'))).toBe('Design not found.');
    expect(byText(el(), 'a', 'Designs').getAttribute('href')).toBe('/designs');
  });

  it('marks an edit as not saved, saves it with Save, and says so', async () => {
    const { el, store, clickOn, harness } = await app('/designs/d1/guided/brand');
    const save = byText<HTMLButtonElement>(el(), 'button.kg-save', 'Save');
    expect(save.disabled).toBe(true);
    await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'Corner House');
    expect(textOf(el().querySelector('.kg-state'))).toBe('Not saved');
    await clickOn(save);
    expect(((store.designs.get('d1')!.draft['branding'] as KfObject)['brandName'] as KfObject)['en']).toBe('Corner House');
    expect(textOf(el().querySelector('.kg-state'))).toBe('Saved');
    expect(textOf(el().querySelector('.kf-toast'))).toContain('Saved.');
  });

  it('shows a failed save’s error with its status code', async () => {
    const { el, store, clickOn, harness } = await app('/designs/d1/guided/brand');
    await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'X');
    store.failNext('save');
    await clickOn(byText(el(), 'button.kg-save', 'Save'));
    expect(textOf(el().querySelector('.kg-alert'))).toBe("Couldn't save: the server returned an error. Please try again.(HTTP 500)");
    expect(textOf(el().querySelector('.kg-state'))).toBe("Couldn't save");
  });

  it('keeps the changes between the steps, and between steps and All settings', async () => {
    const { el, clickOn, harness, router } = await app('/designs/d1/guided/brand');
    await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'Kept');
    await clickOn(byText(el(), 'a.kg-go', 'Next:'));
    await clickOn(byText(el(), '.kg-head .kf-mode button', 'All settings'));
    expect(router.url).toBe(`/designs/d1/all/${pageOfStep('colors')}`);
    expect(el().querySelector('kf-all-settings')).not.toBeNull();
    await clickOn(byText(el(), '.kg-head .kf-mode button', 'Step by step'));
    expect(router.url).toBe('/designs/d1/guided/colors');
    expect(textOf(el().querySelector('.kg-state'))).toBe('Not saved');
  });

  it('asks before leaving with unsaved changes: keep editing, leave without saving, or save and leave', async () => {
    const { el, store, clickOn, harness, router } = await app('/designs/d1/guided/brand');
    await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'Unsaved');
    const leave = () => clickOn(byLabel(el(), 'All designs'));
    await leave();
    expect(el().querySelector('kf-guided-leave')).not.toBeNull();
    await clickOn(byText(el(), 'kf-guided-leave button', 'Keep editing'));
    expect(router.url).toBe('/designs/d1/guided/brand');
    await leave();
    await clickOn(byText(el(), 'kf-guided-leave button', 'Save and leave'));
    expect(router.url).toBe('/designs');
    expect(store.callsOf('save')).toHaveLength(1);
  });

  it('stays when "Save and leave" fails, and leaves without saving when asked', async () => {
    const { el, store, clickOn, harness, router } = await app('/designs/d1/guided/brand');
    await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'Unsaved');
    store.failNext('save');
    await clickOn(byLabel(el(), 'All designs'));
    await clickOn(byText(el(), 'kf-guided-leave button', 'Save and leave'));
    expect(router.url).toBe('/designs/d1/guided/brand');
    await clickOn(byLabel(el(), 'All designs'));
    await clickOn(byText(el(), 'kf-guided-leave button', 'Leave without saving'));
    expect(router.url).toBe('/designs');
    expect(store.callsOf('save')).toHaveLength(1);
  });

  it('publishes from Review: saves, then shows the Published screen, and opens the design again', async () => {
    const { el, clickOn, router } = await app('/designs/d1/guided/review');
    await clickOn(byText(el(), 'footer button', 'Save and publish'));
    expect(textOf(el().querySelector('kf-guided-published'))).toContain('"⁨Corner⁩" is saved');
    await clickOn(byText(el(), 'kf-guided-published button', 'Open the design'));
    expect(router.url).toBe('/designs/d1/guided/brand');
  });

  it('on Review with an error: goes to the problem, or saves anyway', async () => {
    const store = new MemoryStore(testDesign('d1', 'neutral', { branding: { brandName: { ar: '', en: '' } } }, 'Blank'));
    const { el, clickOn, router } = await app('/designs/d1/guided/review', { store });
    expect(allByText(el(), 'footer button', 'Save and publish')).toEqual([]);
    await clickOn(byText(el(), 'footer button', 'Save anyway'));
    expect(textOf(el().querySelector('.kf-toast'))).toContain('Saved. Staff can load it on the kiosk from the staff menu.');
    await clickOn(byText(el(), 'footer button', 'Fix the problem and continue'));
    expect(router.url).toBe('/designs/d1/guided/brand');
  });

  it('turns the tips off and on, and remembers it', async () => {
    const { el, clickOn } = await app('/designs/d1/guided/brand');
    const lamp = byLabel(el(), 'Tips');
    const before = lamp.getAttribute('aria-pressed');
    await clickOn(lamp);
    expect(lamp.getAttribute('aria-pressed')).not.toBe(before);
    expect(localStorage.getItem('kiosk-designer.tips')).toBe(before === 'true' ? 'off' : 'on');
  });

  it('writes the step count and arrows for Arabic', async () => {
    const { el } = await app('/designs/d1/guided/colors', { lang: 'ar' });
    expect(textOf(el().querySelector('.kg-count'))).toBe('الخطوة ٢ من ٧');
    expect(textOf(el().querySelector('a.kg-square'))).toBe('→');
  });

  describe("the phone's dot on Preview", () => {
    const tab = (el: HTMLElement) => el.querySelector('#kg-tab-preview')!;
    const dot = (el: HTMLElement) => tab(el).querySelector('.kg-dot');

    it('shows after a change, stays from step to step, and goes when the tab is opened', async () => {
      const { el, clickOn, harness } = await app('/designs/d1/guided/brand', { width: 390 });
      expect(dot(el())).toBeNull();
      expect(tab(el()).getAttribute('aria-label')).toBeNull();
      await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'Dotted');
      expect(dot(el())).not.toBeNull();
      expect(tab(el()).getAttribute('aria-label')).toBe('Preview, new change');
      await clickOn(byText(el(), 'a.kg-go', 'Next:'));
      expect(dot(el())).not.toBeNull();
      await clickOn(tab(el()));
      expect(dot(el())).toBeNull();
      await clickOn(el().querySelector('#kg-tab-edit')!);
      expect(dot(el())).toBeNull();
    });

    it('sees the first change after a save too, with its toast', async () => {
      const { el, clickOn, harness } = await app('/designs/d1/guided/brand', { width: 390 });
      await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'One');
      expect(el().querySelectorAll('.kf-toast')).toHaveLength(1);
      await clickOn(byText(el(), 'button.kg-save', 'Save'));
      expect(allByText(el(), '.kf-toast', /./).map(textOf)).toEqual([expect.stringContaining('Saved.')]);
      await clickOn(tab(el()));
      await clickOn(el().querySelector('#kg-tab-edit')!);
      await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'Two');
      expect(dot(el())).not.toBeNull();
      expect(el().querySelector('.kg-see-hint')).not.toBeNull();
      expect(el().querySelectorAll('.kf-toast')).toHaveLength(1);
    });

    it('does not take "See it in Preview" along to All settings', async () => {
      const { el, go, harness } = await app('/designs/d1/guided/brand', { width: 390 });
      await type(harness.fixture, byLabel(el(), 'Restaurant name in English'), 'Hint');
      expect(el().querySelector('.kg-see-hint')).not.toBeNull();
      await go('/designs/d1/all/brand');
      expect(el().querySelector('.kg-see-hint')).toBeNull();
    });

    it('is named in Arabic, and never set by opening a design or on a wide screen', async () => {
      const { el, harness } = await app('/designs/d1/guided/brand', { width: 390, lang: 'ar' });
      expect(dot(el())).toBeNull();
      const name = el().querySelector<HTMLInputElement>('.kg-form [data-k="branding.brandName"] input')!;
      await type(harness.fixture, name, 'مقهى');
      expect(tab(el()).getAttribute('aria-label')).toBe('معاينة، فيها تغيير جديد');
      TestBed.resetTestingModule();
      const wide = await app('/designs/d1/guided/brand');
      await type(wide.harness.fixture, byLabel(wide.el(), 'Restaurant name in English'), 'Wide');
      expect(dot(wide.el())).toBeNull();
    });
  });
});
