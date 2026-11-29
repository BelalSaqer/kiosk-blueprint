import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { provideDesignStore } from './designer/state/store.provider';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Hash addresses: the built app runs from any static folder or file server.
    provideRouter(routes, withComponentInputBinding(), withHashLocation()),
    // Who keeps the designs: the server, or this browser in the demo build.
    provideDesignStore(),
  ],
};
