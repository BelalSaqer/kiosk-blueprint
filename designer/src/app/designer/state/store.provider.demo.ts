import { Provider } from '@angular/core';
import { DesignStore } from './store';
import { DemoDesignStore } from './demo-store';
import { KF_DEMO } from './demo';

/**
 * Who keeps the designs in the demo build: this browser. Replaces
 * store.provider.ts when building with `--configuration demo` (angular.json).
 */
export function provideDesignStore(): Provider[] {
  return [
    { provide: DesignStore, useExisting: DemoDesignStore },
    { provide: KF_DEMO, useExisting: DemoDesignStore },
  ];
}
