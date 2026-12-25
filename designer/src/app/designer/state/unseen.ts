import { Injectable, computed, signal } from '@angular/core';

/** The changes the preview has not shown yet: for each, the kiosk screens it shows on. The preview's dot reads it. */
@Injectable()
export class KfUnseen {
  private readonly changes = signal<readonly (readonly string[])[]>([]);
  readonly any = computed(() => this.changes().length > 0);

  /** A change that shows on these screens (none: nothing to see). */
  add(screens: readonly string[]) {
    const key = screens.join();
    if (key) this.changes.update((list) => [...list.filter((x) => x.join() !== key), screens]);
  }
  /** The whole preview was opened. */
  clear() {
    if (this.any()) this.changes.set([]);
  }
}
