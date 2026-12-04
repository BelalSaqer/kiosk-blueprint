import { AfterViewInit, Component, ElementRef, HostListener, OnDestroy, inject, input, output, viewChild } from '@angular/core';

/**
 * A bottom sheet on a phone: a dimmed backdrop, the panel rising from the bottom
 * edge, focus on its first control, closed by Escape, the backdrop or ✕.
 * With `anchored`, from 600 px up it is a popover instead, placed under its
 * nearest positioned ancestor (the button's row), with no dimming.
 *
 *   @if (open()) { <kf-sheet [label]="…" [closeLabel]="…" (closed)="open.set(false)">…</kf-sheet> }
 */
@Component({
  selector: 'kf-sheet',
  host: { class: 'kf-sheet-host', '[class.kf-sheet-anchored]': 'anchored()' },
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
  /** A popover from 600 px up; a bottom sheet on a phone either way. */
  readonly anchored = input(false);
  readonly closed = output<void>();

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly host = inject(ElementRef<HTMLElement>);
  /** Where focus was: it goes back there when the sheet closes. */
  private readonly opener = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);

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

  @HostListener('document:keydown.escape', ['$event']) escape(e: Event) {
    e.stopPropagation();
    this.closed.emit();
  }

  /** A popover closes on a click anywhere outside it (a sheet has its backdrop for that). */
  @HostListener('document:click', ['$event']) outside(e: MouseEvent) {
    if (!this.anchored()) return;
    const t = e.target as Node | null;
    const host = this.host.nativeElement as HTMLElement;
    if (t && !host.contains(t) && !host.parentElement?.contains(t)) this.closed.emit();
  }
}
