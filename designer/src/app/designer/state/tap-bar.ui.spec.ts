import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KfTapBar } from './tap-bar';

function bar() {
  TestBed.configureTestingModule({ providers: [KfTapBar] });
  return TestBed.inject(KfTapBar);
}

describe('KfTapBar (which setting a kiosk tap is about)', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the setting for six seconds, counted again from each tap', () => {
    vi.useFakeTimers();
    const b = bar();
    b.show('branding.logo', { ar: 'الشعار', en: 'Logo' });
    vi.advanceTimersByTime(5000);
    b.show('branding.brandName', { ar: 'الاسم', en: 'Name' });
    vi.advanceTimersByTime(5000);
    expect(b.bar()?.path).toBe('branding.brandName');
    vi.advanceTimersByTime(1001);
    expect(b.bar()).toBeNull();
  });

  it('closes at once', () => {
    const b = bar();
    b.show('branding.logo', { ar: 'الشعار', en: 'Logo' });
    b.close();
    expect(b.bar()).toBeNull();
  });
});
