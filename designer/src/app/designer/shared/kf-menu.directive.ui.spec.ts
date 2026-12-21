import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { KfMenuDirective } from './kf-menu.directive';
import { click, setupUi } from '../../../testing/ui-harness';

@Component({
  imports: [KfMenuDirective],
  template: `
    <details class="kf-more" kfMenu>
      <summary>⋯</summary>
      <div class="kf-more-list"><p class="note">Choose one</p><button type="button" class="copy">Duplicate</button></div>
    </details>
    <p class="elsewhere">Elsewhere</p>
  `,
})
class MenuHost {}

function openMenu() {
  setupUi({ lang: 'en' });
  const f = TestBed.createComponent(MenuHost);
  document.body.appendChild(f.nativeElement);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const details = el.querySelector('details')!;
  details.open = true;
  return { f, el, details };
}

describe('KfMenuDirective (the ⋯ menus)', () => {
  it('closes when a choice in it is made, but not on a click on its other text', async () => {
    const { f, el, details } = openMenu();
    await click(f, el.querySelector('.note')!);
    expect(details.open).toBe(true);
    await click(f, el.querySelector('.copy')!);
    expect(details.open).toBe(false);
  });

  it('closes on a click anywhere outside it, and on Escape', async () => {
    const { f, el, details } = openMenu();
    await click(f, el.querySelector('.elsewhere')!);
    expect(details.open).toBe(false);
    details.open = true;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(details.open).toBe(false);
  });
});
