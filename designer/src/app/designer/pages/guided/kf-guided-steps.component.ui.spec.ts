import { describe, expect, it } from 'vitest';
import { STEPS } from '../../core/steps';
import { MemoryStore, allByText, byLabel, byText, openApp, testDesign, textOf, type } from '../../../../testing/ui-harness';

describe('KfGuidedStepsComponent (the steps bar)', () => {
  it('names every step, marks the open one, and opens a step', async () => {
    const h = await openApp('/designs/d1/guided/brand');
    const links = h.el().querySelectorAll<HTMLAnchorElement>('kf-guided-steps nav a, kf-guided-steps a');
    expect(links.length).toBeGreaterThanOrEqual(STEPS.length);
    expect(h.el().querySelector('kf-guided-steps [aria-current=step], kf-guided-steps [aria-current=page]')).not.toBeNull();
    await h.clickOn(byText(h.el(), 'kf-guided-steps a', 'Menu'));
    expect(h.router.url).toBe('/designs/d1/guided/menu');
  });

  it('marks a step with an error', async () => {
    const store = new MemoryStore(testDesign('d1', 'neutral', { branding: { brandName: { ar: '', en: '' } } }));
    const h = await openApp('/designs/d1/guided/colors', { store });
    expect(textOf(h.el().querySelector('kf-guided-steps'))).toContain('!');
  });

  it('on a phone: lists the steps in a sheet, and Edit · Preview tabs switch the pane', async () => {
    const h = await openApp('/designs/d1/guided/brand', { width: 390 });
    await h.clickOn(byLabel(h.el(), 'More'));
    expect(h.el().querySelector('kf-guided-steps kf-sheet, kf-sheet')).not.toBeNull();
    await h.clickOn(byText(h.el(), 'kf-sheet a', 'Colours'));
    expect(h.router.url).toBe('/designs/d1/guided/colors');
    expect(h.el().querySelector('kf-sheet')).toBeNull();
    await h.clickOn(byText(h.el(), '[role=tab]', 'Preview'));
    expect(h.el().querySelector('.kg-shell')?.classList.contains('kg-on-preview')).toBe(true);
    await h.clickOn(byText(h.el(), '[role=tab]', 'Edit'));
    expect(h.el().querySelector('.kg-shell')?.classList.contains('kg-on-preview')).toBe(false);
  });

  it('on a phone: offers the preview after a change', async () => {
    const h = await openApp('/designs/d1/guided/brand', { width: 390 });
    await type(h.f, byLabel(h.el(), 'Restaurant name in English'), 'Seen');
    await h.clickOn(byText(h.el(), '.kg-see-hint button', 'See it in Preview'));
    expect(h.el().querySelector('.kg-shell')?.classList.contains('kg-on-preview')).toBe(true);
    expect(allByText(h.el(), '.kg-see-hint', /./)).toEqual([]);
  });
});
