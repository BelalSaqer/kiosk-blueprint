import { WritableSignal, signal } from '@angular/core';
import { KfProperty } from '../core/models';

/** The setting (and language) of the field an event happened in, by its data-k. */
export function fieldAt(ev: Event): { key: string; en: boolean } | null {
  const el = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-k]');
  return el ? { key: el.dataset['k']!, en: el.dataset['lang'] === 'en' } : null;
}

/** How many times, and how often (ms), to look again for a field that is still being drawn. */
const FLASH_TRIES = 20,
  FLASH_RETRY_MS = 60;

/** Scrolls to a setting's field inside `form`, flashes it and puts the cursor in it; waits for it while it is being drawn. */
export function flashField(root: HTMLElement, form: string, key: string, en: boolean, tries = 0): void {
  setTimeout(
    () => {
      const k = CSS.escape(key);
      const lang = en ? '[data-lang="en"]' : ':not([data-lang])';
      const box =
        root.querySelector<HTMLElement>(`${form} [data-k="${k}"]${lang}`) ?? root.querySelector<HTMLElement>(`${form} [data-k="${k}"]`);
      if (!box) {
        if (tries < FLASH_TRIES) flashField(root, form, key, en, tries + 1);
        return;
      }
      box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      box.classList.remove('ui-flash');
      void box.offsetWidth;
      box.classList.add('ui-flash');
      box.querySelector<HTMLElement>('input:not([type=file]), textarea, select')?.focus({ preventScroll: true });
    },
    tries ? FLASH_RETRY_MS : 0,
  );
}

/**
 * The two-way key between a form and the preview: the field focused (clicked or
 * typed in) and the one under the mouse, each in its language. A focused field
 * also opens a screen that shows it, unless `keepScreen` says the screen was chosen.
 */
export class KfPreviewLink {
  readonly focus = signal<string | null>(null);
  readonly hover = signal<string | null>(null);
  readonly hoverEn = signal(false);

  constructor(
    private readonly page: {
      prop: (key: string) => KfProperty | undefined;
      en: WritableSignal<boolean>;
      screen: WritableSignal<string>;
      keepScreen?: () => boolean;
    },
  ) {}

  /** A field was clicked or typed in: outline it on the screen that shows it, in its language. */
  onField(ev: Event) {
    const f = fieldAt(ev);
    if (!f) return;
    const p = this.page.prop(f.key);
    this.focus.set(f.key);
    if (p?.type === 'i18n') this.page.en.set(f.en);
    const sc = p?.screens;
    if (!this.page.keepScreen?.() && sc?.length && !sc.includes(this.page.screen())) this.page.screen.set(sc[0]);
  }

  onHover(ev: MouseEvent) {
    const f = fieldAt(ev);
    this.hover.set(f?.key ?? null);
    this.hoverEn.set(f && this.page.prop(f.key)?.type === 'i18n' ? f.en : this.page.en());
  }
}
