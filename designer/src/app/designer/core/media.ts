import { KfAssetRule, KfJson, KfMediaInfo, KfMediaUpload, KfWords } from './models';
import { localDigits, localNumber } from './numbers';
export interface KfMediaFacts {
  kind: 'image' | 'video' | null;
  width?: number | null;
  height?: number | null;
  durationSeconds?: number | null;
  fileName?: string | null;
  size?: number | null;
  videoCodec?: string | null;
}

/** The upload boxes the welcome step shows for a media mode: pictures, videos, both, or none. */
export function mediaBoxesFor(mode: string): ('image' | 'video')[] {
  return mode === 'images' ? ['image'] : mode === 'video' ? ['video'] : mode === 'mixed' ? ['image', 'video'] : [];
}

/**
 * The welcome items the kiosk plays, as kiosk_app's welcomeMediaFor picks them:
 * pictures for "images", videos for "video", everything for "mixed", nothing for
 * posters or none; when the chosen kind has none, the kiosk plays the whole list.
 */
export function welcomePlays(mode: string, ids: readonly string[], kindOf: (id: string) => 'image' | 'video'): string[] {
  if (mode !== 'images' && mode !== 'video' && mode !== 'mixed') return [];
  const picked = mode === 'mixed' ? [...ids] : ids.filter((id) => kindOf(id) === (mode === 'images' ? 'image' : 'video'));
  return picked.length ? picked : [...ids];
}

/** The mediaId of an asset value ({ "mediaId": "…" }), or null. */
export function mediaIdOf(v: KfJson | undefined): string | null {
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof v['mediaId'] === 'string') return v['mediaId'];
  return null;
}

/**
 * Where a design's media are and what they are, for the editor and the
 * simulator: addresses of the files on the designer server and of new
 * uploads, and the kind and size learnt from the file or from loading it.
 */
export class KfMediaBook {
  private readonly urls = new Map<string, string>();
  private readonly facts = new Map<string, KfMediaFacts>();
  /** Called whenever a file's details change, so what is worked out from them can be worked out again. */
  onChange: (() => void) | null = null;

  setUrls(map: Record<string, string | null> | null | undefined) {
    for (const [id, url] of Object.entries(map ?? {})) if (url) this.urls.set(id.toLowerCase(), url);
  }

  addUpload(m: KfMediaUpload) {
    const id = m.mediaId.toLowerCase();
    if (m.url) this.urls.set(id, m.url);
    const kind = m.kind === 'video' || m.contentType?.startsWith('video/') ? 'video' : 'image';
    this.facts.set(id, {
      kind,
      width: m.width,
      height: m.height,
      durationSeconds: m.durationSeconds,
      fileName: m.fileName,
      size: m.size,
      videoCodec: m.videoCodec,
    });
    this.onChange?.();
  }

  /**
   * The server's details of the saved files. What the browser already learnt stays;
   * a file the server does not have counts as known (failed), so nothing waits for it.
   */
  setInfo(info: ReadonlyMap<string, KfMediaInfo>, ids: readonly string[]) {
    for (const raw of ids) {
      const id = raw.toLowerCase();
      if (this.facts.has(id)) continue;
      const m = info.get(raw) ?? info.get(id);
      this.facts.set(
        id,
        m
          ? { kind: m.kind, width: m.width, height: m.height, durationSeconds: m.durationSeconds, fileName: m.fileName, size: m.size }
          : { kind: null },
      );
    }
    this.onChange?.();
  }

  /** Whether the file's details are in (found or failed). */
  known(id: string | null): boolean {
    return !!id && this.facts.has(id.toLowerCase());
  }

  url(id: string | null): string | null {
    if (!id) return null;
    return this.urls.get(id.toLowerCase()) ?? null;
  }

  /** What the file is; an unknown one is tried as a picture first. */
  kind(id: string | null): 'image' | 'video' {
    return (id && this.facts.get(id.toLowerCase())?.kind) || 'image';
  }

  facts$(id: string | null): KfMediaFacts | null {
    return id ? (this.facts.get(id.toLowerCase()) ?? null) : null;
  }

  /** A picture that would not load is tried as a video. */
  notImage(id: string) {
    const k = id.toLowerCase();
    const f = this.facts.get(k);
    if (f?.kind === 'video') return;
    this.facts.set(k, { ...(f ?? {}), kind: 'video' });
    this.onChange?.();
  }

