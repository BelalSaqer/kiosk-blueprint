import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  DEMO_MEDIA_LIMITS,
  DEMO_MEDIA_LIMITS_MB,
  KfMediaBook,
  checkUpload,
  uniqueWords,
  VIDEO_ACCEPT,
  mediaBoxesFor,
  mediaLeftOut,
  mediaLeftOutNote,
  mediaTypeList,
  mediaTypeOf,
  recommendedLine,
  sniffMedia,
  uploadLimitMb,
  uploadLimits,
  welcomeMediaNote,
  welcomePlays,
} from './media';

describe('the allowed types (test-fixtures/media-types.json, shared with the server)', () => {
  it('are the same list, with the same kinds', () => {
    const shared = JSON.parse(readFileSync(new URL('../../../../../test-fixtures/media-types.json', import.meta.url), 'utf8')) as {
      types: { type: string; kind: string }[];
    };
    const key = (t: { type: string; kind: string }) => t.type + ' ' + t.kind;
    expect(mediaTypeList().map(key).sort()).toEqual(shared.types.map(key).sort());
  });
});

const kinds: Record<string, 'image' | 'video'> = { i1: 'image', i2: 'image', v1: 'video', v2: 'video' };
const kindOf = (id: string) => kinds[id];

describe('welcomePlays (as the kiosk picks them)', () => {
  it('plays only pictures for "images" and only videos for "video"', () => {
    expect(welcomePlays('images', ['i1', 'v1', 'i2'], kindOf)).toEqual(['i1', 'i2']);
    expect(welcomePlays('video', ['i1', 'v1', 'v2'], kindOf)).toEqual(['v1', 'v2']);
  });
  it('plays everything, in order, for "mixed"', () =>
    expect(welcomePlays('mixed', ['v1', 'i1', 'v2'], kindOf)).toEqual(['v1', 'i1', 'v2']));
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
  it('names the videos the kiosk plays when "images" has no pictures', () =>
    expect(mediaLeftOut('images', ['v1', 'v2'], kindOf)).toEqual({ kind: 'video', count: 2 }));
  it('names the pictures the kiosk plays when "video" has no videos', () =>
    expect(mediaLeftOut('video', ['i1'], kindOf)).toEqual({ kind: 'image', count: 1 }));
  it('says nothing when the chosen kind is there (the kiosk plays only it)', () => {
    expect(mediaLeftOut('images', ['i1', 'v1'], kindOf)).toBeNull();
    expect(mediaLeftOut('mixed', ['v1'], kindOf)).toBeNull();
    expect(mediaLeftOut('images', [], kindOf)).toBeNull();
  });
  it('words the note with the count', () => {
    expect(mediaLeftOutNote({ kind: 'video', count: 2 }, true)).toBe(
      'لا توجد صور، لذا يعرض الكشك ٢ فيديو محفوظ. ارفع صورًا أو احذف الفيديو من «صور وفيديوهات».',
    );
    expect(mediaLeftOutNote({ kind: 'image', count: 3 }, true)).toBe(
      'لا توجد فيديوهات، لذا يعرض الكشك ٣ صور محفوظة. ارفع فيديو أو احذف الصور من «صور وفيديوهات».',
    );
    expect(mediaLeftOutNote({ kind: 'video', count: 1 }, false)).toBe(
      'No pictures, so the kiosk shows the 1 saved video. Upload pictures, or delete it in "Pictures and videos".',
    );
  });
});

describe('mediaBoxesFor', () => {
  it.each([
    ['images', ['image']],
    ['video', ['video']],
    ['mixed', ['image', 'video']],
    ['posters', []],
    ['none', []],
    ['', []],
  ])('%s → %j', (mode, boxes) => expect(mediaBoxesFor(mode)).toEqual(boxes));
});

