import { Directive, ElementRef, HostListener, OnDestroy, inject } from '@angular/core';

/** Whether a focused element raises the on-screen keyboard (text, numbers, textareas; not switches, colours or files). */
export function isTextField(tag: string, type: string | null): boolean {
  const t = tag.toLowerCase();
  if (t === 'textarea') return true;
  if (t !== 'input') return false;
  return ['', 'text', 'search', 'number', 'tel', 'url', 'email', 'password'].includes((type ?? '').toLowerCase());
}

/** How long to wait for the keyboard before centring anyway, and how long to keep centring on resizes (ms). */
const KEYBOARD_SETTLE_MS = 300;
const KEYBOARD_WATCH_MS = 1000;

/**
 * Keeps a text field in sight above an Android on-screen keyboard: on focus it
 * waits for the viewport to settle (visualViewport resize, or 300ms), then
 * centres the field in its scrolling container. While a field has focus the
 * page (<html>, which Angular doesn't redraw) gets .kg-typing, which hides the step
 * footer in portrait (the keyboard leaves no room for it, and Previous / Next aren't used while typing).
 */
@Directive({ selector: '[kgKeyboardSafe]' })
export class KgKeyboardSafeDirective implements OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private stop: (() => void) | null = null;

  private typing(on: boolean) {
    document.documentElement.classList.toggle('kg-typing', on);
  }

  /** Leaving the page with a field focused doesn't leave the footer hidden. */
  ngOnDestroy() {
    this.stop?.();
    this.typing(false);
  }

  @HostListener('focusin', ['$event'])
  onFocus(e: FocusEvent) {
    const el = e.target as HTMLElement;
    if (!isTextField(el.tagName, el.getAttribute('type'))) return;
    this.typing(true);
    this.stop?.();
    const centre = () => {
      if (document.activeElement === el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    // The keyboard opens after the focus: centre once the viewport has settled, and again on each resize for a second.
    const vv = window.visualViewport;
    vv?.addEventListener('resize', centre);
    const fallback = setTimeout(centre, KEYBOARD_SETTLE_MS);
    const end = setTimeout(() => this.stop?.(), KEYBOARD_WATCH_MS);
    this.stop = () => {
      vv?.removeEventListener('resize', centre);
      clearTimeout(fallback);
      clearTimeout(end);
      this.stop = null;
    };
  }

  @HostListener('focusout', ['$event'])
  onBlur(e: FocusEvent) {
    const next = e.relatedTarget as HTMLElement | null;
    if (next && isTextField(next.tagName, next.getAttribute('type')) && (this.host.nativeElement as HTMLElement).contains(next)) return;
    this.stop?.();
    this.typing(false);
  }
}
