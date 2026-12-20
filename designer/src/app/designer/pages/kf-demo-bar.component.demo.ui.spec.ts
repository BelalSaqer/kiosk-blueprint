import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KfDemoBarComponent } from './kf-demo-bar.component.demo';
import { KfDemoBarComponent as KfNormalBar } from './kf-demo-bar.component';
import { KF_DEMO, KfDemoControls } from '../state/demo';
import { byText, click, setupUi, textOf } from '../../../testing/ui-harness';

// The demo build swaps this file in for kf-demo-bar.component.ts (angular.json's
// fileReplacements); the tests import it directly. A finished reset reloads the page,
// which jsdom can't do, so only the paths that stay on the page are tested.
function bar(lang: 'ar' | 'en', demo: Partial<KfDemoControls> | null) {
  setupUi({ lang, providers: [{ provide: KF_DEMO, useValue: demo && { persistent: true, mediaLimitsMb: {}, ...demo } }] });
  const f = TestBed.createComponent(KfDemoBarComponent);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement };
}

afterEach(() => vi.restoreAllMocks());

describe('KfDemoBarComponent (demo build)', () => {
  it('says the designs stay in this browser, in English and in Arabic', () => {
    expect(textOf(bar('en', {}).el)).toContain('Demo — designs are saved in this browser only.');
    TestBed.resetTestingModule();
    expect(textOf(bar('ar', {}).el)).toContain('التصاميم محفوظة في هذا المتصفح فقط.');
  });

  it('warns when the browser keeps nothing over a reload', () => {
    expect(textOf(bar('en', { persistent: false }).el)).toContain(
      'Storage is not available in this browser, so designs will be lost on reload.',
    );
  });

  it('shows nothing outside the demo, and the normal build has an empty bar', () => {
    expect(textOf(bar('en', null).el)).toBe('');
    const f = TestBed.createComponent(KfNormalBar);
    f.detectChanges();
    expect(textOf(f.nativeElement)).toBe('');
  });

  it('asks before a reset, and does nothing when the answer is no', async () => {
    const reset = vi.fn(async () => 'deleted' as const);
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { f, el } = bar('en', { reset });
    await click(f, byText(el, 'button', /Reset demo/));
    expect(ask).toHaveBeenCalledWith('Delete every demo design, picture and video from this browser? This cannot be undone.');
    expect(reset).not.toHaveBeenCalled();
  });

  it('when another tab holds the files, says how to finish and lets Reset be pressed again', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { f, el } = bar('en', { reset: async () => 'blocked' as const });
    await click(f, byText(el, 'button', /Reset demo/));
    expect(el.querySelector('[role="status"]')?.textContent).toBe(
      'The designs were deleted. Close the other demo tabs, then reload the page to finish deleting the pictures and videos.',
    );
    expect(byText<HTMLButtonElement>(el, 'button', /Reset demo/).disabled).toBe(false);
  });
});
