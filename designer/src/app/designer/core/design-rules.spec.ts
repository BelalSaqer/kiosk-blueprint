import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getPath, paletteOf } from './catalog';
import { normalize } from './design';
import { KfCatalog, KfObject, KfPreset } from './models';
import { printsTaxInvoice, wantsTaxInvoice } from './receipt-kind';

// The cases the kiosk's Dart must answer alike (kiosk_app/test/design_rules_test.dart reads the same file),
// so a design looks the same in the preview and on the kiosk.
interface Rules {
  palette: { name: string; config: KfObject; expect: Record<string, string> }[];
  normalize: { name: string; preset: KfPreset; draft: KfObject; expect: Record<string, unknown> }[];
  receipt: { name: string; config: KfObject; wants: boolean; taxInvoice: boolean }[];
}
const rules = JSON.parse(readFileSync(new URL('../../../../../test-fixtures/design-rules.json', import.meta.url), 'utf8')) as Rules;
const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

describe('the rules shared with the kiosk (test-fixtures/design-rules.json)', () => {
  it.each(rules.palette)('palette: $name', ({ config, expect: want }) => {
    const p = paletteOf(config);
    for (const [k, v] of Object.entries(want)) expect(p[k], k).toBe(v);
  });

  it.each(rules.normalize)('normalize: $name', ({ preset, draft, expect: want }) => {
    const n = normalize(catalog, draft, preset);
    expect(n['schemaVersion']).toBe(catalog.schemaVersion);
    for (const [path, v] of Object.entries(want)) expect(getPath(n, path) ?? null, path).toEqual(v);
  });

  it.each(rules.receipt)('receipt: $name', ({ config, wants, taxInvoice }) => {
    expect(wantsTaxInvoice(config)).toBe(wants);
    expect(printsTaxInvoice(config)).toBe(taxInvoice);
  });
});
