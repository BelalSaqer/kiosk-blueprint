import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { KfTipsChoice } from './tips-choice';

function choice() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [KfTipsChoice] });
  return TestBed.inject(KfTipsChoice);
}

describe('KfTipsChoice (the 💡 tips)', () => {
  afterEach(() => localStorage.clear());

  it('starts on, and a switch is kept for the next opening', () => {
    const c = choice();
    expect(c.on()).toBe(true);
    c.toggle();
    expect([c.on(), localStorage.getItem('kiosk-designer.tips')]).toEqual([false, 'off']);
    expect(choice().on()).toBe(false);
    choice().toggle();
    expect(choice().on()).toBe(true);
  });

  it('keeps the choice for this page load when the browser refuses storage', () => {
    const [get, set] = [Storage.prototype.getItem, Storage.prototype.setItem];
    Storage.prototype.getItem = Storage.prototype.setItem = () => {
      throw new Error('denied');
    };
    try {
      const c = choice();
      const was = c.on();
      c.toggle();
      expect(choice().on()).toBe(!was);
    } finally {
      [Storage.prototype.getItem, Storage.prototype.setItem] = [get, set];
    }
  });
});
