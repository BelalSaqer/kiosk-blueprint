/** A picture's or a video's size, measured by the browser before it is kept. */

export async function imageSize(file: Blob): Promise<{ width: number | null; height: number | null; duration: null }> {
  try {
    const b = await createImageBitmap(file);
    const out = { width: b.width, height: b.height, duration: null };
    b.close();
    return out;
  } catch {
    return { width: null, height: null, duration: null };
  }
}

/** The size of a picture already kept, at its address; null when the browser cannot show it. */
export async function imageSizeAt(url: string): Promise<{ width: number; height: number } | null> {
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    return null;
  }
  return img.naturalWidth && img.naturalHeight ? { width: img.naturalWidth, height: img.naturalHeight } : null;
}

export function videoSize(file: Blob): Promise<{ width: number | null; height: number | null; duration: number | null }> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (w: number | null, h: number | null, d: number | null) => {
      URL.revokeObjectURL(url);
      resolve({ width: w, height: h, duration: d });
    };
    const timer = setTimeout(() => done(null, null, null), 8000);
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => {
      clearTimeout(timer);
      done(v.videoWidth || null, v.videoHeight || null, isFinite(v.duration) ? v.duration : null);
    };
    v.onerror = () => {
      clearTimeout(timer);
      done(null, null, null);
    };
    v.src = url;
  });
}
