import { Directive, ElementRef, HostListener, inject } from '@angular/core';

/**
 * A "more" menu built on <details>: it closes when a choice in it is made
 * or when anything outside it is clicked, and only one is open at a time.
 *
 *   <details class="kf-more" kfMenu><summary>⋯</summary><div class="kf-more-list">…</div></details>
 */
@Directive({ selector: 'details[kfMenu]' })
export class KfMenuDirective {
  private readonly el = inject(ElementRef<HTMLDetailsElement>);

  @HostListener('document:click', ['$event'])
  onDocument(e: MouseEvent) {
    const d = this.el.nativeElement as HTMLDetailsElement;
    if (!d.open) return;
    const t = e.target as Node | null;
    if (!t || !d.contains(t)) {
      d.open = false;
      return;
    }
    // A choice inside the list closes it; the summary toggles it itself.
    if ((t as HTMLElement).closest?.('.kf-more-list button, .kf-more-list a')) d.open = false;
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    (this.el.nativeElement as HTMLDetailsElement).open = false;
  }
}
