// What the restaurant and café previews both work out: the welcome's media, the
// receipt step on the confirmation, and which cart and category a screen shows.

import { mediaIdOf, welcomePlays } from '../core/media';
import { SimCtx } from './sim-context';
import { DemoLine } from './sim-demo';

/** The parts of the preview's context these rules read. */
export type SimReads = Pick<SimCtx, 'play' | 'demo' | 'en' | 'tick' | 'v' | 's' | 'b' | 'seconds' | 'state' | 'media'>;

/** The setting a tap on the welcome's media opens: the media list when the mode plays media, else the mode. */
export function welcomeMediaKey(mode: string): string {
  return ['images', 'video', 'mixed'].includes(mode) ? 'userScreens.welcome.media' : 'userScreens.welcome.mediaMode';
}

/** The media the welcome plays, as the kiosk picks them: in English the English list when it has media. */
export function welcomeMediaIds(c: SimReads, mode: string): string[] {
  const en = c.en ? c.v('userScreens.welcome.mediaEn') : null;
  const v = Array.isArray(en) && en.length ? en : c.v('userScreens.welcome.media');
  const ids = Array.isArray(v) ? v.map((x) => mediaIdOf(x)).filter((x): x is string => !!x) : [];
  // Only what the kiosk itself would play in this mode.
  return welcomePlays(mode, ids, (id) => c.media.kind(id));
}

/** The slide showing now: each stays the design's seconds. */
export function welcomeSlide(c: SimReads): number {
  return Math.floor(c.tick / c.seconds('userScreens.welcome.slideSeconds', 6));
}

/** The media file on screen now, or null when the welcome plays none. */
export function welcomeMediaNow(c: SimReads, mode: string): string | null {
  const ids = welcomeMediaIds(c, mode);
  return ids.length ? ids[welcomeSlide(c) % ids.length] : null;
}

/** The receipt step the confirmation shows in the simulated state. */
export function printStep(c: SimReads): 'none' | 'ask' | 'failed' | 'printed' {
  if (!c.b('hardware.printer.enabled')) return 'none';
  if (c.state.paperOut || c.state.printerError) return 'failed';
  if (c.s('hardware.printer.autoPrint', 'always') === 'onRequest') return 'ask';
  return 'printed';
}

/** The setting a tap on the receipt step opens. */
export function printKey(c: SimReads): string {
  return printStep(c) === 'ask' ? 'hardware.printer.autoPrint' : 'hardware.printer.enabled';
}

/** Play mode shows the demo's cart; pick mode the fixed one. */
export function previewCart(c: SimReads, fixed: DemoLine[]): DemoLine[] {
  return c.play ? c.demo.cart : fixed;
}

/** Play mode shows the demo's category; pick mode the first. */
export function previewCategory(c: SimReads): number {
  return c.play ? c.demo.category : 0;
}
