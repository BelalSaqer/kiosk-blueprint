import { Component, ElementRef, HostListener, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Lang } from '../state/lang';
import {
  SECTION_LABEL, SECTION_SCREEN, TEXTS_TAB, fmtDate, getPath, groupLabel, groupsOf, isScreenText, isVisible, issueOwner, propertyOf, sectionsOf,
  setPath, textGroupsOf,
} from '../core/catalog';
import { KfDesign, KfIssue, KfProperty, KfSection } from '../core/models';
import { KfEditorSession } from '../state/session';
import { isHiddenSetting, stepOfPath } from '../core/steps';
import { KfPreviewLink, flashField } from '../fields/field-dom';
import { KfFieldComponent } from '../fields/kf-field.component';
import { KfIconComponent } from '../shared/kf-icon.component';
import { KfSimulatorComponent } from '../simulator/kf-simulator.component';

/**
 * A design's editor: one tab per catalog section, one card per group, one
 * field per setting — all drawn from the catalog, so a new setting there
 * shows here by itself. Beside it the live simulator; the two point at each
 * other through the setting's path (data-k). Saving keeps the design on the
 * designer server; downloading gives it as one file.
 */
@Component({
  selector: 'kf-editor',
  imports: [FormsModule, RouterLink, KfFieldComponent, KfIconComponent, KfSimulatorComponent],
  providers: [KfEditorSession],
  template: `
    @if (loadError()) {
      <div class="ui-alert ui-alert-error">{{ loadError() }}</div>
      <a class="ui-btn ui-btn-light" routerLink="/designs">{{ s.t('العودة للتصاميم', 'Back to the designs') }}</a>
    } @else if (design(); as p) {
      <header class="kf-ed-head">
        <div class="kf-ed-top">
          <a class="kf-btn-ic" routerLink="/designs" [attr.data-tip]="s.t('كل التصاميم', 'All designs')" [attr.aria-label]="s.t('كل التصاميم', 'All designs')">{{ s.arabic() ? '→' : '←' }}</a>
          <h1>{{ p.name }}</h1>
          <span class="kf-tip" tabindex="0" [attr.data-tip]="metaTip(p)">i</span>
          <span class="kf-grow"></span>
          <span class="kf-mode" role="group" [attr.aria-label]="s.t('طريقة التعديل', 'Editing mode')">
            <button type="button" (click)="goGuided()">{{ s.t('خطوة بخطوة', 'Step by step') }}</button>
            <button type="button" class="on" aria-pressed="true">{{ s.t('كل الإعدادات', 'All settings') }}</button>
          </span>
          @if (dirty()) {
            <button class="kf-btn-ic" type="button" (click)="discard()" [disabled]="busy()" [attr.data-tip]="s.t('تجاهل التعديلات', 'Discard changes')" [attr.aria-label]="s.t('تجاهل التعديلات', 'Discard changes')">↶</button>
          }
          <button class="ui-btn ui-btn-sm kf-save" type="button" [class.ui-btn-primary]="dirty()" [class.ui-btn-light]="!dirty()" (click)="save()" [disabled]="busy() || !dirty()">
            @if (dirty()) { <i class="kf-dot-live"></i> } {{ saving() ? s.t('جارٍ الحفظ…', 'Saving…') : dirty() ? s.t('حفظ', 'Save') : s.t('محفوظ', 'Saved') }}</button>
          <button class="ui-btn ui-btn-light ui-btn-sm" type="button" (click)="validate()" [disabled]="busy()">✓ {{ validating() ? s.t('جارٍ الفحص…', 'Checking…') : s.t('فحص', 'Check') }}</button>
          <button class="kf-btn-ic kf-tip-end" type="button" (click)="download()" [disabled]="busy()" [attr.data-tip]="s.t('تنزيل التصميم كملف', 'Download the design as a file')"
            [attr.aria-label]="s.t('تنزيل التصميم كملف', 'Download the design as a file')">⤓</button>
        </div>
        <nav class="kf-ed-tabs">
          @for (sec of sections(); track sec) {
            <button type="button" [class.on]="tab() === sec" (click)="goTab(sec)" [attr.data-tip]="s.t(sectionLabel(sec).helpAr, sectionLabel(sec).helpEn) || null">
              <kf-ic [name]="sec" /> {{ s.t(sectionLabel(sec).ar, sectionLabel(sec).en) }}
              @if (errorsIn(sec); as n) { <span class="kf-count-badge">{{ n }}</span> }</button>
          }
        </nav>
      </header>

      @if (error()) { <div class="ui-alert ui-alert-error">{{ error() }}</div> }
      @if (info()) { <div class="kf-toast" role="status">✓ <span>{{ info() }}</span><button type="button" (click)="info.set('')" [attr.aria-label]="s.t('إغلاق', 'Close')">✕</button></div> }

      <div class="kf-split">
        <div class="kf-form" (focusin)="link.onField($event)" (click)="link.onField($event)" (mouseover)="link.onHover($event)" (mouseleave)="hover.set(null)">
          @if (issues(); as list) {
            <section class="ui-card kf-issues">
              <div class="kf-issues-head">
                <h2>{{ s.t('نتيجة الفحص', 'Validation') }}</h2>
                <span class="ui-badge" [class.ui-badge-ok]="!errorCount()" [class.ui-badge-red]="errorCount()">{{ errorCount() }} {{ s.t('خطأ', 'error(s)') }}</span>
                <span class="ui-badge ui-badge-warn">{{ warningCount() }} {{ s.t('تنبيه', 'warning(s)') }}</span>
                @if (issuesStale()) { <span class="ui-help">{{ s.t('قبل آخر تعديلاتك: افحص مرة أخرى.', 'Before your latest changes: validate again.') }}</span> }
                <button type="button" class="kf-mini" (click)="issues.set(null)">✕</button>
              </div>
              @if (!list.length) { <p class="ui-help">✓ {{ s.t('لا توجد مشاكل.', 'No problems found.') }}</p> }
              @for (g of issueGroups(); track g.section) {
                <h3 class="kf-issues-sec">{{ g.label }}</h3>
                <ul class="kf-issue-list">
                  @for (i of g.items; track $index) {
                    <li><a [class.kf-issue-warn]="i.issue.severity !== 'error'" (click)="gotoIssue(i.issue)">
                      {{ i.issue.severity === 'error' ? '⛔' : '⚠' }} @if (i.label) {<b>{{ i.label }}:</b>} {{ s.t(i.issue.ar, i.issue.en) }}</a></li>
                  }
                </ul>
              }
            </section>
          }

          <div class="kf-body">
            <!-- The tab's pages, one above the other; a device's switch on its own line. -->
            <nav class="kf-rail" [attr.aria-label]="s.t(sectionLabel(tab()).ar, sectionLabel(tab()).en)">
              @for (g of pages(); track g.id) {
                <div class="kf-rail-item" [class.on]="page()?.id === g.id" [class.kf-rail-off]="isDevice(g.id) && !hwOn(g.id)"
                  [attr.data-k]="isDevice(g.id) ? 'hardware.' + g.id + '.enabled' : null">
                  <button type="button" (click)="openPage(g.id)">
                    <kf-ic [name]="g.id" /><span [attr.title]="s.t(gl(g.id).ar, gl(g.id).en)">{{ railLabel(g.id) }}</span>
                    @if (groupErrors(g.id); as n) { <em class="kf-count-badge">{{ n }}</em> }
                  </button>
                  @if (isDevice(g.id)) {
                    <label class="kf-toggle kf-toggle-sm" [attr.aria-label]="hwLabel(g.id)">
                      <input type="checkbox" [checked]="hwOn(g.id)" (change)="hwToggle(g.id, $any($event.target).checked)" /><i></i></label>
                  }
                </div>
              }
            </nav>

            @if (page(); as g) {
              <section class="kf-page">
                <div class="kf-page-head">
                  <h2>{{ s.t(gl(g.id).ar, gl(g.id).en) }}</h2>
                  @if (gl(g.id).hintAr) { <span class="kf-tip" tabindex="0" [attr.data-tip]="s.t(gl(g.id).hintAr!, gl(g.id).hintEn!)">i</span> }
                  @if (isDevice(g.id) && hwOn(g.id) && hwAdapter(g.id)) { <span class="kf-chip kf-chip-ghost">{{ hwAdapter(g.id) }}</span> }
                  @if (hasTexts()) {
                    <span class="kf-langpick" role="group" [attr.aria-label]="s.t('لغة النصوص', 'Language of the texts')">
                      <button type="button" [class.on]="editLang() === 'ar'" (click)="setLang('ar')">ع</button>
                      <button type="button" [class.on]="editLang() === 'en'" (click)="setLang('en')">EN</button>
                    </span>
                  }
                </div>
                @if (isDevice(g.id) && !hwOn(g.id)) {
                  <div class="kf-page-off">
                    <kf-ic [name]="g.id" /><b>{{ s.t('مطفأ', 'Off') }}</b>
                    <button type="button" class="ui-btn ui-btn-light ui-btn-sm" (click)="hwToggle(g.id, true)">{{ s.t('تشغيل', 'Turn on') }}</button>
                  </div>
                } @else {
                <div class="kf-fields" [class.kf-fields-colors]="g.id === 'colors'" [class.kf-fields-led]="g.id === 'led'">
                  @for (pr of mainProps(g.props); track pr.path) {
                    @if (visible(pr) && !isSwitchOf(g.id, pr)) {
                      <kf-field [prop]="pr" [model]="draft" [catalog]="catalog()" [media]="media" [issues]="issuesFor(pr.path)" [lang]="editLang()" (changed)="onChanged()" />
                    }
                  }
                </div>
                @if (moreOf(g.id); as more) {
                  <details class="kf-page-more" [open]="moreOpen()" (toggle)="moreOpen.set($any($event.target).open)">
                    <summary><b>＋</b> {{ g.id === 'colors' ? s.t('درجات إضافية', 'More shades') : s.t('ترتيب الأولوية', 'Which state wins') }}
                      <small>{{ g.id === 'colors' ? s.t('تُحسب تلقائياً', 'worked out by themselves') : s.t('إذا اجتمعت حالتان', 'when two happen at once') }}</small></summary>
                    <div class="kf-fields" [class.kf-fields-colors]="g.id === 'colors'">
                      @for (pr of more; track pr.path) {
                        <kf-field [prop]="pr" [model]="draft" [catalog]="catalog()" [media]="media" [issues]="issuesFor(pr.path)" (changed)="onChanged()" />
                      }
                    </div>
                  </details>
                }
                }
              </section>
            }
          </div>

        </div>

        <aside class="kf-aside">
          <div class="ui-card kf-sim-card">
            <kf-simulator [catalog]="catalog()" [draft]="draft" [media]="media" [focus]="hover() ?? focus()" [en]="hover() ? hoverEn() : en()"
              [screen]="screen()" (pick)="pickPart($event)" (screenChange)="screen.set($event)" (enChange)="en.set($event)" />
          </div>
        </aside>
      </div>

    } @else {
      <div class="ui-empty">{{ s.t('جارٍ التحميل…', 'Loading…') }}</div>
    }
  `,
})
export class KfEditorPage {
  /** The open design. First, because the names below read from it. */
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  /** Route parameters. */
  readonly id = input<string>();
  readonly section = input<string>();
  /** A setting to open once the design is in (?field=): the guided Review sends staff settings here. */
  readonly field = input<string>();
  private shownField: string | undefined;

