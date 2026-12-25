import { getPath } from './catalog';
import { KfCatalog } from './models';

// ── The phone's Edit · Preview tabs (guided editor) ──────────────────────────

/** The pane a phone shows: the step's fields or the kiosk preview, one at a time. */
export type KfPhoneTab = 'edit' | 'preview';

/** The tab once the open step is `now` (it was `was`): a new step always opens on its fields. */
export function phoneTabOnStep(tab: KfPhoneTab, was: string | null, now: string): KfPhoneTab {
  return was !== null && was !== now ? 'edit' : tab;
}

/** The kiosk screens of every setting whose value differs between two drafts (a setting no screen shows adds none). */
export function changedScreens(catalog: KfCatalog, before: unknown, after: unknown): string[] {
  const found = new Set<string>();
  for (const p of catalog.properties) {
    if (!p.screens?.length || JSON.stringify(getPath(before, p.path)) === JSON.stringify(getPath(after, p.path))) continue;
    for (const s of p.screens) found.add(s);
  }
  return [...found];
}
