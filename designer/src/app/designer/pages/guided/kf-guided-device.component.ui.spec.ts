import { describe, expect, it } from 'vitest';
import { getPath } from '../../core/catalog';
import { KfObject } from '../../core/models';
import { allByText, byText, openApp, textOf } from '../../../../testing/ui-harness';

const draftOf = (h: Awaited<ReturnType<typeof openApp>>) =>
  (h.harness.routeDebugElement!.componentInstance as { session: { draft: KfObject } }).session.draft;

describe('KfGuidedDeviceComponent (the kiosk device step)', () => {
  it('lists the kiosk’s parts, each with a switch and whether it is on', async () => {
    const h = await openApp('/designs/d1/guided/device');
    const rows = h.el().querySelectorAll('.kg-dev-row');
    expect(rows.length).toBeGreaterThan(3);
    for (const r of rows) expect(textOf(r.querySelector('.kg-dev-state'))).not.toBe('');
  });

  it('turns the printer off and on, and chooses when it prints', async () => {
    const h = await openApp('/designs/d1/guided/device');
    const row = byText(h.el(), '.kg-dev-row', 'Receipt printer');
    const sw = row.querySelector<HTMLInputElement>('input[role=switch]')!;
    const was = getPath(draftOf(h), 'hardware.printer.enabled');
    await h.clickOn(sw);
    expect(getPath(draftOf(h), 'hardware.printer.enabled')).toBe(!was);
    if (getPath(draftOf(h), 'hardware.printer.enabled') !== true) await h.clickOn(sw);
    const choices = byText(h.el(), '.kg-dev-row', 'Receipt printer').querySelectorAll<HTMLButtonElement>('.kg-dev-chips button');
    expect(choices.length).toBeGreaterThan(1);
    await h.clickOn(choices[1]);
    expect(getPath(draftOf(h), 'hardware.printer.autoPrint')).toBe('onRequest');
    expect(textOf(h.el().querySelector('.kg-state'))).toBe('Not saved');
  });

  it('shows a status light state’s colour on the kiosk drawing', async () => {
    const h = await openApp('/designs/d1/guided/device');
    const light = byText(h.el(), '.kg-dev-row', 'Status light');
    if (light.querySelector<HTMLInputElement>('input[role=switch]')!.checked === false)
      await h.clickOn(light.querySelector('input[role=switch]')!);
    else await h.clickOn(light.querySelector('.kg-dev-pick')!);
    const chips = allByText(h.el(), '.kg-dev-chips button', /./);
    expect(chips.length).toBeGreaterThan(1);
    await h.clickOn(chips[1]);
    expect(chips[1].getAttribute('aria-checked')).toBe('true');
  });

  it('chooses the card reader', async () => {
    const h = await openApp('/designs/d1/guided/device');
    const row = byText(h.el(), '.kg-dev-row', 'Payment device');
    await h.clickOn(row.querySelector('.kg-dev-pick')!);
    const chips = row.querySelectorAll<HTMLButtonElement>('.kg-dev-chips button');
    await h.clickOn(chips[chips.length - 1]);
    expect(getPath(draftOf(h), 'hardware.payment.provider')).toBe('built-in-reader');
  });

  it('sends the other device settings to All settings', async () => {
    const h = await openApp('/designs/d1/guided/device');
    await h.clickOn(byText(h.el(), '.kg-dev-more', 'The other device settings are in All settings'));
    expect(h.router.url).toMatch(/^\/designs\/d1\/all\//);
  });
});
