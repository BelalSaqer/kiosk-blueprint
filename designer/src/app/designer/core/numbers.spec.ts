import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KfCatalog } from './models';
import {
  atNumberEdge,
  boundsText,
  clampNumber,
  lastEdited,
  openDesignLabel,
  arabicDigits,
  localDigits,
  localNumber,
  secondsText,
  snapToStep,
  stepFrom,
  stepSizeFor,
  typedNumber,
} from './numbers';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

describe('boundsText', () => {
  it('says both bounds as a range', () => {
    expect(boundsText(3, 10, false)).toBe('between 3 and 10');
    expect(boundsText(3, 10, true)).toBe('بين ٣ و١٠');
  });
  it('says "at most" with only a highest value', () => {
    expect(boundsText(undefined, 600, false)).toBe('at most 600');
    expect(boundsText(undefined, 600, true)).toBe('٦٠٠ كحد أقصى');
  });
  it('says "at least" with only a lowest value', () => {
    expect(boundsText(15, undefined, false)).toBe('at least 15');
    expect(boundsText(15, undefined, true)).toBe('١٥ على الأقل');
  });
  it('says nothing with no bound, and takes 0 as a bound', () => {
    expect(boundsText(undefined, undefined, true)).toBe('');
    expect(boundsText(0, undefined, false)).toBe('at least 0');
  });
});

describe('arabicDigits', () => {
  it('swaps every Latin digit and leaves the rest', () => {
    expect(arabicDigits('+12.50 × 3')).toBe('+١٢.٥٠ × ٣');
  });
});

describe('localDigits', () => {
  it('writes a size in Arabic-Indic digits with no thousands mark, unlike an amount', () => {
    expect(localDigits(2048, true)).toBe('٢٠٤٨');
    expect(localNumber(2048, true)).toBe('٢٬٠٤٨');
  });
  it('leaves the number as it is in English', () => {
    expect(localDigits(2048, false)).toBe('2048');
    expect(localDigits(0, true)).toBe('٠');
  });
});

describe('localNumber', () => {
  it('writes Arabic-Indic digits in Arabic and Latin ones in English', () => {
    expect(localNumber(7, true)).toBe('٧');
    expect(localNumber(7, false)).toBe('7');
  });
});

describe('secondsText', () => {
  it.each([
    [1, 'ثانية واحدة'],
    [2, 'ثانيتين'],
    [3, '٣ ثواني'],
    [6, '٦ ثواني'],
    [10, '١٠ ثواني'],
    [11, '١١ ثانية'],
    [30, '٣٠ ثانية'],
    [100, '١٠٠ ثانية'],
    [103, '١٠٣ ثواني'],
    [110, '١١٠ ثواني'],
    [120, '١٢٠ ثانية'],
    [0, '٠ ثانية'],
  ])('says %i in Arabic', (n, text) => expect(secondsText(n, true)).toBe(text));

  it('has English singular and plural', () => {
    expect(secondsText(1, false)).toBe('1 second');
    expect(secondsText(2, false)).toBe('2 seconds');
    expect(secondsText(0, false)).toBe('0 seconds');
  });
});

describe('typedNumber', () => {
  it.each([
    ['6', 6],
    [' 15 ', 15],
    ['٢٤', 24],
    ['۳۰', 30],
    ['1٢', 12],
    ['-4', -4],
  ])('reads %s', (text, n) => expect(typedNumber(text)).toBe(n));
  it.each([[''], ['  '], ['abc'], ['6.5'], ['1e3'], ['6s']])('refuses %j', (text) => expect(typedNumber(text)).toBeNull());
});

describe('clampNumber', () => {
  it('keeps a number inside the bounds', () => {
    expect(clampNumber(2, 3, 30)).toBe(3);
    expect(clampNumber(31, 3, 30)).toBe(30);
    expect(clampNumber(3, 3, 30)).toBe(3);
    expect(clampNumber(30, 3, 30)).toBe(30);
    expect(clampNumber(12, 3, 30)).toBe(12);
  });
  it('leaves a missing bound open', () => {
    expect(clampNumber(500, 3)).toBe(500);
    expect(clampNumber(-5, undefined, 30)).toBe(-5);
    expect(clampNumber(7)).toBe(7);
  });
});

