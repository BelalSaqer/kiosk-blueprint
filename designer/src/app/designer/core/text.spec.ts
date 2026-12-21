import { describe, expect, it } from 'vitest';
import { cutText } from './text';

describe('cutText: as the server cuts', () => {
  it('keeps text within the length, and cuts the rest', () => {
    expect(cutText('abc', 3)).toBe('abc');
    expect(cutText('abcd', 3)).toBe('abc');
  });

  it('never keeps half of an emoji', () => {
    expect(cutText('ab☕', 3)).toBe('ab☕'); // one unit
    expect(cutText('ab🍔c', 3)).toBe('ab'); // 🍔 is two units: the half is dropped
    expect(cutText('ab🍔c', 4)).toBe('ab🍔');
  });
});
