import { getPath, setPath } from './catalog';
import { KfCatalog, KfJson, KfObject, KfPreset, KfProperty } from './models';

/** A setting's value in a preset: Restaurant's ("demo"), Café's ("cafe"), else the neutral default. */
export function presetValue(p: KfProperty, preset: KfPreset): KfJson | undefined {
  return preset === 'demo' ? (p.demo ?? p.default) : preset === 'cafe' ? (p.cafe ?? p.default) : p.default;
}

/** A design brought up to the catalog: missing settings get the preset's value, unknown ones are dropped. */
export function normalize(catalog: KfCatalog, draft: KfObject, preset: KfPreset): KfObject {
  const o: KfObject = { schemaVersion: catalog.schemaVersion };
  for (const p of catalog.properties) {
    const own = getPath(draft, p.path);
    // A saved font the catalog no longer offers (fonts are hidden in BC) takes the default, leaving no error nobody can see.
    const badFont = p.group === 'fonts' && own !== undefined && own !== null && !(p.options ?? []).some((x) => x.value === own);
    const v = own === undefined || own === null || badFont ? presetValue(p, preset) : own;
    if (v !== undefined && v !== null) setPath(o, p.path, JSON.parse(JSON.stringify(v)) as KfJson);
  }
  return o;
}

/** A reply from the designer server that wasn't OK: its status, and the server's own words if it sent any. */
export class KfHttpError extends Error {
  constructor(
    readonly status: number,
    readonly serverMessage: string | null,
    message: string,
  ) {
    super(message);
  }
}

/** Every mediaId a configuration uses. */
export function mediaIdsOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) for (const x of v) mediaIdsOf(x, out);
  else if (v && typeof v === 'object') {
    const id = (v as Record<string, unknown>)['mediaId'];
    if (typeof id === 'string') out.add(id.toLowerCase());
    for (const x of Object.values(v)) mediaIdsOf(x, out);
  }
  return out;
}