describe('snapToStep', () => {
  it('keeps a value already on a step', () => expect(snapToStep(45, 5, 10)).toBe(45));
  it('goes down below half a step and up above it', () => {
    expect(snapToStep(42, 5, 10)).toBe(40);
    expect(snapToStep(43, 5, 10)).toBe(45);
  });
  it('sends a tie up', () => expect(snapToStep(6, 4)).toBe(8));
  it('counts the steps from min', () => {
    expect(snapToStep(10, 5, 3)).toBe(8);
    expect(snapToStep(11, 5, 3)).toBe(13);
  });
  it('counts from 0 without a min', () => expect(snapToStep(43, 5)).toBe(45));
  it('leaves the number alone without a step', () => {
    expect(snapToStep(43)).toBe(43);
    expect(snapToStep(43, 0)).toBe(43);
  });
  it('is clamped after snapping, as the stepper does', () => expect(clampNumber(snapToStep(123, 5, 10), 10, 120)).toBe(120));
  it('takes 47 to 45 on the idle timeout', () => {
    const idle = catalog.properties.find((p) => p.path === 'kioskBehavior.idleSeconds')!;
    expect([idle.min, idle.max]).toEqual([15, 600]);
    expect(snapToStep(47, 5, idle.min)).toBe(45);
  });
});

describe('stepFrom', () => {
  it('lands on the grid from a value saved off it', () => {
    expect(stepFrom(43, 1, 5, 10)).toBe(45);
    expect(stepFrom(43, -1, 5, 10)).toBe(40);
  });
  it('moves a whole step from a value on the grid', () => {
    expect(stepFrom(45, 1, 5, 10)).toBe(50);
    expect(stepFrom(45, -1, 5, 10)).toBe(40);
  });
  it('counts from 0 without a min', () => {
    expect(stepFrom(43, 1, 5)).toBe(45);
    expect(stepFrom(43, -1, 5)).toBe(40);
  });
  it('is clamped at the top, as the stepper does', () => expect(clampNumber(stepFrom(118, 1, 5, 10), 10, 120)).toBe(120));
});

describe('lastEdited', () => {
  const now = new Date(2026, 10, 7, 12, 0);
  const at = (day: number, hour = 9) => new Date(2026, 10, day, hour, 0).toISOString();

  it('says today, by the calendar and not by 24 hours', () => {
    expect(lastEdited(at(7, 0), now, true)).toBe('آخر تعديل اليوم');
    expect(lastEdited(at(7), now, false)).toBe('Edited today');
  });

  it('says yesterday, even late the night before', () => {
    expect(lastEdited(at(6, 23), now, true)).toBe('آخر تعديل أمس');
    expect(lastEdited(at(6, 1), now, false)).toBe('Edited yesterday');
  });

  it('gives the date when older', () => {
    expect(lastEdited(at(1), now, false)).toMatch(/^Edited .*2026/);
    expect(lastEdited(at(1), now, true)).toMatch(/^آخر تعديل /);
  });

  it('survives a missing or broken date', () => {
    expect(lastEdited(null, now, true)).toBe('—');
    expect(lastEdited('nope', now, false)).toBe('—');
  });
});

describe('stepper range', () => {
  it('steps by 5 only on a range wider than 60', () => {
    expect(stepSizeFor(0, 300)).toBe(5);
    expect(stepSizeFor(0, 60)).toBe(1);
    expect(stepSizeFor(undefined, 300)).toBe(1);
  });
  it('knows when a step would leave the range', () => {
    expect(atNumberEdge(10, -1, 10, 20)).toBe(true);
    expect(atNumberEdge(10, 1, 10, 20)).toBe(false);
    expect(atNumberEdge(20, 1, 10, 20)).toBe(true);
    expect(atNumberEdge(null, 1, 10, 20)).toBe(false);
  });
});

describe('openDesignLabel', () => {
  it('uses the comma of the language spoken', () => {
    expect(openDesignLabel('Lunch', 'Edited today', false)).toBe('Open Lunch, Edited today');
    expect(openDesignLabel('غداء', 'آخر تعديل اليوم', true)).toBe('فتح غداء، آخر تعديل اليوم');
  });
});
