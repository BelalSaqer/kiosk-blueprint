import { Routes, UrlMatchResult, UrlSegment } from '@angular/router';
import { KfDesignsPage } from './designer/pages/designs/kf-designs.page';
import { kfUnsavedGuard } from './designer/state/session';
import { DEFAULT_MODE } from './designer/core/steps';
import { KfEditorPage } from './designer/pages/kf-editor.page';
import { KfGuidedPage } from './designer/pages/guided/kf-guided.page';

/**
 * One page for both editing modes (designs/:id/guided/:step and designs/:id/all/:page):
 * moving between them keeps the open design, with its unsaved changes.
 */
export function designModes(segs: UrlSegment[]): UrlMatchResult | null {
  if (segs.length !== 4 || segs[0].path !== 'designs' || !['guided', 'all'].includes(segs[2].path)) return null;
  const [, id, mode, page] = segs;
  return { consumed: segs, posParams: mode.path === 'guided' ? { id, mode, step: page } : { id, mode, page } };
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'designs' },
  { path: 'designs', component: KfDesignsPage, title: 'Kiosk designer' },
  { path: 'designs/:id', pathMatch: 'full', redirectTo: DEFAULT_MODE === 'guided' ? 'designs/:id/guided/brand' : 'designs/:id/all/brand' },
  { matcher: designModes, component: KfGuidedPage, title: 'Kiosk designer', canDeactivate: [kfUnsavedGuard] },
  // The old editor, by its own URL only (until the old editor is removed).
  { path: 'designs/:id/:section', component: KfEditorPage, title: 'Kiosk designer', canDeactivate: [kfUnsavedGuard] },
  { path: '**', redirectTo: 'designs' },
];
