import { describe, expect, it } from 'vitest';
import { DEMO_MEDIA_LIMITS, DEMO_MEDIA_LIMITS_MB, KfMediaBook, VIDEO_ACCEPT, mediaBoxesFor, mediaLeftOut, mediaLeftOutNote, mediaTypeOf, recommendedLine, sniffMedia, uploadLimitMb, uploadLimits, welcomeMediaNote, welcomePlays } from './media';

const kinds: Record<string, 'image' | 'video'> = { i1: 'image', i2: 'image', v1: 'video', v2: 'video' };
const kindOf = (id: string) => kinds[id];

describe('welcomePlays (as the kiosk picks them)', () => {
  it('plays only pictures for "images" and only videos for "video"', () => {
    expect(welcomePlays('images', ['i1', 'v1', 'i2'], kindOf)).toEqual(['i1', 'i2']);
    expect(welcomePlays('video', ['i1', 'v1', 'v2'], kindOf)).toEqual(['v1', 'v2']);
  });
  it('plays everything, in order, for "mixed"', () => expect(welcomePlays('mixed', ['v1', 'i1', 'v2'], kindOf)).toEqual(['v1', 'i1', 'v2']));
  it('plays nothing for posters or none', () => {
    expect(welcomePlays('posters', ['i1'], kindOf)).toEqual([]);
    expect(welcomePlays('none', ['i1'], kindOf)).toEqual([]);
  });
  it('plays the whole list when the chosen kind has none, as the kiosk does', () => {
    expect(welcomePlays('images', ['v1', 'v2'], kindOf)).toEqual(['v1', 'v2']);
    expect(welcomePlays('video', ['i1'], kindOf)).toEqual(['i1']);
  });
  it('plays nothing from an empty list', () => expect(welcomePlays('images', [], kindOf)).toEqual([]));
});

describe('media the box hides', () => {
  const kinds: Record<string, 'image' | 'video'> = { i1: 'image', v1: 'video', v2: 'video' };
  const kindOf = (id: string) => kinds[id];
  it('names the videos the kiosk plays when "images" has no pictures', () => expect(mediaLeftOut('images', ['v1', 'v2'], kindOf)).toEqual({ kind: 'video', count: 2 }));
  it('names the pictures the kiosk plays when "video" has no videos', () => expect(mediaLeftOut('video', ['i1'], kindOf)).toEqual({ kind: 'image', count: 1 }));
  it('says nothing when the chosen kind is there (the kiosk plays only it)', () => {
    expect(mediaLeftOut('images', ['i1', 'v1'], kindOf)).toBeNull();
    expect(mediaLeftOut('mixed', ['v1'], kindOf)).toBeNull();
    expect(mediaLeftOut('images', [], kindOf)).toBeNull();
  });
  it('words the note with the count', () => {
    expect(mediaLeftOutNote({ kind: 'video', count: 2 }, true)).toBe('لا توجد صور، لذا يعرض الكشك ٢ فيديو محفوظ. ارفع صورًا أو احذف الفيديو من «صور وفيديوهات».');
    expect(mediaLeftOutNote({ kind: 'image', count: 3 }, true)).toBe('لا توجد فيديوهات، لذا يعرض الكشك ٣ صور محفوظة. ارفع فيديو أو احذف الصور من «صور وفيديوهات».');
    expect(mediaLeftOutNote({ kind: 'video', count: 1 }, false)).toBe('No pictures, so the kiosk shows the 1 saved video. Upload pictures, or delete it in "Pictures and videos".');
  });
});

describe('mediaBoxesFor', () => {
  it.each([['images', ['image']], ['video', ['video']], ['mixed', ['image', 'video']], ['posters', []], ['none', []], ['', []]])('%s → %j', (mode, boxes) => expect(mediaBoxesFor(mode)).toEqual(boxes));
});

describe('the video files taken', () => {
  it('accepts the six video kinds, by type and by name', () => {
    for (const x of ['video/mp4', 'video/quicktime', 'video/x-m4v', 'video/webm', 'video/x-matroska', 'video/x-msvideo', '.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'])
      expect(VIDEO_ACCEPT.split(',')).toContain(x);
  });
  it('takes the type from the name when the browser gives none or another spelling', () => {
    expect(mediaTypeOf('a.mkv', '')).toBe('video/x-matroska');
    expect(mediaTypeOf('A.AVI', 'video/avi')).toBe('video/x-msvideo');
    expect(mediaTypeOf('a.mov', 'video/quicktime')).toBe('video/quicktime');
    expect(mediaTypeOf('a.png', 'image/png')).toBe('image/png');
    expect(mediaTypeOf('notes.txt', 'text/plain')).toBe('text/plain');
  });
});

