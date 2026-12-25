import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalize } from './design';
import { DEVICE_PARTS, LED_CHIPS, PAYMENT_PROVIDER, PRINT_WHEN, devicePart, ledColor, partOn, partStatus, receiptOut } from './device';
import { KfCatalog } from './models';
import { mainOfStep } from './steps';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

describe('the kiosk device step', () => {
  it('binds each part to a catalog switch, and the step shows exactly those and their choices', () => {
    const paths = catalog.properties.map((p) => p.path);
    for (const p of DEVICE_PARTS) expect(catalog.properties.find((x) => x.path === p.path)?.type, p.path).toBe('bool');
    expect(paths).toContain(PRINT_WHEN.path);
    expect(paths).toContain(PAYMENT_PROVIDER.path);
    const main = mainOfStep(catalog, 'device')
      .map((p) => p.path)
      .sort();
    expect(main).toEqual([...DEVICE_PARTS.map((p) => p.path), PRINT_WHEN.path, PAYMENT_PROVIDER.path].sort());
  });

  it('offers only choices the catalog has', () => {
    const values = (path: string) => catalog.properties.find((p) => p.path === path)!.options!.map((o) => o.value);
    expect(PRINT_WHEN.choices.map((c) => c.value)).toEqual(values(PRINT_WHEN.path));
    expect(PAYMENT_PROVIDER.choices.map((c) => c.value)).toEqual(values(PAYMENT_PROVIDER.path));
    expect(LED_CHIPS.map((c) => c.id)).toEqual(['ready', 'busy', 'paymentProcessing', 'paperOut']);
    for (const c of LED_CHIPS) expect(catalog.ledConditions).toContain(c.id);
  });

  it('says on or off, with the light’s state and the payment device', () => {
    const d = normalize(catalog, {}, 'demo');
    expect(partStatus(d, devicePart('printer'), 'ready')).toEqual({ ar: 'يعمل', en: 'On' });
    expect(partStatus(d, devicePart('light'), 'paperOut').ar).toBe('يعمل · نفد الورق');
    expect(partStatus(d, devicePart('payment'), 'ready').ar).toBe('يعمل · جهاز الدفع أ');
    (d['hardware'] as { payment: Record<string, unknown> }).payment['provider'] = 'built-in-reader';
    expect(partStatus(d, devicePart('payment'), 'ready').ar).toBe('يعمل · القارئ المدمج');
    (d['hardware'] as { printer: Record<string, unknown> }).printer['enabled'] = false;
    expect(partOn(d, devicePart('printer'))).toBe(false);
    expect(partStatus(d, devicePart('printer'), 'ready')).toEqual({ ar: 'مطفأ', en: 'Off' });
  });

  it('lights the drawing with the state’s colour from the design, and nothing while the light is off', () => {
    const d = normalize(catalog, {}, 'demo');
    expect(ledColor(d, 'paperOut')).toBe('#FF0000');
    expect(ledColor(d, 'ready')).toBe('#00FF00');
    (d['ledStates'] as { signals: Record<string, { color: string }> }).signals['ready'].color = 'url(https://example.com/x)';
    expect(ledColor(d, 'ready')).toBeNull();
    (d['hardware'] as { statusLed: Record<string, unknown> }).statusLed['enabled'] = false;
    expect(ledColor(d, 'ready')).toBeNull();
  });

  it('prints from the slot only when the printer is on and prints by itself, after payment', () => {
    const d = normalize(catalog, {}, 'demo');
    expect(receiptOut(d, 'confirmation')).toBe(true);
    expect(receiptOut(d, 'menu')).toBe(false);
    (d['hardware'] as { printer: Record<string, unknown> }).printer['autoPrint'] = 'onRequest';
    expect(receiptOut(d, 'confirmation')).toBe(false);
  });
});
