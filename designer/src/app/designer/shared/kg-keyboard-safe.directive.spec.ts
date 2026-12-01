import { describe, expect, it } from 'vitest';
import { isTextField } from './kg-keyboard-safe.directive';

describe('isTextField', () => {
  it.each([
    ['input', null],
    ['input', 'text'],
    ['INPUT', 'number'],
    ['textarea', null],
    ['input', 'search'],
  ])('%s[type=%s] raises the keyboard', (tag, type) => expect(isTextField(tag, type)).toBe(true));
  it.each([
    ['input', 'checkbox'],
    ['input', 'color'],
    ['input', 'file'],
    ['input', 'radio'],
    ['button', null],
    ['select', null],
  ])('%s[type=%s] does not', (tag, type) => expect(isTextField(tag, type)).toBe(false));
});