  /** The browser loaded it: its real size (and length). */
  loaded(id: string, kind: 'image' | 'video', width: number, height: number, duration?: number) {
    const k = id.toLowerCase();
    const f = this.facts.get(k) ?? { kind };
    this.facts.set(k, {
      ...f,
      kind,
      width: f.width ?? width,
      height: f.height ?? height,
      durationSeconds: f.durationSeconds ?? (duration && isFinite(duration) ? duration : null),
    });
    this.onChange?.();
  }
}

/**
 * Welcome media the kiosk plays although the mode's box doesn't show it: when
 * the chosen kind has none, the kiosk plays the whole list (see welcomePlays).
 */
export function mediaLeftOut(
  mode: string,
  ids: readonly string[],
  kindOf: (id: string) => 'image' | 'video',
): { kind: 'image' | 'video'; count: number } | null {
  if (mode !== 'images' && mode !== 'video') return null;
  const shownKind = mode === 'images' ? 'image' : 'video';
  if (ids.some((id) => kindOf(id) === shownKind)) return null;
  const count = ids.filter((id) => kindOf(id) !== shownKind).length;
  return count ? { kind: shownKind === 'image' ? 'video' : 'image', count } : null;
}

/** The note for media the kiosk plays that the box hides. */
export function mediaLeftOutNote(left: { kind: 'image' | 'video'; count: number }, arabic: boolean): string {
  const n = localNumber(left.count, arabic);
  if (left.kind === 'video')
    return arabic
      ? `لا توجد صور، لذا يعرض الكشك ${n} فيديو محفوظ. ارفع صورًا أو احذف الفيديو من «صور وفيديوهات».`
      : `No pictures, so the kiosk shows the ${n} saved video${left.count === 1 ? '' : 's'}. Upload pictures, or delete ${left.count === 1 ? 'it' : 'them'} in "Pictures and videos".`;
  return arabic
    ? `لا توجد فيديوهات، لذا يعرض الكشك ${n} ${left.count === 1 ? 'صورة محفوظة' : 'صور محفوظة'}. ارفع فيديو أو احذف الصور من «صور وفيديوهات».`
    : `No videos, so the kiosk shows the ${n} saved picture${left.count === 1 ? '' : 's'}. Upload a video, or delete ${left.count === 1 ? 'it' : 'them'} in "Pictures and videos".`;
}

/**
 * The kinds of file a design may use: each type, its kind, its file names, and how it starts.
 * The server keeps the same list (server/MediaTypes.cs); both are checked against
 * test-fixtures/media-types.json.
 */
