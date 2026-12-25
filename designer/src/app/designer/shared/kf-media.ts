import { DestroyRef, Signal, inject, signal } from '@angular/core';

/** The phone breakpoint, as styles/designer/_breakpoints.scss has it. */
export const PHONE_QUERY = '(max-width: 599.98px)';
/** A phone on its side, as the same file has it. */
export const PHONE_LANDSCAPE_QUERY =
  '(orientation: landscape) and (min-width: 600px) and (max-width: 1023.98px) and (max-height: 499.98px)';

/** Whether a media query matches now, as a signal (call it in an injection context). */
export function mediaSignal(query: string): Signal<boolean> {
  const mq = typeof matchMedia === 'undefined' ? null : matchMedia(query);
  const on = signal(mq?.matches ?? false);
  if (mq) {
    const change = (e: MediaQueryListEvent) => on.set(e.matches);
    mq.addEventListener('change', change);
    inject(DestroyRef).onDestroy(() => mq.removeEventListener('change', change));
  }
  return on.asReadonly();
}
