import { Provider } from '@angular/core';
import { DesignStore } from './store';
import { ServerDesignStore } from './server-store';

/**
 * Who keeps the designs: the designer's server. The demo build replaces this
 * file with store.provider.demo.ts (angular.json, "demo" configuration), so the
 * choice is made when building, and each build carries only its own store.
 */
export function provideDesignStore(): Provider[] {
  return [{ provide: DesignStore, useExisting: ServerDesignStore }];
}
