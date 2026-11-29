import { InjectionToken } from '@angular/core';

/** What the demo build offers beyond the store: only there, so the normal build carries none of it. */
export interface KfDemoControls {
  /** Whether designs outlive a reload (false when the browser refuses localStorage and they are kept in memory). */
  readonly persistent: boolean;
}

/** The demo's controls, or null in the normal build (the default). */
export const KF_DEMO = new InjectionToken<KfDemoControls | null>('KF_DEMO', { providedIn: 'root', factory: () => null });
