import { describe, expect, it } from 'vitest';
import { fieldMistake } from './field-check';
import { KfProperty } from './models';

const prop = (p: Partial<KfProperty>) => ({ path: 'x', label: { ar: '', en: '' }, ...p }) as KfProperty;

describe('fieldMistake: what a field says at once', () => {
  it('a number: missing when required, outside its range, in words for each bound', () => {
    expect(fieldMistake(prop({ type: 'int', required: true }), undefined)).toEqual({ ar: 'أدخل رقمًا.', en: 'Enter a number.' });
    expect(fieldMistake(prop({ type: 'int' }), undefined)).toBeNull();
    expect(fieldMistake(prop({ type: 'int', min: 3, max: 10 }), 11)).toEqual({ ar: 'بين ٣ و١٠.', en: 'Between 3 and 10.' });
    expect(fieldMistake(prop({ type: 'int', max: 10 }), 11)?.en).toBe('At most 10.');
    expect(fieldMistake(prop({ type: 'int', min: 3 }), 2)?.en).toBe('At least 3.');
    expect(fieldMistake(prop({ type: 'int', min: 3, max: 10 }), 3)).toBeNull();
  });

  it('a colour: only a written one that is not #RRGGBB', () => {
    expect(fieldMistake(prop({ type: 'color' }), '#12')).toEqual({ ar: 'لون مثل #1A2B3C.', en: 'A colour like #1A2B3C.' });
    expect(fieldMistake(prop({ type: 'color' }), '#1A2B3C')).toBeNull();
    expect(fieldMistake(prop({ type: 'color' }), '')).toBeNull();
    expect(fieldMistake(prop({ type: 'color' }), null)).toBeNull();
  });

  it('a required text: empty (or spaces) in both languages', () => {
    const p = prop({ type: 'i18n', required: true });
    expect(fieldMistake(p, { ar: ' ', en: '' })?.en).toBe('Needed in at least one language.');
    expect(fieldMistake(p, undefined)?.ar).toBe('مطلوب بلغة واحدة على الأقل.');
    expect(fieldMistake(p, { ar: '', en: 'Hi' })).toBeNull();
    expect(fieldMistake(prop({ type: 'i18n' }), { ar: '', en: '' })).toBeNull();
  });

  it('a list: fewer choices than its minimum', () => {
    expect(fieldMistake(prop({ type: 'enumList', min: 1 }), [])?.en).toBe('Choose at least one.');
    expect(fieldMistake(prop({ type: 'enumList', min: 1 }), ['ar'])).toBeNull();
    expect(fieldMistake(prop({ type: 'enumList' }), [])).toBeNull();
    expect(fieldMistake(prop({ type: 'bool' }), 'x')).toBeNull();
  });
});
