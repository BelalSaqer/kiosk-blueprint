import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { Lang, errorText } from './lang';
import { issueOwner } from '../core/catalog';
import { KfMediaBook } from '../core/media';
import { KfCatalog, KfDesign, KfIssue, KfMediaInfo, KfObject, KfWords } from '../core/models';
import { KfStepId, issuesByStep, parseVisited, stepStatuses } from '../core/steps';
import { KfHttpError, mediaIdsOf } from '../core/design';
import { DesignStore } from './store';
import { validateDesign } from '../core/validator';

const NO_ISSUES: KfIssue[] = [];
const VISITED_KEY = 'kiosk-designer.visited.';
/** The wait after an edit before the live check. */
const LIVE_CHECK_MS = 400;

/** The issues by the setting that shows them; an issue no setting owns is left out. */
export function issueIndex(catalog: KfCatalog | null, list: KfIssue[]): Map<string, KfIssue[]> {
  const map = new Map<string, KfIssue[]>();
  for (const i of list) {
    const owner = catalog ? issueOwner(catalog, i) : undefined;
    if (!owner) continue;
    map.set(owner.path, [...(map.get(owner.path) ?? []), i]);
  }
  return map;
}

/** Where a design's saving stands, as the header says it. */
export type KfSaveState = 'saved' | 'dirty' | 'saving' | 'failed';

/** A save in flight first, then a failed one (nothing changed since), then unsaved changes. */
export function saveState(dirty: boolean, saving: boolean, failed: boolean): KfSaveState {
  return saving ? 'saving' : failed ? 'failed' : dirty ? 'dirty' : 'saved';
}

export function saveStateText(state: KfSaveState): KfWords {
  return {
    saved: { ar: 'محفوظ', en: 'Saved' },
    dirty: { ar: 'غير محفوظ', en: 'Not saved' },
    saving: { ar: 'جارٍ الحفظ…', en: 'Saving…' },
    failed: { ar: 'تعذّر الحفظ', en: "Couldn't save" },
  }[state];
}

/**
 * A failed save, in words: the server's own words for a refusal it explained (4xx with a message);
 * otherwise (a server error, or no message) a friendly line in the editor's language.
 */
export function saveErrorText(status: number, serverMessage: string | null, arabic: boolean): string {
  if (status < 500 && serverMessage) return serverMessage;
  return arabic ? 'تعذّر الحفظ، أرجع الخادم خطأ. حاول مرة أخرى.' : "Couldn't save: the server returned an error. Please try again.";
}

/** Leaving asks first, unless nothing changed or the next page edits the same design (a step, or a page of All settings). */
export function needsLeaveDialog(dirty: boolean, nextUrl: string, designId: string): boolean {
  return dirty && !nextUrl.startsWith(`/designs/${designId}/guided/`) && !nextUrl.startsWith(`/designs/${designId}/all/`);
}

export type KfLeaveChoice = 'save' | 'discard' | 'stay';

/** Whether the page is left after a choice in the leave dialog: saving leaves only if the save worked. */
export function leavesAfter(choice: KfLeaveChoice, saved: boolean): boolean {
  return choice === 'discard' || (choice === 'save' && saved);
}

/** Whether a design opens in English. */
export function startsInEnglish(draft: KfObject): boolean {
  return draft['localization'] !== undefined && (draft['localization'] as KfObject)['defaultLanguage'] === 'en';
}

/**
 * One open design: its draft, whether it has unsaved changes, saving and
 * checking it. Provided by each editor page, which shows it in its own way.
 */
@Injectable()
export class KfEditorSession {
  private readonly s = inject(Lang);
  private readonly store = inject(DesignStore);
  private id: string | null = null;

  readonly catalog = signal<KfCatalog | null>(null);
  readonly design = signal<KfDesign | null>(null);
  /** The draft: one object, changed in place by the fields and read by the simulator. */
  draft: KfObject = {};
  media = new KfMediaBook();
  private readonly saved = signal('');
  /** Moves on each change of the draft, for whatever reads it in place. */
  readonly tick = signal(0);
  /** Moves whenever a media file's details come in (or fail), for what is worked out from them. */
  readonly mediaTick = signal(0);
  readonly dirty = computed(() => {
    this.tick();
    return !!this.design() && JSON.stringify(this.draft) !== this.saved();
  });
  /** The language the simulator shows. */
  readonly en = signal(false);

