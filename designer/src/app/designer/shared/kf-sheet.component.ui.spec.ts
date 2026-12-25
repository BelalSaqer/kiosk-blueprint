import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { KfSheetComponent } from './kf-sheet.component';
import { byText, click, settle, setupUi } from '../../../testing/ui-harness';

@Component({
  imports: [KfSheetComponent],
  template: `
    <div class="row">
      <button type="button" class="opener" (click)="open.set(true)">Language</button>
      @if (open()) {
        <kf-sheet label="Preview language" closeLabel="Close" [anchored]="anchored()" (closed)="open.set(false); closes = closes + 1">
          <button type="button">العربية</button>
          <button type="button" [attr.aria-pressed]="true">English</button>
        </kf-sheet>
      }
    </div>
    <p class="elsewhere">Elsewhere</p>
  `,
})
class SheetHost {
  readonly open = signal(false);
  readonly anchored = signal(false);
  closes = 0;
}

async function openSheet(anchored = false) {
  setupUi({ lang: 'en' });
  const f = TestBed.createComponent(SheetHost);
  document.body.appendChild(f.nativeElement);
  f.componentInstance.anchored.set(anchored);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const opener = el.querySelector<HTMLElement>('.opener')!;
  opener.focus();
  await click(f, opener);
  return { f, el, opener, host: f.componentInstance, sheet: () => el.querySelector('kf-sheet') };
}

describe('KfSheetComponent', () => {
  it('is a named dialog that starts on the chosen option', async () => {
    const { el } = await openSheet();
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-label')).toBe('Preview language');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement?.textContent).toBe('English');
  });

  it('closes on ✕, on the backdrop and on Escape, and the focus goes back to the button that opened it', async () => {
    const { f, el, opener, host, sheet } = await openSheet();
    await click(f, byText(el, 'button', '✕'));
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(opener);

    await click(f, opener);
    await click(f, el.querySelector('.kf-sheet-backdrop')!);
    expect(sheet()).toBeNull();

    await click(f, opener);
    const outerEscapes: Event[] = [];
    document.addEventListener('keydown', (e) => outerEscapes.push(e), { once: true });
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle(f);
    expect(sheet()).toBeNull();
    expect(outerEscapes).toEqual([]); // the page's own Escape handlers don't see it
    expect(host.closes).toBe(3);
  });

  it('as a popover, closes on a click outside its row but not on a click inside it', async () => {
    const { f, el, host, sheet } = await openSheet(true);
    expect(sheet()!.classList).toContain('kf-sheet-anchored');
    await click(f, byText(el, 'button', 'العربية'));
    expect(sheet()).not.toBeNull();
    await click(f, el.querySelector('.elsewhere')!);
    expect(sheet()).toBeNull();
    expect(host.closes).toBe(1);
  });

  it('as a sheet, leaves a click outside to its backdrop', async () => {
    const { f, el, sheet } = await openSheet(false);
    await click(f, el.querySelector('.elsewhere')!);
    expect(sheet()).not.toBeNull();
  });

  it('closes when the window stops being a phone, but not as a popover', async () => {
    const plain = window.matchMedia;
    let change: ((e: { matches: boolean }) => void)[] = [];
    window.matchMedia = ((q: string) => ({
      ...plain(q),
      matches: true,
      addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => change.push(fn),
    })) as unknown as typeof window.matchMedia;
    try {
      for (const anchored of [false, true]) {
        change = [];
        const { f, sheet } = await openSheet(anchored);
        expect(sheet()).not.toBeNull();
        change.forEach((fn) => fn({ matches: false }));
        await settle(f);
        expect(sheet() === null).toBe(!anchored);
        TestBed.resetTestingModule();
      }
    } finally {
      window.matchMedia = plain;
    }
  });
});