  readonly catalog = this.session.catalog;
  readonly design = this.session.design;
  get draft() { return this.session.draft; }
  get media() { return this.session.media; }
  readonly dirty = this.session.dirty;

  readonly loadError = this.session.loadError;
  readonly error = this.session.error;
  readonly info = this.session.info;
  readonly saving = this.session.saving;
  readonly validating = this.session.validating;
  readonly busy = this.session.busy;

  // Validation
  readonly issues = this.session.issues;
  readonly issuesStale = this.session.issuesStale;

  // The simulator and the two-way key
  readonly en = this.session.en;
  readonly screen = signal('welcome');
  readonly link = new KfPreviewLink({ prop: (k) => this.prop(k), en: this.en, screen: this.screen });
  readonly focus = this.link.focus;
  readonly hover = this.link.hover;
  readonly hoverEn = this.link.hoverEn;
  private keepScreenOnce = false;
  /** The one group open on the tab (the first, until another is chosen). */
  readonly openGroup = signal<string | null>(null);
  /** The tab's pages (the advanced shades sit inside the colours page) and the one shown. */
  readonly pages = computed(() => this.groups().filter((g) => g.id !== 'advancedColors' && g.props.length));
  readonly page = computed<{ id: string; props: KfProperty[] } | null>(() => {
    const all = this.pages();
    return all.find((g) => g.id === this.openGroup()) ?? (all.length ? all[0] : null);
  });
  readonly moreShades = computed(() => this.groups().find((g) => g.id === 'advancedColors')?.props ?? []);
  /** What a page keeps behind its "＋": the colours' extra shades, the light's priority order. */
  moreOf(g: string): KfProperty[] | null {
    const list = g === 'colors' ? this.moreShades() : g === 'led' ? (this.page()?.props ?? []).filter((p) => p.type === 'ledPriority') : [];
    return list.length ? list : null;
  }
  mainProps(props: KfProperty[]) { return props.filter((p) => p.type !== 'ledPriority'); }
  readonly moreOpen = signal(false);
  /** Texts are edited in one language at a time; the simulator shows that language. */
  readonly editLang = signal<'ar' | 'en'>('ar');
  readonly hasTexts = computed(() => (this.page()?.props ?? []).some((p) => p.type === 'i18n'));

