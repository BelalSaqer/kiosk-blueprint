import { describe, expect, it } from 'vitest';
import { KfMediaBook, VIDEO_ACCEPT, mediaBoxesFor, mediaLeftOut, mediaLeftOutNote, mediaTypeOf, recommendedLine, welcomeMediaNote, welcomePlays } from './media';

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
