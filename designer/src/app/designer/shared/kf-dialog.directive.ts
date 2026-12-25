import { AfterViewInit, Directive, ElementRef, OnDestroy, inject } from '@angular/core';
import { FOCUSABLE, wrapFocus } from './kf-sheet.component';

/**
 * A window over the page, for screen readers and the keyboard: a dialog that starts on its first
 * field, keeps Tab inside, and gives the focus back to the button that opened it.
 */
@Directive({ selector: '[kfDialog]', host: { role: 'dialog', 'aria-modal': 'true', '(keydown)': 'tab($event)' } })
export class KfDialogDirective implements AfterViewInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly opener = document.activeElement as HTMLElement | null;

  ngAfterViewInit() {
    this.el.querySelector<HTMLElement>('input, textarea')?.focus();
  }

  ngOnDestroy() {
    if (this.opener?.isConnected) this.opener.focus();
  }

  tab(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const items = [...this.el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.getClientRects().length > 0);
    const next = wrapFocus(items.length, items.indexOf(document.activeElement as HTMLElement), e.shiftKey);
    if (next === null) return;
    e.preventDefault();
    if (next >= 0) items[next].focus();
  }
}
