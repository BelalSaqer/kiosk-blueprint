import { describe, expect, it } from 'vitest';
import { allByText, byLabel, byText, openApp, settle, textOf } from '../../../../testing/ui-harness';

describe('KfGuidedPreviewComponent (the preview beside the steps)', () => {
  it('switches the preview between Arabic and English', async () => {
    const h = await openApp('/designs/d1/guided/brand');
    await h.clickOn(byLabel(h.el(), 'عربي'));
    expect(h.el().querySelector('.kx-canvas')?.getAttribute('dir')).toBe('rtl');
    await h.clickOn(byLabel(h.el(), 'English'));
    expect(h.el().querySelector('.kx-canvas')?.getAttribute('dir')).toBe('ltr');
  });

  it('zooms in and out within its limits, and back to 100%', async () => {
    const h = await openApp('/designs/d1/guided/brand');
    const label = () => textOf(byLabel(h.el(), 'Back to 100%'));
    expect(label()).toBe('100%');
    await h.clickOn(byLabel(h.el(), 'Zoom in'));
    expect(label()).not.toBe('100%');
    for (let i = 0; i < 10; i++) await h.clickOn(byLabel(h.el(), 'Zoom out'));
    expect(byLabel<HTMLButtonElement>(h.el(), 'Zoom out').disabled).toBe(true);
    await h.clickOn(byLabel(h.el(), 'Back to 100%'));
    expect(label()).toBe('100%');
  });

  it('opens another kiosk screen from the chips under it', async () => {
    const h = await openApp('/designs/d1/guided/brand');
    const chip = allByText<HTMLButtonElement>(h.el(), '.kg-chips button', /./)[2];
    await h.clickOn(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
  });

  it('pretends a state from its menu, and back to normal', async () => {
    const h = await openApp('/designs/d1/guided/brand');
    await h.clickOn(h.el().querySelector('.kg-state-btn')!);
    expect(textOf(h.el().querySelector('.kg-pick-note'))).toBe('A simulation, not a hardware test.');
    await h.clickOn(byText(h.el(), '.kg-pick-list button', /internet|offline/i));
    expect(textOf(h.el().querySelector('.kg-state-btn'))).not.toContain('normal');
    expect(h.el().querySelector('.kx-offline')).not.toBeNull();
    await h.clickOn(h.el().querySelector('.kg-state-btn')!);
    await h.clickOn(byText(h.el(), '.kg-pick-list button', 'Normal'));
    expect(h.el().querySelector('.kx-offline')).toBeNull();
  });

  it('enlarges the preview, and Escape goes back to editing', async () => {
    const h = await openApp('/designs/d1/guided/brand');
    await h.clickOn(byLabel(h.el(), 'Enlarge the preview'));
    expect(h.el().querySelector('.kg-preview')?.className).toMatch(/full|big|large/);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle(h.f);
    expect(h.el().querySelector('.kg-preview')?.className).not.toMatch(/full|big|large/);
  });

  it('opens a tapped part’s step and field', async () => {
    const h = await openApp('/designs/d1/guided/colors');
    h.f.debugElement.query((d) => d.nativeElement?.classList?.contains('kg-preview')).triggerEventHandler('pick', 'branding.brandName');
    await settle(h.f, 6);
    expect(h.router.url).toBe('/designs/d1/guided/brand');
  });

  it('offers All settings for a part that only All settings edits', async () => {
    const h = await openApp('/designs/d1/guided/brand');
    h.f.debugElement
      .query((d) => d.nativeElement?.classList?.contains('kg-preview'))
      .triggerEventHandler('pick', 'kioskBehavior.idleSeconds');
    await settle(h.f, 6);
    expect(textOf(h.el().querySelector('.kg-tapbar'))).toContain('Open');
    await h.clickOn(byText(h.el(), '.kg-tapbar button', 'Open'));
    expect(h.router.url).toMatch(/^\/designs\/d1\/all\//);
  });

  it('shows Review’s demo with a hint of what to try', async () => {
    const h = await openApp('/designs/d1/guided/review');
    expect(textOf(h.el().querySelector('.kg-demo'))).toMatch(/^Demo./);
  });

  describe('on a phone on its side', () => {
    const sideways = { width: 844, height: 390 };

    it('is a picture that a tap opens large, and Back or Escape closes, with the focus on the way', async () => {
      const h = await openApp('/designs/d1/guided/brand', sideways);
      const pane = h.el().querySelector('.kg-preview')!;
      expect(pane.querySelector<HTMLElement>('.kg-stage')!.inert).toBe(true);
      await h.clickOn(byLabel(h.el(), 'Enlarge the preview'));
      expect(pane.classList).toContain('kg-preview-full');
      expect(pane.querySelector<HTMLElement>('.kg-stage')!.inert).toBe(false);
      expect(document.activeElement?.className).toContain('kg-back-edit');
      await h.clickOn(byText(pane, 'button', 'Back to editing'));
      expect(pane.classList).not.toContain('kg-preview-full');
      expect(document.activeElement?.className).toContain('kg-expand');
    });

    it('works the same on the device step', async () => {
      const h = await openApp('/designs/d1/guided/device', sideways);
      const pane = h.el().querySelector('.kg-preview')!;
      expect(pane.querySelector<HTMLElement>('.kg-dev-stage')!.inert).toBe(true);
      await h.clickOn(byLabel(h.el(), 'Enlarge the preview'));
      expect(pane.querySelector<HTMLElement>('.kg-dev-stage')!.inert).toBe(false);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await settle(h.f);
      expect(pane.classList).not.toContain('kg-preview-full');
    });
  });
});
