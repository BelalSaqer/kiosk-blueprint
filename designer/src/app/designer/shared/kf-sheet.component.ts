import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  effect,
  inject,
  input,
  output,
  viewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { PHONE_LANDSCAPE_QUERY, PHONE_QUERY, mediaSignal } from './kf-media';

/**
 * A bottom sheet on a phone: a dimmed backdrop, the panel rising from the bottom
 * edge, focus on its first control and kept inside it (Tab wraps around), closed
 * by Escape, the backdrop or ✕. With `anchored`, away from a phone (upright or on
 * its side) it is a popover instead, placed under its nearest positioned ancestor
 * (the button's row), with no dimming. Without it, it belongs to a phone, and closes when the window stops being one.
 *
 *   @if (open()) { <kf-sheet [label]="…" [closeLabel]="…" (closed)="open.set(false)">…</kf-sheet> }
 */
@Component({
  selector: 'kf-sheet',
  host: { class: 'kf-sheet-host', '[class.kf-sheet-anchored]': 'anchored()' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="kf-sheet-backdrop" (click)="closed.emit()"></div>
    <div #panel class="kf-sheet" role="dialog" aria-modal="true" [attr.aria-label]="label()" tabindex="-1">
      <div class="kf-sheet-head">
        <b>{{ label() }}</b>
        <button type="button" class="kf-sheet-x" (click)="closed.emit()" [attr.aria-label]="closeLabel()">✕</button>
      </div>
      <div class="kf-sheet-body"><ng-content /></div>
    </div>
  `,
})
export class KfSheetComponent implements AfterViewInit, OnDestroy {
  /** The sheet's title, also its name for screen readers. */
  readonly label = input.required<string>();
  /** The ✕ button's name ("Close", in the page's language). */
  readonly closeLabel = input.required<string>();
  /** A popover away from a phone; a bottom sheet on a phone either way up. */
  readonly anchored = input(false);
  readonly closed = output<void>();

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly host = inject(ElementRef<HTMLElement>);
  /** Where focus was: it goes back there when the sheet closes. */
  private readonly opener = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);

  /** One query for a phone either way up, so turning it is no change. */
  private readonly onPhone = mediaSignal(`${PHONE_QUERY}, ${PHONE_LANDSCAPE_QUERY}`);

  constructor() {
    let before = false;
    effect(() => {
      const now = this.onPhone();
      if (before && !now && !this.anchored()) this.closed.emit();
      before = now;
    });
  }

  ngAfterViewInit() {
    const el = this.panel().nativeElement;
    const first =
      el.querySelector<HTMLElement>('.kf-sheet-body [aria-pressed="true"], .kf-sheet-body [aria-current]') ??
      el.querySelector<HTMLElement>('.kf-sheet-body button, .kf-sheet-body a[href]');
    (first ?? el).focus();
  }

  ngOnDestroy() {
    if (this.opener?.isConnected) this.opener.focus();
  }

  /** Escape inside the sheet closes it, and only it (the page's own Escape handlers on document don't see it). */
  @HostListener('keydown.escape', ['$event']) escape(e: Event) {
    e.stopPropagation();
    this.closed.emit();
  }

  /** Tab and Shift+Tab go round the sheet's own controls instead of into the page behind it. */
  @HostListener('keydown', ['$event']) tab(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const items = [...this.panel().nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
    const next = wrapFocus(items.length, items.indexOf(document.activeElement as HTMLElement), e.shiftKey);
    if (next === null) return;
    e.preventDefault();
    if (next >= 0) items[next].focus();
  }

  /** A popover closes on a click anywhere outside it (a sheet has its backdrop for that). */
  @HostListener('document:click', ['$event']) outside(e: MouseEvent) {
    if (!this.anchored()) return;
    const t = e.target as Node | null;
    const host = this.host.nativeElement as HTMLElement;
    if (t && !host.contains(t) && !host.parentElement?.contains(t)) this.closed.emit();
  }
}

/** What Tab stops at. */
export const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Where Tab goes in a sheet of `count` controls when the focus is on `at` (-1: none of them):
 * the index to focus when it must wrap or come back inside, -1 to keep the focus where it is
 * (no control at all), or null to let the browser move it (within the sheet).
 */
export function wrapFocus(count: number, at: number, back: boolean): number | null {
  if (count === 0) return -1;
  if (at < 0) return back ? count - 1 : 0;
  if (!back && at === count - 1) return 0;
  if (back && at === 0) return count - 1;
  return null;
}
