import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { KfGuidedLaterComponent } from './kf-guided-later.component';
import { allByText, byText, click, setupUi, textOf } from '../../../testing/ui-harness';

// Shown only while CATALOG_LATER is on (it is off today), so the guided steps never reach it:
// these tests render it on its own.
describe('KfGuidedLaterComponent (ways to order, not in the catalog yet)', () => {
  it('starts with dine in and takeaway chosen, and a tap turns a card on or off', async () => {
    setupUi({ lang: 'en' });
    const f = TestBed.createComponent(KfGuidedLaterComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const pressed = () => allByText(el, 'button[aria-pressed="true"]', /./).map((b) => b.querySelector('b')!.textContent);
    expect(pressed()).toEqual(['Dine in', 'Takeaway']);
    await click(f, byText(el, 'button', /Dine in/));
    expect(pressed()).toEqual(['Takeaway']);
    await click(f, byText(el, 'button', /Dine in/));
    expect(pressed()).toEqual(['Dine in', 'Takeaway']);
  });

  it('speaks Arabic', () => {
    setupUi({ lang: 'ar' });
    const f = TestBed.createComponent(KfGuidedLaterComponent);
    f.detectChanges();
    expect(textOf(f.nativeElement)).toContain('طرق الطلب');
    expect(textOf(f.nativeElement)).toContain('محلي');
  });
});
