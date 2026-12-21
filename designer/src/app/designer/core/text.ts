// Cutting text to a length the way the server does (DesignStore.Cut).

/** At most [max] UTF-16 units, never half of a pair: an emoji cut in two is not text. */
export function cutText(s: string, max: number): string {
  if (s.length <= max) return s;
  const code = s.charCodeAt(max - 1);
  return s.slice(0, code >= 0xd800 && code <= 0xdbff ? max - 1 : max);
}
