// ── The phone's Edit · Preview tabs (guided editor) ──────────────────────────

/** The pane a phone shows: the step's fields or the kiosk preview, one at a time. */
export type KfPhoneTab = 'edit' | 'preview';

/** The tab once the open step is `now` (it was `was`): a new step always opens on its fields. */
export function phoneTabOnStep(tab: KfPhoneTab, was: string | null, now: string): KfPhoneTab {
  return was !== null && was !== now ? 'edit' : tab;
}
