import { describe, expect, it } from 'vitest';
import { MemoryStore, allByText, byText, openApp, settle, testDesign, textOf } from '../../../../testing/ui-harness';

const blank = () => new MemoryStore(testDesign('d1', 'neutral', { branding: { brandName: { ar: '', en: '' } } }, 'Blank'));

describe('KfGuidedCheckComponent (the Check button and its list)', () => {
  it('checks the design when opened, lists each problem with where it is, and goes to it', async () => {
    const h = await openApp('/designs/d1/guided/welcome', { store: blank() });
    await h.clickOn(byText(h.el(), 'button.kg-check', 'Check'));
    expect(h.el().querySelector('.kg-check-panel')).not.toBeNull();
    expect(textOf(h.el().querySelector('.kg-check-sum'))).not.toBe('');
    const rows = allByText(h.el(), '.kg-check-row', /Required/);
    expect(rows.length).toBeGreaterThan(0);
    expect(textOf(h.el().querySelector('.kg-badge'))).toMatch(/^\d+$/);
    await h.clickOn(rows[0].querySelector('.kg-check-go')!);
    expect(h.el().querySelector('.kg-check-panel')).toBeNull();
  });

  it('opens the full review', async () => {
    const h = await openApp('/designs/d1/guided/brand', { store: blank() });
    await h.clickOn(byText(h.el(), 'button.kg-check', 'Check'));
    await h.clickOn(byText(h.el(), '.kg-check-all', 'Full review'));
    expect(h.router.url).toBe('/designs/d1/guided/review');
  });

  it('closes on Escape, on a click outside, and on a second click', async () => {
    const h = await openApp('/designs/d1/guided/brand');
    const btn = byText(h.el(), 'button.kg-check', 'Check');
    await h.clickOn(btn);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle(h.f);
    expect(h.el().querySelector('.kg-check-panel')).toBeNull();
    await h.clickOn(btn);
    await h.clickOn(h.el().querySelector('.kg-form h2')!);
    expect(h.el().querySelector('.kg-check-panel')).toBeNull();
    await h.clickOn(btn);
    await h.clickOn(btn);
    expect(h.el().querySelector('.kg-check-panel')).toBeNull();
  });

  it('counts in Arabic digits in Arabic', async () => {
    const h = await openApp('/designs/d1/guided/brand', { store: blank(), lang: 'ar' });
    await h.clickOn(h.el().querySelector('button.kg-check')!);
    expect(textOf(h.el().querySelector('.kg-badge'))).toMatch(/^[٠-٩]+$/);
  });
});