  readonly sections = computed<KfSection[]>(() => {
    const c = this.catalog();
    if (!c) return [];
    const all = sectionsOf(c);
    return [...all.slice(0, 1), TEXTS_TAB as KfSection, ...all.slice(1)];
  });
  readonly tab = computed<KfSection>(() => {
    const s = this.section() as KfSection | undefined;
    const all = this.sections();
    return s && (all.includes(s) || !all.length) ? s : all[0] ?? 'userScreens';
  });
  readonly groups = computed(() => {
    const c = this.catalog();
    if (!c) return [];
    const all = this.tab() === TEXTS_TAB ? textGroupsOf(c) : groupsOf(c, this.tab());
    // Settings BC no longer shows (the fonts); a group left empty drops out of the pages.
    return all.map((g) => ({ ...g, props: g.props.filter((p) => !isHiddenSetting(p)) }));
  });
  readonly errorCount = this.session.errorCount;
  readonly warningCount = this.session.warningCount;
  readonly issueGroups = computed(() => {
    const c = this.catalog();
    const list = this.issues() ?? [];
    const out: { section: string; label: string; items: { issue: KfIssue; label: string }[] }[] = [];
    for (const i of [...list].sort((a, b) => (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1))) {
      const owner = c ? issueOwner(c, i) : undefined;
      const sec = owner?.section ?? 'other';
      let g = out.find((x) => x.section === sec);
      if (!g) {
        const l = SECTION_LABEL[sec as KfSection];
        out.push((g = { section: sec, label: l ? this.s.t(l.ar, l.en) : this.s.t('أخرى', 'Other'), items: [] }));
      }
      g.items.push({ issue: i, label: owner ? this.s.t(owner.label.ar, owner.label.en) : '' });
    }
    return out;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) untracked(() => this.session.load(id));
    });
    effect(() => {
      const f = this.field();
      if (!f || !this.design()) return;
      untracked(() => {
        if (f === this.shownField) return;
        this.shownField = f;
        this.pickPart(f);
      });
    });
    effect(() => {
      const t = this.tab();
      const first = this.groups()[0]?.id ?? null;
      untracked(() => {
        // A part picked on the simulator chose its own group and screen.
        if (this.keepScreenOnce) { this.keepScreenOnce = false; return; }
        this.openGroup.set(first);
        this.screen.set(SECTION_SCREEN[t] ?? 'welcome');
        this.focus.set(null);
      });
    });
  }

  // ── The session ──

  discard() { this.session.discard(); }
  onChanged() { this.session.changed(); }
  save() { return this.session.save(); }
  validate() { return this.session.validate(); }
  download() { return this.session.download(); }
  issuesFor(path: string): KfIssue[] { return this.session.issuesFor(path); }
  errorsIn(section: string): number {
    if (this.issuesStale()) return 0;
    const c = this.catalog();
    return (this.issues() ?? []).filter((i) => i.severity === 'error' && c && issueOwner(c, i)?.section === section).length;
  }
  groupErrors(group: string): number {
    if (this.issuesStale()) return 0;
    const c = this.catalog();
    return (this.issues() ?? []).filter((i) => {
      const o = c ? issueOwner(c, i) : undefined;
      return i.severity === 'error' && o?.section === this.tab() && o.group === group;
    }).length;
  }

  gotoIssue(i: KfIssue) {
    const c = this.catalog();
    const owner = c ? issueOwner(c, i) : undefined;
    if (owner) this.pickPart(owner.path);
  }

  // ── Fields ──

  visible(p: KfProperty) { return isVisible(this.draft, p); }
  sectionLabel(s: string) {
    if (s === TEXTS_TAB) return { ar: 'النصوص', en: 'Texts', helpAr: 'كل الكلام الذي يظهر على شاشات الكشك، في مكان واحد.', helpEn: 'Every text the kiosk shows, in one place.' };
    return SECTION_LABEL[s as KfSection] ?? { ar: s, en: s, helpAr: '', helpEn: '' };
  }
  gl(g: string) {
    if (this.tab() === TEXTS_TAB) {
      const [sec, grp] = g.split(':');
      const l = groupLabel(sec, grp);
      const where = SECTION_LABEL[sec as KfSection];
      return sec === 'userScreens' || !where ? { ar: l.ar, en: l.en } : { ar: `${l.ar} · ${where.ar}`, en: `${l.en} · ${where.en}` };
    }
    return groupLabel(this.tab(), g);
  }

  // ── The hardware switches ──
  readonly hwDevices = [
    { id: 'printer', icon: '🖨' }, { id: 'statusLed', icon: '💡' }, { id: 'presenceSensor', icon: '🚶' },
    { id: 'camera', icon: '📷' }, { id: 'scanner', icon: '🔎' },
  ];
  hwOn(id: string) { this.session.tick(); return getPath(this.draft, `hardware.${id}.enabled`) === true; }
  hwAdapter(id: string) {
    this.session.tick();
    const v = getPath(this.draft, `hardware.${id}.adapter`);
    const c = this.catalog();
    const a = c?.adapters?.find((x) => x.id === v);
    return a ? this.s.t(a.label.ar, a.label.en) : typeof v === 'string' ? v : '';
  }
  hwLabel(id: string) { const l = groupLabel('hardware', id); return this.s.t(l.ar, l.en); }
  hwToggle(id: string, on: boolean) {
    setPath(this.draft, `hardware.${id}.enabled`, on);
    this.onChanged();
    this.focus.set(`hardware.${id}.enabled`);
  }
  /** A device page: its switch sits in the list of pages, not among its fields. */
  /** A page's name in the list: without what is in brackets or after "·". */
  railLabel(g: string) {
    const l = this.gl(g);
    return this.s.t(l.ar, l.en).split(' · ')[0].replace(/[«»"“”]/g, '').replace(/\s*[(（][^)）]*[)）]?\s*$/, '').trim();
  }
  isDevice(g: string) { return this.tab() === 'hardware' && this.hwDevices.some((d) => d.id === g); }
  isSwitchOf(g: string, p: KfProperty) { return this.isDevice(g) && p.path === `hardware.${g}.enabled`; }
  /** Shows a page, and its screen on the simulator. */
  openPage(id: string) {
    this.openGroup.set(id);
    const sc = this.pages().find((g) => g.id === id)?.props.find((p) => p.screens?.length)?.screens;
    if (sc?.length && !sc.includes(this.screen())) this.screen.set(sc[0]);
  }
  setLang(l: 'ar' | 'en') { this.editLang.set(l); this.en.set(l === 'en'); }
  metaTip(p: KfDesign) {
    return [
      ...(p.description ? [p.description] : []),
      `${this.s.t('آخر حفظ', 'Last saved')}: ${this.date(p.updatedAtUtc)}`,
      p.basePreset === 'demo' ? this.s.t('بدأ كمطعم', 'Started as Restaurant')
        : p.basePreset === 'cafe' ? this.s.t('بدأ ككافيه', 'Started as Café')
        : this.s.t('بدأ أبيض وأسود', 'Started black & white'),
    ].join('\n');
  }
  goTab(s: string) {
    const id = this.id();
    if (id && s !== this.tab()) this.router.navigate(['/designs', id, s]);
  }

  // ── The two-way key (data-k) ──

  private prop(key: string) { const c = this.catalog(); return c ? propertyOf(c, key) : undefined; }

  /** A part of the simulator was clicked: open its tab and card, show the field, flash it and put the cursor in it. */
  pickPart(key: string) {
    const p = this.prop(key);
    if (!p) return;
    this.hover.set(null);
    this.focus.set(p.path);
    // Words live in the Texts tab; the advanced shades inside the colours page.
    const toTexts = isScreenText(p);
    const target = toTexts ? TEXTS_TAB : p.section;
    if (target !== this.tab()) {
      this.keepScreenOnce = true;
      this.goTab(target);
    }
    this.openGroup.set(toTexts ? `${p.section}:${p.group}` : p.group === 'advancedColors' ? 'colors' : p.group);
    if (p.group === 'advancedColors') this.moreOpen.set(true);
    if (p.type === 'i18n') this.editLang.set(this.en() ? 'en' : 'ar');
    if (!isVisible(this.draft, p))
      this.info.set(this.s.t(`«${p.label.ar}» يظهر فقط مع إعداد آخر (${p.visibleWhen}).`, `"${p.label.en}" shows only with another setting (${p.visibleWhen}).`));
    flashField(this.host.nativeElement as HTMLElement, '.kf-form', p.path, this.en());
  }

  /** To the guided editor, at the step of the open page. */
  async goGuided() {
    const id = this.id();
    const first = this.page()?.props[0];
    const place = first ? stepOfPath(this.catalog()!, first.path) : null;
    if (id && (await this.session.canSwitchMode())) this.router.navigate(['/designs', id, 'guided', place && place !== 'staff' ? place : 'brand']);
  }

  // ── Leaving with unsaved changes ──

  @HostListener('window:beforeunload', ['$event'])
  onUnload(e: BeforeUnloadEvent) { this.session.onUnload(e); }

  /** Moving between this design's tabs keeps the changes; leaving it, for the guided editor too, asks first. */
  canLeave(nextUrl: string): boolean {
    const here = `/designs/${this.id()}/`;
    return this.session.canLeave(nextUrl.startsWith(here) && !nextUrl.startsWith(`${here}guided/`));
  }

  date(v: string | null | undefined) { return fmtDate(this.s.arabic(), v); }
}