const MEDIA_FILES: readonly { type: string; kind: 'image' | 'video'; ext: readonly string[]; looks: (b: Uint8Array) => boolean }[] = [
  { type: 'image/png', kind: 'image', ext: ['png'], looks: (b) => b.length > 8 && b[0] === 0x89 && at(b, 1, 'PNG') },
  {
    type: 'image/jpeg',
    kind: 'image',
    ext: ['jpg', 'jpeg'],
    looks: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  { type: 'image/gif', kind: 'image', ext: ['gif'], looks: (b) => b.length > 6 && at(b, 0, 'GIF8') },
  { type: 'image/webp', kind: 'image', ext: ['webp'], looks: (b) => b.length > 12 && at(b, 0, 'RIFF') && at(b, 8, 'WEBP') },
  { type: 'video/mp4', kind: 'video', ext: ['mp4'], looks: isoMedia },
  { type: 'video/quicktime', kind: 'video', ext: ['mov'], looks: (b) => isoMedia(b) || quickTime(b) },
  { type: 'video/x-m4v', kind: 'video', ext: ['m4v'], looks: isoMedia },
  { type: 'video/webm', kind: 'video', ext: ['webm'], looks: ebml },
  { type: 'video/x-matroska', kind: 'video', ext: ['mkv'], looks: ebml },
  { type: 'video/x-msvideo', kind: 'video', ext: ['avi'], looks: (b) => b.length > 12 && at(b, 0, 'RIFF') && at(b, 8, 'AVI ') },
];

/** Every type a design may use, with its kind (for the shared test). */
export const mediaTypeList = () => MEDIA_FILES.map(({ type, kind }) => ({ type, kind }));

function at(b: Uint8Array, i: number, text: string): boolean {
  return [...text].every((c, j) => b[i + j] === c.charCodeAt(0));
}
/** MP4, M4V and most MOV files: an "ftyp" box first. */
function isoMedia(b: Uint8Array): boolean {
  return b.length > 12 && at(b, 4, 'ftyp');
}
/** Older MOV files start with another QuickTime box. */
function quickTime(b: Uint8Array): boolean {
  return b.length > 12 && ['moov', 'mdat', 'wide', 'free', 'skip'].some((box) => at(b, 4, box));
}
/** WebM and MKV: the EBML header. */
function ebml(b: Uint8Array): boolean {
  return b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
}

/** The file picker's list for videos: each video type and its file names (an AVI or MKV often comes without a type). */
export const VIDEO_ACCEPT = MEDIA_FILES.filter((f) => f.kind === 'video')
  .flatMap((v) => [v.type, ...v.ext.map((e) => '.' + e)])
  .join(',');
/** The file picker's list for pictures. GIF is taken when it comes in a design file, but not offered: a kiosk shows no animation. */
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp';

/** A file's type as the server takes it: the browser's, or from its name when the browser gives none or another spelling (AVI, MKV). */
export function mediaTypeOf(name: string, type: string): string {
  if (type.startsWith('image/') || MEDIA_FILES.some((f) => f.kind === 'video' && f.type === type)) return type;
  const ext = name.toLowerCase().split('.').pop() ?? '';
  return MEDIA_FILES.find((f) => f.kind === 'video' && f.ext.includes(ext))?.type ?? type;
}

/** The guided upload box's line: the suggested size and what to upload; '' when the rule gives no size. */
export function recommendedLine(rule: KfAssetRule | undefined, only: 'image' | 'video' | null, arabic: boolean): string {
  if (!rule?.recommendedWidth || !rule.recommendedHeight) return '';
  // A size has no thousands mark: ١٠٨٠×١٩٢٠.
  const digits = (n: number) => localDigits(n, arabic);
  const size = `${digits(rule.recommendedWidth)}×${digits(rule.recommendedHeight)}`;
  const kind = only ?? (rule.kind === 'media' ? null : rule.kind);
  const what =
    kind === 'image'
      ? arabic
        ? 'صور JPG أو PNG'
        : 'JPG or PNG pictures'
      : kind === 'video'
        ? arabic
          ? 'فيديو MP4 بدون صوت'
          : 'an MP4 video without sound'
        : arabic
          ? 'صور أو فيديو MP4 بدون صوت'
          : 'pictures or an MP4 video without sound';
  return arabic ? `المقاس المقترح: ${size} · ${what}` : `Suggested size: ${size} · ${what}`;
}

/**
 * The welcome step's note about media the kiosk plays although the box hides them.
 * While any file's details are still loading there is no note, rather than a wrong one.
 */
export function welcomeMediaNote(mode: string, ids: readonly string[], book: Pick<KfMediaBook, 'kind' | 'known'>, arabic: boolean): string {
  if (ids.some((id) => !book.known(id))) return '';
  const kindOf = (id: string) => book.kind(id);
  if (!welcomePlays(mode, ids, kindOf).length) return '';
  const left = mediaLeftOut(mode, ids, kindOf);
  return left ? mediaLeftOutNote(left, arabic) : '';
}

// ── What a file really is (the server's check, for the demo build that has no server) ──

const MB = 1024 * 1024;
/** The demo keeps files in the browser, so it takes smaller ones than the server's 100 MB. */
export const DEMO_MEDIA_LIMITS = { image: 5 * MB, video: 20 * MB } as const;
/** How many bytes from a file's start sniffMedia needs. */
export const SNIFF_BYTES = 16;

/**
 * What a file is, from its type and its first bytes (SNIFF_BYTES of them): a picture,
 * a video, a type the designer does not take, or a file that is not what its type says.
 */
export function sniffMedia(type: string, head: Uint8Array): 'image' | 'video' | 'badType' | 'mismatch' {
  const wanted = type.split(';')[0].trim().toLowerCase();
  const t = MEDIA_FILES.find((f) => f.type === wanted);
  if (!t) return 'badType';
  return t.looks(head) ? t.kind : 'mismatch';
}

// ── The upload limit a box shows and checks ──

/** The demo's limits in megabytes; null in the normal build. */
export type KfDemoLimitsMb = { image: number; video: number };
export const DEMO_MEDIA_LIMITS_MB: KfDemoLimitsMb = { image: DEMO_MEDIA_LIMITS.image / MB, video: DEMO_MEDIA_LIMITS.video / MB };

/**
 * The largest file of a kind a setting takes, in MB: the catalog's own limit in the
 * normal build; in the demo the smaller of that and the demo's, so a box never
 * promises more than the demo keeps.
 */
export function uploadLimitMb(rule: KfAssetRule | undefined, kind: 'image' | 'video', demo: KfDemoLimitsMb | null): number | undefined {
  const own = rule?.maxMb;
  if (!demo) return own;
  return own ? Math.min(own, demo[kind]) : demo[kind];
}

/**
 * The limits a box's hint shows: one for the whole box when every kind it takes has the
 * same limit (kind null), else one per kind (a pictures-or-videos box in the demo).
 */
export function uploadLimits(
  rule: KfAssetRule | undefined,
  only: 'image' | 'video' | null,
  demo: KfDemoLimitsMb | null,
): { kind: 'image' | 'video' | null; mb: number }[] {
  const kind = only ?? (rule?.kind === 'image' || rule?.kind === 'video' ? rule.kind : null);
  if (kind) {
    const mb = uploadLimitMb(rule, kind, demo);
    return mb ? [{ kind: null, mb }] : [];
  }
  const image = uploadLimitMb(rule, 'image', demo);
  const video = uploadLimitMb(rule, 'video', demo);
  if (image === video) return image ? [{ kind: null, mb: image }] : [];
  return [...(image ? [{ kind: 'image' as const, mb: image }] : []), ...(video ? [{ kind: 'video' as const, mb: video }] : [])];
}

// ── Which files an upload box takes ──

/** A file offered to an upload box: what the checks read of it (a browser File is one). */
export interface KfUploadFile {
  readonly name: string;
  readonly type: string;
  readonly size: number;
}

/**
 * Which of the files a box takes, in order, and why it turns the others away:
 * the room left (a list holds the rule's maxItems, else 8; a single box one),
 * the size limit for each file's kind (uploadLimitMb: the catalog's, never above
 * the demo's), and the file's kind against the rule's and the box's own.
 * A file's kind comes from mediaTypeOf, so an AVI or MKV without a type counts as a video.
 */
export function checkUpload<F extends KfUploadFile>(
  files: readonly F[],
  rule: KfAssetRule | undefined,
  box: { list: boolean; count: number; only: 'image' | 'video' | null; demo: KfDemoLimitsMb | null },
): { take: F[]; errors: KfWords[] } {
  const errors: KfWords[] = [];
  const room = box.list ? (rule?.maxItems ?? 8) - box.count : 1;
  const offered = files.slice(0, Math.max(0, room));
  if (offered.length < files.length)
    errors.push({ ar: 'تجاوزت عدد الملفات المسموح؛ لم تُرفع البقية.', en: 'Too many files: the rest were not uploaded.' });
  const take: F[] = [];
  for (const f of offered) {
    const isVideo = mediaTypeOf(f.name, f.type).startsWith('video/');
    const maxMb = uploadLimitMb(rule, isVideo ? 'video' : 'image', box.demo);
    if (maxMb && f.size > maxMb * 1024 * 1024) {
      errors.push({ ar: `${f.name} أكبر من ${localNumber(maxMb, true)} ميجا.`, en: `${f.name} is over ${maxMb} MB.` });
      continue;
    }
    if (
      (rule?.kind === 'image' && isVideo) ||
      (rule?.kind === 'video' && !isVideo) ||
      (box.only === 'image' && isVideo) ||
      (box.only === 'video' && !isVideo)
    ) {
      errors.push({ ar: `${f.name}: نوع الملف غير مناسب.`, en: `${f.name}: not the right kind of file.` });
      continue;
    }
    take.push(f);
  }
  return { take, errors };
}

/**
 * A list of messages without repeats (the same words in both languages), first one first:
 * an upload box shows every refusal of a batch, each once.
 */
export function uniqueWords(list: readonly KfWords[]): KfWords[] {
  const seen = new Set<string>();
  return list.filter((w) => {
    const key = `${w.ar}\u0000${w.en}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
