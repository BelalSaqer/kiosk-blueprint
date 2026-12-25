import { Directive, ElementRef, computed, inject, signal } from '@angular/core';
import { PHONE_LANDSCAPE_QUERY, mediaSignal } from './kf-media';

/** The room kept around the kiosk (its bezel and a margin): beside a form, in the small column, and large on a phone on its side. */
const ROOM = 48,
  ROOM_SMALL = 24,
  ROOM_LARGE = 28;

/**
 * A preview that can fill the window. On a phone on its side the column holds only the small live
 * kiosk, covered by the .kg-expand button that opens it large; .kg-back-edit goes back. The focus follows.
 */
@Directive({ selector: '[kfLarge]', host: { '[class.kg-preview-full]': 'full()' } })
export class KfLargeDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly sideways = mediaSignal(PHONE_LANDSCAPE_QUERY);
  readonly full = signal(false);
  /** Only a picture to tap: nothing inside it takes a tap or the focus. */
  readonly small = computed(() => this.sideways() && !this.full());
  readonly margin = computed(() => (!this.sideways() ? ROOM : this.full() ? ROOM_LARGE : ROOM_SMALL));

  open() {
    this.full.set(true);
    this.focusOn('.kg-back-edit');
  }
  close() {
    if (!this.full()) return;
    this.full.set(false);
    this.focusOn('.kg-expand');
  }
  /** After the drawing: the button shows only then. */
  private focusOn(button: string) {
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(button)?.focus());
  }
}