describe('the video files taken', () => {
  it('accepts the six video kinds, by type and by name', () => {
    for (const x of [
      'video/mp4',
      'video/quicktime',
      'video/x-m4v',
      'video/webm',
      'video/x-matroska',
      'video/x-msvideo',
      '.mp4',
      '.mov',
      '.m4v',
      '.webm',
      '.mkv',
      '.avi',
    ])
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
  const VIDEO = 'aaaaaaaa-0000-0000-0000-000000000001',
    PIC = 'aaaaaaaa-0000-0000-0000-000000000002';
  const book = () => {
    const b = new KfMediaBook();
    b.setUrls({ [VIDEO]: 'media/v', [PIC]: 'media/p' });
    return b;
  };
  it('shows no note while the details load, and no false «لا توجد فيديوهات» once they are in', () => {
    const b = book();
    let changes = 0;
    b.onChange = () => changes++;
    expect(welcomeMediaNote('video', [VIDEO, PIC], b, true)).toBe('');
    b.loaded(VIDEO, 'video', 1080, 1920, 30);
    expect(welcomeMediaNote('video', [VIDEO, PIC], b, true)).toBe('');
    b.loaded(PIC, 'image', 1080, 1920);
    expect(welcomeMediaNote('video', [VIDEO, PIC], b, true)).toBe('');
    expect(changes).toBe(2);
  });
  it('still names media the box hides, once known', () => {
    const b = book();
    b.loaded(PIC, 'image', 1080, 1920);
    expect(welcomeMediaNote('video', [PIC], b, true)).toBe(
      'لا توجد فيديوهات، لذا يعرض الكشك ١ صورة محفوظة. ارفع فيديو أو احذف الصور من «صور وفيديوهات».',
    );
  });
  it('takes the server details without undoing what the browser learnt, and a missing file does not hold the note back', () => {
    const b = book();
    let changes = 0;
    b.onChange = () => changes++;
    b.loaded(PIC, 'image', 800, 600);
    b.setInfo(
      new Map([
        [
          PIC,
          {
            id: PIC,
            fileName: 'p.png',
            contentType: 'image/png',
            size: 1,
            kind: 'image',
            width: 1080,
            height: 1920,
            durationSeconds: null,
          },
        ],
      ]),
      [VIDEO, PIC],
    );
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
    expect(uploadLimits(either, null, demo)).toEqual([
      { kind: 'image', mb: 5 },
      { kind: 'video', mb: 20 },
    ]);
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

// ── checkUpload: which files a box takes, and why it refuses the others ──

describe('checkUpload', () => {
  const MB = 1024 * 1024;
  const file = (name: string, type: string, mb = 1) => ({ name, type, size: mb * MB });
  const png = (name = 'a.png', mb = 1) => file(name, 'image/png', mb);
  const mp4 = (name = 'v.mp4', mb = 1) => file(name, 'video/mp4', mb);
  const one = { list: false, count: 0, only: null, demo: null } as const;
  const list = (count: number) => ({ list: true, count, only: null, demo: null }) as const;
  const en = (r: { errors: { en: string }[] }) => r.errors.map((e) => e.en);

  it('takes a good file and refuses nothing', () => {
    const f = png();
    expect(checkUpload([f], { kind: 'image', maxMb: 5 }, one)).toEqual({ take: [f], errors: [] });
  });

  it('a single box takes one file; the rest are refused once, together', () => {
    const r = checkUpload([png('a.png'), png('b.png'), png('c.png')], { kind: 'image' }, one);
    expect(r.take.map((f) => f.name)).toEqual(['a.png']);
    expect(en(r)).toEqual(['Too many files: the rest were not uploaded.']);
  });

  it('a list takes up to its room: maxItems less what it holds, else 8', () => {
    expect(checkUpload([png('a'), png('b'), png('c')], { kind: 'image', maxItems: 4 }, list(2)).take.map((f) => f.name)).toEqual([
      'a',
      'b',
    ]);
    expect(
      checkUpload(
        Array.from({ length: 10 }, (_, i) => png(`p${i}`)),
        { kind: 'image' },
        list(0),
      ).take,
    ).toHaveLength(8);
  });

  it('a full list takes nothing (and a list over its room never takes a negative count)', () => {
    const r = checkUpload([png()], { kind: 'image', maxItems: 3 }, list(5));
    expect(r.take).toEqual([]);
    expect(en(r)).toEqual(['Too many files: the rest were not uploaded.']);
  });

  it('refuses a file over the catalog limit, by name, and takes one of exactly the limit', () => {
    const r = checkUpload([png('big.png', 5.01), png('ok.png', 5)], { kind: 'image', maxMb: 5, maxItems: 8 }, list(0));
    expect(r.take.map((f) => f.name)).toEqual(['ok.png']);
    expect(r.errors).toEqual([{ ar: 'big.png أكبر من ٥ ميجا.', en: 'big.png is over 5 MB.' }]);
  });

  it('uses the demo limit for the kind when the catalog allows more', () => {
    const rule = { kind: 'media', maxMb: 100, maxItems: 8 } as const;
    const demo = { list: true, count: 0, only: null, demo: DEMO_MEDIA_LIMITS_MB } as const;
    const r = checkUpload([mp4('long.mp4', 21), mp4('short.mp4', 20), png('pic.png', 6)], rule, demo);
    expect(r.take.map((f) => f.name)).toEqual(['short.mp4']);
    expect(en(r)).toEqual(['long.mp4 is over 20 MB.', 'pic.png is over 5 MB.']);
    // The normal build takes all three.
    expect(checkUpload([mp4('long.mp4', 21), mp4('short.mp4', 20), png('pic.png', 6)], rule, list(0)).take).toHaveLength(3);
  });

  it('refuses a file of the wrong kind for the rule', () => {
    expect(en(checkUpload([mp4('clip.mp4')], { kind: 'image' }, one))).toEqual(['clip.mp4: not the right kind of file.']);
    expect(en(checkUpload([png('logo.png')], { kind: 'video' }, one))).toEqual(['logo.png: not the right kind of file.']);
  });

  it('refuses a file of the wrong kind for a box that shows one kind only', () => {
    const videoBox = { list: true, count: 0, only: 'video', demo: null } as const;
    const r = checkUpload([png('pic.png'), mp4('clip.mp4')], { kind: 'media', maxItems: 8 }, videoBox);
    expect(r.take.map((f) => f.name)).toEqual(['clip.mp4']);
    expect(en(r)).toEqual(['pic.png: not the right kind of file.']);
  });

  it('knows an AVI or MKV without a type as a video from its name', () => {
    const r = checkUpload([file('film.avi', ''), file('film.mkv', 'application/octet-stream')], { kind: 'video', maxItems: 8 }, list(0));
    expect(r.take.map((f) => f.name)).toEqual(['film.avi', 'film.mkv']);
  });

  it('keeps the files it takes, as they were given, in order', () => {
    const a = png('a.png'),
      b = png('b.png');
    const r = checkUpload([a, mp4('x.mp4'), b], { kind: 'image', maxItems: 8 }, list(0));
    expect(r.take[0]).toBe(a);
    expect(r.take[1]).toBe(b);
  });

  it('lists its refusals in the order of the files, the count first', () => {
    const r = checkUpload([png('big.png', 9), mp4('clip.mp4'), png('c.png')], { kind: 'image', maxMb: 5, maxItems: 2 }, list(0));
    expect(en(r)).toEqual([
      'Too many files: the rest were not uploaded.',
      'big.png is over 5 MB.',
      'clip.mp4: not the right kind of file.',
    ]);
  });
});

// ── What an upload box shows: every refusal of a batch, each once ──

describe('uniqueWords', () => {
  const w = (en: string, ar = `ع ${en}`) => ({ ar, en });

  it('keeps every message once, first one first', () => {
    expect(uniqueWords([w('a'), w('b'), w('a'), w('c'), w('b')])).toEqual([w('a'), w('b'), w('c')]);
  });

  it('leaves a list without repeats as it is, and an empty one empty', () => {
    expect(uniqueWords([w('a'), w('b')])).toEqual([w('a'), w('b')]);
    expect(uniqueWords([])).toEqual([]);
  });

  it('counts two messages as one only when both languages match', () => {
    expect(uniqueWords([w('a', 'x'), w('a', 'y')])).toHaveLength(2);
  });
});

describe('a batch an upload box refuses (checkUpload, then uniqueWords, as the box shows it)', () => {
  const MB = 1024 * 1024;
  const file = (name: string, type: string, mb = 1) => ({ name, type, size: mb * MB });
  const shown = (files: { name: string; type: string; size: number }[], maxItems: number) =>
    uniqueWords(checkUpload(files, { kind: 'image', maxMb: 5, maxItems }, { list: true, count: 0, only: null, demo: null }).errors).map(
      (e) => e.en,
    );

  it('shows "too many files" together with the refusals after it, first', () => {
    const files = [file('big.png', 'image/png', 9), file('clip.mp4', 'video/mp4'), file('a.png', 'image/png'), file('b.png', 'image/png')];
    expect(shown(files, 3)).toEqual([
      'Too many files: the rest were not uploaded.',
      'big.png is over 5 MB.',
      'clip.mp4: not the right kind of file.',
    ]);
  });

  it('shows one line for the same refusal twice', () => {
    expect(shown([file('x.mp4', 'video/mp4'), file('x.mp4', 'video/mp4')], 8)).toEqual(['x.mp4: not the right kind of file.']);
  });
});
