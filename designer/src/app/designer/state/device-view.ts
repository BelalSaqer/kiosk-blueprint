import { Injectable, signal } from '@angular/core';
import { KfDevicePartId, KfLedPreview } from '../core/device';

/** What the «جهاز الكشك» step shares between its drawing and its parts list: the part chosen, and the light state previewed. */
@Injectable()
export class KfDeviceView {
  readonly selected = signal<KfDevicePartId | null>(null);
  readonly led = signal<KfLedPreview>('ready');
}
