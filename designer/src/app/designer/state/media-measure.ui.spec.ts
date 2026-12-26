import { afterEach, describe, expect, it, vi } from 'vitest';
import { imageSize, imageSizeAt, videoSize } from './media-measure';

describe('media-measure (sizes the browser measures)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('reads a picture’s size, and gives no size when the browser cannot read it', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', async () => ({ width: 640, height: 480, close }));
    expect(await imageSize(new Blob())).toEqual({ width: 640, height: 480, duration: null });
    expect(close).toHaveBeenCalled();
    vi.stubGlobal('createImageBitmap', async () => {
      throw new Error('not a picture');
    });
    expect(await imageSize(new Blob())).toEqual({ width: null, height: null, duration: null });
  });

  it('reads the size of a kept picture at its address, and gives none when the browser cannot show it', async () => {
    let shown = true;
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        naturalWidth = 640;
        naturalHeight = 480;
        decode = () => (shown ? Promise.resolve() : Promise.reject(new Error('not a picture')));
      },
    );
    expect(await imageSizeAt('blob:a')).toEqual({ width: 640, height: 480 });
    shown = false;
    expect(await imageSizeAt('blob:a')).toBeNull();
  });

  it('reads a video’s size and length from its metadata', async () => {
    const made: HTMLVideoElement[] = [];
    const create = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = create(tag);
      if (tag === 'video') made.push(el as HTMLVideoElement);
      return el;
    });
    const p = videoSize(new Blob());
    const v = made[0];
    Object.defineProperties(v, { videoWidth: { value: 1080 }, videoHeight: { value: 1920 }, duration: { value: 12.5 } });
    v.onloadedmetadata!(new Event('loadedmetadata'));
    expect(await p).toEqual({ width: 1080, height: 1920, duration: 12.5 });
    vi.restoreAllMocks();
  });

  it('gives no size for a video the browser cannot read, or that never answers in 8 seconds', async () => {
    const made: HTMLVideoElement[] = [];
    const create = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = create(tag);
      if (tag === 'video') made.push(el as HTMLVideoElement);
      return el;
    });
    const broken = videoSize(new Blob());
    made[0].onerror!(new Event('error'));
    expect(await broken).toEqual({ width: null, height: null, duration: null });
    vi.useFakeTimers();
    const silent = videoSize(new Blob());
    vi.advanceTimersByTime(8000);
    expect(await silent).toEqual({ width: null, height: null, duration: null });
    vi.restoreAllMocks();
  });
});
