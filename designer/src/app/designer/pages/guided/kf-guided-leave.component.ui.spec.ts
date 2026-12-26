import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { KfGuidedLeaveComponent } from './kf-guided-leave.component';
import { KfLeaveChoice } from '../../state/session';
import { byText, click, setupUi, textOf } from '../../../../testing/ui-harness';

function open(lang: 'ar' | 'en', saving = false) {
  setupUi({ lang });
  const f = TestBed.createComponent(KfGuidedLeaveComponent);
  f.componentRef.setInput('name', 'Corner Café');
  f.componentRef.setInput('saving', saving);
  const chosen: KfLeaveChoice[] = [];
  f.componentInstance.choose.subscribe((c) => chosen.push(c));
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, chosen };
}

describe('KfGuidedLeaveComponent (unsaved changes)', () => {
  it('names the design, in English and in Arabic', () => {
    expect(textOf(open('en').el)).toContain('The changes to "Corner Café" will be lost if you leave without saving.');
    TestBed.resetTestingModule();
    expect(textOf(open('ar').el)).toContain('ستُفقد التعديلات على «Corner Café» إذا خرجت دون حفظ.');
  });

  it('starts on "Save and leave", and each button says its choice', async () => {
    const { f, el, chosen } = open('en');
    expect(document.activeElement?.textContent?.trim()).toBe('Save and leave');
    await click(f, byText(el, 'button', 'Save and leave'));
    await click(f, byText(el, 'button', 'Leave without saving'));
    await click(f, byText(el, 'button', 'Keep editing'));
    expect(chosen).toEqual(['save', 'discard', 'stay']);
  });

  it('keeps editing on Escape and on a click outside the dialog, but not on a click inside it', async () => {
    const { f, el, chosen } = open('en');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await click(f, el.querySelector('.ui-modal-backdrop')!);
    await click(f, el.querySelector('h2')!);
    expect(chosen).toEqual(['stay', 'stay']);
  });

  it('is a dialog that keeps Tab inside, both ways', () => {
    const { el } = open('en');
    // jsdom lays nothing out: every button counts as visible.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    expect(el.querySelector('.kg-leave')!.getAttribute('role')).toBe('dialog');
    expect(el.querySelector('.kg-leave')!.getAttribute('aria-modal')).toBe('true');
    const tab = (shiftKey = false) =>
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }));
    tab(true); // back from the first button
    expect(textOf(document.activeElement)).toBe('Keep editing');
    tab(); // on from the last one
    expect(textOf(document.activeElement)).toBe('Save and leave');
    vi.restoreAllMocks();
  });

  it('waits while a save is in flight: the buttons are off and Escape does nothing', async () => {
    const { f, el, chosen } = open('en', true);
    expect(textOf(el)).toContain('Saving…');
    expect([...el.querySelectorAll('button')].every((b) => b.disabled)).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await click(f, el.querySelector('.ui-modal-backdrop')!);
    expect(chosen).toEqual([]);
  });
});
