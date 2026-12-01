import { Injectable, signal } from '@angular/core';
import { initialTips } from '../core/tips';

/** The tips choice: localStorage under one key; if storage fails, the choice made in this page load. */
const TIPS_KEY = 'kiosk-designer.tips';
let tipsMemory: boolean | null = null;
function readTipsChoice(): string | null | undefined {
  try {
    return localStorage.getItem(TIPS_KEY);
  } catch {
    return undefined;
  }
}

/** Whether the 💡 tips show. Provided by the guided page, so each opening reads the stored choice again. */
@Injectable()
export class KfTipsChoice {
  readonly on = signal(initialTips(readTipsChoice(), tipsMemory));

  toggle() {
    const on = !this.on();
    this.on.set(on);
    tipsMemory = on;
    try {
      localStorage.setItem(TIPS_KEY, on ? 'on' : 'off');
    } catch {
      /* storage off: kept for this page load */
    }
  }
}
