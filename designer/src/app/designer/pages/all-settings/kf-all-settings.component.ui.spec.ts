import { By } from '@angular/platform-browser';
import { afterEach, describe, expect, it } from 'vitest';
import { ALL_PAGES } from '../../core/all-settings';
import { getPath } from '../../core/catalog';
import { byText, openApp, recordScrolls, settle, textOf, type } from '../../../../testing/ui-harness';

describe('KfAllSettingsComponent (every setting, page by page)', () => {
  afterEach(() => localStorage.clear());

  it('opens each page from the side list, with its title and its settings', async () => {
    const { el, clickOn, router } = await openApp('/designs/d1/all/brand');
    for (const p of ALL_PAGES) {
      await clickOn(byText(el(), '.kg-allside a', p.label.en));
      expect(router.url).toBe(`/designs/d1/all/${p.id}`);
      expect(textOf(el().querySelector('.kg-form h2'))).toBe(p.label.en);
      expect(el().querySelectorAll('.kg-form [data-k]').length).toBeGreaterThan(0);
      expect(el().querySelector('.kg-allside a.on')?.getAttribute('aria-current')).toBe('page');
    }
    // Every page is drawn in turn: close to 5 seconds alone, so a busy machine needs more.
  }, 20_000);

  it('shows the language settings on the Brand page', async () => {
    const { el } = await openApp('/designs/d1/all/brand');
    expect(el().querySelector('[data-k="localization.languages"]')).not.toBeNull();
    expect(el().querySelector('[data-k="localization.defaultLanguage"]')).not.toBeNull();
  });

  it('writes an edit into the same unsaved design as the steps', async () => {
    const { el, f, harness } = await openApp('/designs/d1/all/brand');
    await type(f, el().querySelector('[aria-label="Restaurant name in English"]')!, 'From All settings');
    expect(textOf(el().querySelector('.kg-state'))).toBe('Not saved');
    const page = harness.routeDebugElement!.componentInstance as { session: { draft: object } };
    expect(getPath(page.session.draft as never, 'branding.brandName.en')).toBe('From All settings');
  });

  it('lists the pages in a sheet on a phone, which closes when one is chosen', async () => {
    const { el, clickOn, router } = await openApp('/designs/d1/all/brand', { width: 390 });
    await clickOn(el().querySelector('.kg-allbar-page')!);
    expect(el().querySelector('kf-sheet')).not.toBeNull();
    await clickOn(byText(el(), 'kf-sheet a', ALL_PAGES[2].label.en));
    expect(router.url).toBe(`/designs/d1/all/${ALL_PAGES[2].id}`);
    expect(el().querySelector('kf-sheet')).toBeNull();
  });

  it('goes back to the steps with "Step by step"', async () => {
    const { el, clickOn, router } = await openApp('/designs/d1/all/brand');
    await clickOn(byText(el(), '.kg-allside-mode button', 'Step by step'));
    expect(router.url).toBe('/designs/d1/guided/brand');
  });

  it('opens a tapped part’s setting on its page, flashes the field and puts the cursor in it', async () => {
    const { router, f } = await openApp('/designs/d1/all/colors');
    const scrolls = recordScrolls();
    f.debugElement.query(By.css('aside.kg-preview')).triggerEventHandler('pick', 'branding.brandName');
    await settle(f, 6);
    expect(router.url).toBe('/designs/d1/all/brand');
    for (let i = 0; i < 10 && !scrolls.length; i++) {
      await new Promise((r) => setTimeout(r, 70));
      f.detectChanges();
    }
    const flashed = scrolls[0] as HTMLElement;
    expect(flashed.getAttribute('data-k')).toBe('branding.brandName');
    expect(flashed.classList.contains('ui-flash')).toBe(true);
    expect(flashed.contains(document.activeElement)).toBe(true);
  });

  it('outlines on the preview the setting being typed in', async () => {
    const { el, clickOn } = await openApp('/designs/d1/all/brand');
    await clickOn(el().querySelector('[aria-label="Restaurant name in English"]')!);
    expect(textOf(el().querySelector('.kg-preview .kf-hl'))).toContain('Restaurant');
  });
});
