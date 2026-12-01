import { Injectable, signal } from '@angular/core';
import { KfWords } from '../core/models';

/** How long the kiosk-tap bar stays up (ms). */
const TAP_BAR_MS = 6000;

/** The bar a kiosk tap on a setting edited in All settings shows: which setting, for a few seconds. */
@Injectable()
export class KfTapBar {
  readonly bar = signal<{ path: string; label: KfWords } | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(path: string, label: KfWords) {
    this.bar.set({ path, label });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.bar.set(null), TAP_BAR_MS);
  }
  close() {
    clearTimeout(this.timer);
    this.bar.set(null);
  }
}
