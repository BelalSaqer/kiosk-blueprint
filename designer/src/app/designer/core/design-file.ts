import { KfLocalError } from './local-designs';
import { KfDesign, KfObject, KfPreset } from './models';

/**
 * A design as one file (".kiosk-design.json"): its settings, and every picture
 * and video it uses inside it as data: addresses. The same format as the
 * server's (server/DesignStore.cs, FileAsync and ImportAsync), so a file saved
 * by either build opens in the other.
 */

export interface KfFileMedia {
  fileName: string;
  contentType: string;
  data: string;
}

export interface KfDesignFile {
  format: 'kiosk-design';
  version: 1;
  name: string;
  description: string | null;
  basePreset: KfPreset;
  config: KfObject;
  media: Record<string, KfFileMedia>;
}

/** A picture or video read from a file, still as base64. */
export interface KfParsedMedia {
  id: string;
  fileName: string;
  contentType: string;
  base64: string;
}

/** What a file holds; the name, description and preset are checked when the design is added. */
export interface KfParsedFile {
  name: unknown;
  description: unknown;
  basePreset: unknown;
  config: KfObject;
  media: KfParsedMedia[];
}

export const NOT_A_DESIGN = { ar: 'هذا الملف ليس تصميم كشك.', en: 'This file is not a kiosk design.' };

const GUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

export function buildDesignFile(d: KfDesign, media: Record<string, KfFileMedia> = {}): KfDesignFile {
  return {
    format: 'kiosk-design',
    version: 1,
    name: d.name,
    description: d.description,
    basePreset: d.basePreset,
    config: JSON.parse(JSON.stringify(d.draft)) as KfObject,
    media,
  };
}

/** The file's name, as the server gives it: characters a file name may not hold become spaces. */
export function designFileName(name: string): string {
  const n = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim();
  return `${n || 'design'}.kiosk-design.json`;
}

/**
 * Reads a design file. Refuses one that is not JSON, not of this format, or has
 * no settings; skips (as the server does) a media entry that is not a data: address.
 */
export function parseDesignFile(text: string): KfParsedFile {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    throw new KfLocalError(NOT_A_DESIGN);
  }
  const f = isObject(v) ? v : null;
  if (!f || f['format'] !== 'kiosk-design' || !isObject(f['config'])) throw new KfLocalError(NOT_A_DESIGN);
  const media: KfParsedMedia[] = [];
  if (isObject(f['media'])) {
    for (const [key, m] of Object.entries(f['media'])) {
      if (!GUID.test(key) || !isObject(m) || typeof m['data'] !== 'string') continue;
      const data = m['data'];
      const comma = data.indexOf(',');
      if (!data.startsWith('data:') || comma < 0 || !data.slice(0, comma).endsWith(';base64')) continue;
      media.push({
        id: key.toLowerCase(),
        fileName: typeof m['fileName'] === 'string' ? m['fileName'] : 'file',
        contentType: data.slice(5, data.indexOf(';')),
        base64: data.slice(comma + 1),
      });
    }
  }
  return { name: f['name'], description: f['description'], basePreset: f['basePreset'], config: f['config'], media };
}

function isObject(v: unknown): v is KfObject {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
