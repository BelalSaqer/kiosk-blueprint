import { describe, expect, it } from 'vitest';
import { phoneTabOnStep } from './phone-tab';

describe("the phone's Edit · Preview tab", () => {
  it('goes back to Edit when the step changes', () => {
    expect(phoneTabOnStep('preview', 'colors', 'welcome')).toBe('edit');
    expect(phoneTabOnStep('edit', 'colors', 'welcome')).toBe('edit');
  });

  it('keeps the tab while the step stays the same', () => {
    expect(phoneTabOnStep('preview', 'colors', 'colors')).toBe('preview');
    expect(phoneTabOnStep('edit', 'review', 'review')).toBe('edit');
  });

  it('keeps the tab on the first step shown (nothing to reset yet)', () => {
    expect(phoneTabOnStep('edit', null, 'brand')).toBe('edit');
    expect(phoneTabOnStep('preview', null, 'brand')).toBe('preview');
  });
});