describe('the upload box line', () => {
  const rule = { kind: 'media' as const, recommendedWidth: 1080, recommendedHeight: 1920 };
  it('gives the suggested size and what to upload', () => {
    expect(recommendedLine(rule, null, true)).toBe('المقاس المقترح: ١٠٨٠×١٩٢٠ · صور أو فيديو MP4 بدون صوت');
    expect(recommendedLine(rule, 'image', true)).toBe('المقاس المقترح: ١٠٨٠×١٩٢٠ · صور JPG أو PNG');
    expect(recommendedLine(rule, 'video', false)).toBe('Suggested size: 1080×1920 · an MP4 video without sound');
  });
  it('is empty without a suggested size', () => expect(recommendedLine({ kind: 'image' }, null, true)).toBe(''));
});

describe('the welcome media note waits for the details', () => {
  const VIDEO = 'aaaaaaaa-0000-0000-0000-000000000001', PIC = 'aaaaaaaa-0000-0000-0000-000000000002';
  const book = () => { const b = new KfMediaBook(); b.setUrls({ [VIDEO]: 'media/v', [PIC]: 'media/p' }); return b; };
  it('shows no note while the details load, and no false «لا توجد فيديوهات» once they are in', () => {
    const b = book(); let changes = 0; b.onChange = () => changes++;
    expect(welcomeMediaNote('video', [VIDEO, PIC], b, true)).toBe('');
    b.loaded(VIDEO, 'video', 1080, 1920, 30);
    expect(welcomeMediaNote('video', [VIDEO, PIC], b, true)).toBe('');
    b.loaded(PIC, 'image', 1080, 1920);
    expect(welcomeMediaNote('video', [VIDEO, PIC], b, true)).toBe('');
    expect(changes).toBe(2);
  });
  it('still names media the box hides, once known', () => {
    const b = book(); b.loaded(PIC, 'image', 1080, 1920);
    expect(welcomeMediaNote('video', [PIC], b, true)).toBe('لا توجد فيديوهات، لذا يعرض الكشك ١ صورة محفوظة. ارفع فيديو أو احذف الصور من «صور وفيديوهات».');
  });
  it('takes the server details without undoing what the browser learnt, and a missing file does not hold the note back', () => {
    const b = book(); let changes = 0; b.onChange = () => changes++;
    b.loaded(PIC, 'image', 800, 600);
    b.setInfo(new Map([[PIC, { id: PIC, fileName: 'p.png', contentType: 'image/png', size: 1, kind: 'image', width: 1080, height: 1920, durationSeconds: null }]]), [VIDEO, PIC]);
    expect(b.facts$(PIC)?.width).toBe(800);
    expect(b.known(VIDEO)).toBe(true);
    expect(changes).toBe(2);
    expect(welcomeMediaNote('mixed', [VIDEO, PIC], b, true)).toBe('');
  });
});

// ── sniffMedia: the server's type list and first-byte check ──

/** Bytes from numbers and text, padded to 16 like the start of a real file. */
function head(...parts: (number | string)[]): Uint8Array {
  const out: number[] = [];
  for (const p of parts) typeof p === 'number' ? out.push(p) : out.push(...[...p].map((c) => c.charCodeAt(0)));
  while (out.length < 16) out.push(0);
  return new Uint8Array(out);
}

const HEADS = {
  png: head(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a),
  jpeg: head(0xff, 0xd8, 0xff, 0xe0),
  gif: head('GIF89a'),
  webp: head('RIFF', 0, 0, 0, 0, 'WEBPVP8 '),
  mp4: head(0, 0, 0, 0x18, 'ftypisom'),
  oldMov: head(0, 0, 0, 8, 'wide'),
  webm: head(0x1a, 0x45, 0xdf, 0xa3),
  avi: head('RIFF', 0, 0, 0, 0, 'AVI LIST'),
};

