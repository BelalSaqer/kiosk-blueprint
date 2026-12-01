import { describe, expect, it } from 'vitest';
import { NOT_A_DESIGN, buildDesignFile, designFileName, parseDesignFile } from './design-file';
import { KfLocalError } from './local-designs';
import { KfDesign } from './models';

const design: KfDesign = {
  id: 'd1',
  name: 'Lunch',
  description: 'noon',
  basePreset: 'cafe',
  createdAtUtc: '2026-01-01T00:00:00.000Z',
  updatedAtUtc: '2026-01-02T00:00:00.000Z',
  draft: { branding: { logo: { mediaId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' } } },
};
const ID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

const refusal = (text: string) => {
  try {
    parseDesignFile(text);
  } catch (e) {
    return e;
  }
  return null;
};

describe('buildDesignFile', () => {
  it('writes the server format: format, version, name, description, preset, config, media', () => {
    const media = { [ID]: { fileName: 'logo.png', contentType: 'image/png', data: 'data:image/png;base64,AAAA' } };
    expect(buildDesignFile(design, media)).toEqual({
      format: 'kiosk-design',
      version: 1,
      name: 'Lunch',
      description: 'noon',
      basePreset: 'cafe',
      config: design.draft,
      media,
    });
  });

  it('copies the settings, so the file does not change with the design', () => {
    const f = buildDesignFile(design);
    expect(f.config).not.toBe(design.draft);
    expect(f.media).toEqual({});
  });
});

describe('parseDesignFile', () => {
  it('reads back what buildDesignFile wrote', () => {
    const media = { [ID]: { fileName: 'logo.png', contentType: 'image/png', data: 'data:image/png;base64,iVBORw0K' } };
    const f = parseDesignFile(JSON.stringify(buildDesignFile(design, media)));
    expect(f).toEqual({
      name: 'Lunch',
      description: 'noon',
      basePreset: 'cafe',
      config: design.draft,
      media: [{ id: ID, fileName: 'logo.png', contentType: 'image/png', base64: 'iVBORw0K' }],
    });
  });

  it('refuses text that is not JSON, another format, or a file without settings', () => {
    for (const text of [
      'not json',
      '[]',
      'null',
      '{"format":"other","config":{}}',
      '{"format":"kiosk-design"}',
      '{"format":"kiosk-design","config":[]}',
    ]) {
      const e = refusal(text);
      expect(e, text).toBeInstanceOf(KfLocalError);
      expect((e as KfLocalError).words).toEqual(NOT_A_DESIGN);
    }
  });

  it('skips a media entry the server would skip, and keeps the good one', () => {
    const file = {
      format: 'kiosk-design',
      config: {},
      media: {
        'not-a-guid': { data: 'data:image/png;base64,AAAA' },
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb': { data: 'https://example.com/a.png' },
        'cccccccc-cccc-cccc-cccc-cccccccccccc': { data: 'data:image/png,AAAA' },
        'dddddddd-dddd-dddd-dddd-dddddddddddd': { fileName: 'x' },
        'EEEEEEEE-EEEE-EEEE-EEEE-EEEEEEEEEEEE': { data: 'data:video/mp4;base64,AAAA' },
      },
    };
    expect(parseDesignFile(JSON.stringify(file)).media).toEqual([
      { id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', fileName: 'file', contentType: 'video/mp4', base64: 'AAAA' },
    ]);
  });

  it('opens a file with no media at all', () => {
    expect(parseDesignFile('{"format":"kiosk-design","config":{"a":1},"name":"N"}')).toMatchObject({
      name: 'N',
      config: { a: 1 },
      media: [],
    });
  });
});

describe('designFileName', () => {
  it('makes the name safe for a file, as the server does', () => {
    expect(designFileName('Lunch')).toBe('Lunch.kiosk-design.json');
    expect(designFileName('a/b:c*?')).toBe('a b c.kiosk-design.json');
    expect(designFileName('مطعم تجريبي')).toBe('مطعم تجريبي.kiosk-design.json');
    expect(designFileName(' / ')).toBe('design.kiosk-design.json');
  });
});