  readonly loadError = signal('');
  readonly error = signal('');
  /** The server's status code behind the error, shown small beside it. */
  readonly errorCode = signal<number | null>(null);
  readonly info = signal('');
  readonly saving = signal(false);
  readonly validating = signal(false);
  readonly busy = computed(() => this.saving() || this.validating());
  /** The draft as it was when a save last failed; cleared by a save that works. */
  private readonly failedDraft = signal<string | null>(null);
  /** The last save failed and nothing has changed since. */
  readonly failed = computed(() => {
    this.tick();
    return this.failedDraft() !== null && this.failedDraft() === JSON.stringify(this.draft);
  });
  readonly saveState = computed(() => saveState(this.dirty(), this.saving(), this.failed()));

  // Validation
  readonly issues = signal<KfIssue[] | null>(null);
  readonly issuesStale = signal(false);
  private issueMap = new Map<string, KfIssue[]>();
  readonly errorCount = computed(() => (this.issues() ?? []).filter((i) => i.severity === 'error').length);
  readonly warningCount = computed(() => (this.issues() ?? []).length - this.errorCount());

  // The live check (the guided editor turns it on)
  private live = false;
  private liveTimer: ReturnType<typeof setTimeout> | undefined;
  private liveRun = 0;
  private liveMedia: Map<string, KfMediaInfo> | null = null;
  private liveMediaIds = '';