describe('sniffMedia', () => {
  it('knows each picture the server takes by its first bytes', () => {
    expect(sniffMedia('image/png', HEADS.png)).toBe('image');
    expect(sniffMedia('image/jpeg', HEADS.jpeg)).toBe('image');
    expect(sniffMedia('image/gif', HEADS.gif)).toBe('image');
    expect(sniffMedia('image/webp', HEADS.webp)).toBe('image');
  });

  it('knows each video the server takes by its first bytes', () => {
    expect(sniffMedia('video/mp4', HEADS.mp4)).toBe('video');
    expect(sniffMedia('video/x-m4v', HEADS.mp4)).toBe('video');
    expect(sniffMedia('video/quicktime', HEADS.mp4)).toBe('video');
    expect(sniffMedia('video/quicktime', HEADS.oldMov)).toBe('video');
    expect(sniffMedia('video/webm', HEADS.webm)).toBe('video');
    expect(sniffMedia('video/x-matroska', HEADS.webm)).toBe('video');
    expect(sniffMedia('video/x-msvideo', HEADS.avi)).toBe('video');
  });

  it('reads the type as the server does: parameters and case do not matter', () => {
    expect(sniffMedia('IMAGE/PNG; charset=binary', HEADS.png)).toBe('image');
  });

  it('refuses a type the designer does not take', () => {
    expect(sniffMedia('image/svg+xml', head('<svg'))).toBe('badType');
    expect(sniffMedia('application/pdf', head('%PDF'))).toBe('badType');
    expect(sniffMedia('', HEADS.png)).toBe('badType');
  });

  it('refuses a file that is not what its type says', () => {
    expect(sniffMedia('image/png', HEADS.jpeg)).toBe('mismatch');
    expect(sniffMedia('image/webp', HEADS.avi)).toBe('mismatch');
    expect(sniffMedia('video/mp4', HEADS.oldMov)).toBe('mismatch');
    expect(sniffMedia('video/x-msvideo', HEADS.webp)).toBe('mismatch');
  });

  it('refuses a file too short to show its first bytes', () => {
    expect(sniffMedia('image/png', new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe('mismatch');
    expect(sniffMedia('image/jpeg', new Uint8Array([]))).toBe('mismatch');
  });

  it('has the demo limits: 5 MB for a picture, 20 MB for a video', () => {
    expect(DEMO_MEDIA_LIMITS).toEqual({ image: 5 * 1024 * 1024, video: 20 * 1024 * 1024 });
  });
});

// ── The upload limit a box shows: the catalog's in the normal build, never above the demo's in the demo ──

describe('uploadLimitMb and uploadLimits', () => {
  const demo = DEMO_MEDIA_LIMITS_MB;
  const video = { kind: 'video', maxMb: 100 } as const;
  const picture = { kind: 'image', maxMb: 5 } as const;
  const logo = { kind: 'image', maxMb: 2 } as const;
  const either = { kind: 'media', maxMb: 100 } as const;

  it('the demo limits are 5 MB for pictures and 20 MB for videos, from DEMO_MEDIA_LIMITS', () => {
    expect(demo).toEqual({ image: 5, video: 20 });
  });

  it('the normal build keeps the catalog value as it is', () => {
    expect(uploadLimitMb(video, 'video', null)).toBe(100);
    expect(uploadLimitMb(picture, 'image', null)).toBe(5);
    expect(uploadLimits(video, null, null)).toEqual([{ kind: null, mb: 100 }]);
    expect(uploadLimits(either, null, null)).toEqual([{ kind: null, mb: 100 }]);
  });

  it('the demo shows its own limit when the catalog allows more', () => {
    expect(uploadLimitMb(video, 'video', demo)).toBe(20);
    expect(uploadLimits(video, null, demo)).toEqual([{ kind: null, mb: 20 }]);
    expect(uploadLimits(picture, null, demo)).toEqual([{ kind: null, mb: 5 }]);
  });

  it('a catalog limit below the demo one stays (the 2 MB logo)', () => {
    expect(uploadLimitMb(logo, 'image', demo)).toBe(2);
    expect(uploadLimits(logo, null, demo)).toEqual([{ kind: null, mb: 2 }]);
  });

  it('a pictures-or-videos box shows one limit per kind in the demo', () => {
    expect(uploadLimits(either, null, demo)).toEqual([{ kind: 'image', mb: 5 }, { kind: 'video', mb: 20 }]);
  });

  it('a box limited to one kind shows that kind only', () => {
    expect(uploadLimits(either, 'video', demo)).toEqual([{ kind: null, mb: 20 }]);
    expect(uploadLimits(either, 'image', demo)).toEqual([{ kind: null, mb: 5 }]);
  });

  it('a rule without a limit: nothing in the normal build, the demo limit in the demo', () => {
    expect(uploadLimitMb({ kind: 'video' }, 'video', null)).toBeUndefined();
    expect(uploadLimits({ kind: 'video' }, null, null)).toEqual([]);
    expect(uploadLimits({ kind: 'video' }, null, demo)).toEqual([{ kind: null, mb: 20 }]);
    expect(uploadLimits(undefined, null, null)).toEqual([]);
  });
});
