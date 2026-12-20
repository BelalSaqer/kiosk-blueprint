import { describe, expect, it } from 'vitest';
import { getPath } from '../../core/catalog';
import { KfObject } from '../../core/models';
import { byLabel, openApp, settle, textOf } from '../../../../testing/ui-harness';

/** The draft of the open design, as the guided page holds it. */
const draftOf = (h: Awaited<ReturnType<typeof openApp>>) =>
  (h.harness.routeDebugElement!.componentInstance as { session: { draft: KfObject } }).session.draft;

describe('KfGuidedColorsComponent (the four colours and the text colours)', () => {
  it('writes a picked colour at once, and says whether the text stays clear', async () => {
    const h = await openApp('/designs/d1/guided/colors');
    const pick = byLabel<HTMLInputElement>(h.el(), /^Pick the /);
    pick.value = '#123456';
    pick.dispatchEvent(new Event('input'));
    await settle(h.f, 6);
    expect(JSON.stringify(getPath(draftOf(h), 'branding.colors'))).toContain('#123456');
    expect(textOf(h.el().querySelector('.kg-banner'))).not.toBe('');
    expect(textOf(h.el().querySelector('.kg-state'))).toBe('Not saved');
  });

  it('takes a typed code on Enter, with or without #, in capitals', async () => {
    const h = await openApp('/designs/d1/guided/colors');
    const box = h.el().querySelector<HTMLInputElement>('.kg-hex')!;
    box.value = 'abcdef';
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await settle(h.f, 6);
    expect(JSON.stringify(getPath(draftOf(h), 'branding.colors'))).toContain('#ABCDEF');
    expect(h.el().querySelector('.ui-error-text')).toBeNull();
  });

  it('refuses a typed code that is not a colour, shows how one is written, and puts the old one back', async () => {
    const h = await openApp('/designs/d1/guided/colors');
    const box = h.el().querySelector<HTMLInputElement>('.kg-hex')!;
    const before = box.value;
    box.value = 'teal';
    box.dispatchEvent(new Event('blur'));
    await settle(h.f, 6);
    expect(textOf(h.el().querySelector('.ui-error-text'))).toBe('A colour like #0F6B6B.');
    expect(box.value).toBe(before);
    expect(textOf(h.el().querySelector('.kg-state'))).toBe('Saved');
  });

  it('sets a text colour on its own', async () => {
    const h = await openApp('/designs/d1/guided/colors');
    const rows = h.el().querySelectorAll('.kg-four-row');
    const last = rows[rows.length - 1];
    const box = last.querySelector<HTMLInputElement>('.kg-hex')!;
    box.value = '#222222';
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await settle(h.f, 6);
    expect(getPath(draftOf(h), last.getAttribute('data-k')!)).toBe('#222222');
    box.value = 'nope';
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await settle(h.f, 6);
    expect(textOf(last.querySelector('.ui-error-text'))).toBe('A colour like #2E2E2E.');
  });

  it('warns when the text would be hard to read on its colour', async () => {
    const h = await openApp('/designs/d1/guided/colors');
    for (const box of h.el().querySelectorAll<HTMLInputElement>('.kg-hex')) {
      box.value = '#777777';
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    }
    await new Promise((r) => setTimeout(r, 450));
    await settle(h.f, 6);
    expect(h.el().querySelector('.kg-banner-warn, .kg-banner-bad')).not.toBeNull();
    expect(textOf(h.el().querySelector('.kg-banner'))).not.toBe('✓ The text is clear');
  });
});