  // The steps: which were opened on this device (view only: never part of the design).
  readonly visited = signal<ReadonlySet<KfStepId>>(new Set());
  readonly issuesByStep = computed(() => {
    const c = this.catalog();
    return c ? issuesByStep(c, this.issues() ?? []) : new Map<KfStepId | 'staff', KfIssue[]>();
  });
  readonly statuses = computed(() => {
    const c = this.catalog();
    return c ? stepStatuses(c, this.issues() ?? [], this.visited()) : null;
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.info()) return;
      const t = setTimeout(() => this.info.set(''), 5000);
      onCleanup(() => clearTimeout(t));
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.liveTimer));
  }

  // ── Loading and saving ──

  async load(id: string) {
    this.id = id;
    this.visited.set(new Set(this.readVisited(id)));
    this.loadError.set('');
    this.error.set('');
    this.info.set('');
    this.design.set(null);
    try {
      const [c, d] = await Promise.all([this.store.catalog(), this.store.design(id)]);
      this.catalog.set(c);
      await this.take(d);
      this.issues.set(null);
      if (this.live) await this.checkLive();
    } catch (e) {
      this.loadError.set(errorText(e, this.s.t('تعذّر تحميل التصميم.', 'The design could not be loaded.')));
    }
  }

  private async take(d: KfDesign) {
    this.draft = JSON.parse(JSON.stringify(d.draft ?? {})) as KfObject;
    this.saved.set(JSON.stringify(this.draft));
    const media = new KfMediaBook();
    media.onChange = () => this.mediaTick.update((n) => n + 1);
    this.media = media;
    media.setUrls(await this.store.mediaUrls(this.draft));
    // The saved files' details, without holding up the load; a failed request leaves each file known as failed.
    const ids = [...mediaIdsOf(this.draft)];
    this.store.mediaInfo(this.draft).then(
      (info) => media.setInfo(info, ids),
      () => media.setInfo(new Map(), ids),
    );
    this.design.set(d);
    this.en.set(startsInEnglish(this.draft));
    this.tick.update((n) => n + 1);
  }

  async reload() {
    const id = this.id;
    if (!id) return;
    try {
      await this.take(await this.store.design(id));
      if (this.live) await this.checkLive();
      this.info.set(this.s.t('أُعيد تحميل التصميم.', 'The design was reloaded.'));
    } catch (e) {
      this.error.set(errorText(e));
    }
  }

  discard() {
    if (this.dirty() && !confirm(this.s.t('تجاهل كل التعديلات غير المحفوظة؟', 'Throw away every unsaved change?'))) return;
    this.reload();
  }

  /** A field changed the draft. */
  changed() {
    this.tick.update((n) => n + 1);
    this.info.set('');
    if (this.live) this.scheduleLive();
    else if (this.issues()) this.issuesStale.set(true);
  }

  async save(): Promise<boolean> {
    const id = this.id;
    if (!id || !this.dirty()) return true;
    this.saving.set(true);
    this.error.set('');
    this.errorCode.set(null);
    this.info.set('');
    try {
      const snapshot = JSON.stringify(this.draft);
      await this.store.save(id, this.draft);
      this.saved.set(snapshot);
      this.failedDraft.set(null);
      this.design.update((d) => (d ? { ...d, updatedAtUtc: new Date().toISOString() } : d));
      if (this.issues() && !this.live) this.issuesStale.set(true);
      this.info.set(this.s.t('تم الحفظ.', 'Saved.'));
      return true;
    } catch (e) {
      if (e instanceof KfHttpError) {
        this.error.set(saveErrorText(e.status, e.serverMessage, this.s.arabic()));
        this.errorCode.set(e.status);
      } else this.error.set(errorText(e));
      this.failedDraft.set(JSON.stringify(this.draft));
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async validate(): Promise<void> {
    const c = this.catalog();
    if (!c) return;
    this.validating.set(true);
    this.error.set('');
    try {
      this.setIssues(validateDesign(c, this.draft, await this.store.mediaInfo(this.draft)));
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.validating.set(false);
    }
  }

  /** Saves, then downloads the design as one file. */
  async download() {
    const id = this.id;
    if (!id || !(await this.save())) return;
    try {
      await this.store.download(id);
    } catch (e) {
      this.error.set(errorText(e));
    }
  }

  // ── The live check ──

  /** Checks the design by itself after each edit, instead of on demand. */
  enableLive() {
    this.live = true;
  }

  private scheduleLive() {
    clearTimeout(this.liveTimer);
    this.liveTimer = setTimeout(() => this.checkLive(), LIVE_CHECK_MS);
  }

  /** Checks the draft, asking for the media again only when the design uses other files. */
  private async checkLive() {
    const c = this.catalog();
    if (!c) return;
    const run = ++this.liveRun;
    const ids = [...mediaIdsOf(this.draft)].sort().join();
    try {
      if (!this.liveMedia || ids !== this.liveMediaIds) {
        const media = await this.store.mediaInfo(this.draft);
        if (run !== this.liveRun) return;
        this.liveMedia = media;
        this.liveMediaIds = ids;
      }
      this.setIssues(validateDesign(c, this.draft, this.liveMedia));
    } catch (e) {
      this.error.set(errorText(e));
    }
  }

  private setIssues(list: KfIssue[]) {
    this.issueMap = issueIndex(this.catalog(), list);
    this.issues.set(list);
    this.issuesStale.set(false);
  }

  issuesFor(path: string): KfIssue[] {
    return this.issuesStale() ? NO_ISSUES : (this.issueMap.get(path) ?? NO_ISSUES);
  }

  // ── The steps opened ──

  private readVisited(id: string): KfStepId[] {
    try {
      return parseVisited(localStorage.getItem(VISITED_KEY + id));
    } catch {
      return [];
    }
  }

  markVisited(step: KfStepId) {
    if (this.visited().has(step)) return;
    const next = new Set(this.visited()).add(step);
    this.visited.set(next);
    try {
      localStorage.setItem(VISITED_KEY + this.id, JSON.stringify([...next]));
    } catch {
      /* private mode */
    }
  }

  // ── Leaving with unsaved changes ──

  onUnload(e: BeforeUnloadEvent) {
    if (this.dirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  }

  /** Leaving asks first, unless the next page keeps this session. */
  canLeave(keepsSession: boolean): boolean {
    if (!this.dirty() || keepsSession) return true;
    return confirm(this.s.t('في التصميم تعديلات غير محفوظة. المغادرة بدون حفظ؟', 'The design has unsaved changes. Leave without saving?'));
  }

  /** Before moving to the other editor, which opens its own session: unsaved changes are saved only if the user agrees. */
  async canSwitchMode(): Promise<boolean> {
    if (!this.dirty()) return true;
    if (!confirm(this.s.t('احفظ التعديلات وانتقل؟', 'Save your changes and switch?'))) return false;
    return this.save();
  }
}

/** Asks before a page with unsaved changes is left. */
export const kfUnsavedGuard: CanDeactivateFn<{ canLeave(nextUrl: string): boolean | Promise<boolean> }> = (c, _route, _state, next) =>
  c.canLeave(next.url);
