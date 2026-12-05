import { describe, expect, it } from 'vitest';
import { wrapFocus } from './kf-sheet.component';

describe('wrapFocus (Tab inside a sheet)', () => {
  it('goes from the last control back to the first, and Shift+Tab from the first to the last', () => {
    expect(wrapFocus(3, 2, false)).toBe(0);
    expect(wrapFocus(3, 0, true)).toBe(2);
  });
  it('leaves the move to the browser between two controls of the sheet', () => {
    expect(wrapFocus(3, 0, false)).toBeNull();
    expect(wrapFocus(3, 2, true)).toBeNull();
    expect(wrapFocus(3, 1, false)).toBeNull();
  });
  it('brings a focus that is outside the sheet back in, at the start or the end', () => {
    expect(wrapFocus(3, -1, false)).toBe(0);
    expect(wrapFocus(3, -1, true)).toBe(2);
  });
  it('keeps the focus where it is in a sheet with nothing to focus', () => expect(wrapFocus(0, -1, false)).toBe(-1));
});
