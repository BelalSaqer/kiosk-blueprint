import { InjectionToken } from '@angular/core';
import { KfDemoLimitsMb } from '../core/media';

/** What the demo build offers beyond the store: only there, so the normal build carries none of it. */
export interface KfDemoControls {
  /** Whether designs outlive a reload (false when the browser refuses localStorage and they are kept in memory). */
  readonly persistent: boolean;
  /** The demo's upload limits, for the hints and checks of the upload boxes. */
  readonly mediaLimitsMb: KfDemoLimitsMb;
  /**
   * Deletes every design and file the demo kept. "blocked": another tab still holds the
   * files (they go once it closes); "failed": the browser has no IndexedDB to clear.
   */
  reset(): Promise<'deleted' | 'blocked' | 'failed'>;
}

/** The demo's controls, or null in the normal build (the default). */
export const KF_DEMO = new InjectionToken<KfDemoControls | null>('KF_DEMO', { providedIn: 'root', factory: () => null });
