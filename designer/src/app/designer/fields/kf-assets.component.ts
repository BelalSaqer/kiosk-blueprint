import { Component, DestroyRef, EventEmitter, Input, Output, inject, ChangeDetectionStrategy } from '@angular/core';
import { Lang, errorText } from '../state/lang';
import { getPath, setPath } from '../core/catalog';
import { KfMediaBook, VIDEO_ACCEPT, checkUpload, mediaIdOf, recommendedLine, uniqueWords, uploadLimits } from '../core/media';
import { KfJson, KfObject, KfProperty } from '../core/models';
import { localDigits, localNumber } from '../core/numbers';
import { DesignStore } from '../state/store';
import { KfEditorSession } from '../state/session';
import { KF_DEMO } from '../state/demo';
import { KfAssetsHandle } from './field-handle';
import { KgLogoCardComponent } from './guided/kg-logo-card.component';
import { KgUploadBoxComponent } from './guided/kg-upload-box.component';

/**
 * A picture or video setting (asset), or an ordered list of them
 * (assetList): the file goes to the designer server, the design holds
 * { "mediaId": "…" } and the preview shows the server's copy. The guided
 * looks (guided/) draw it; the value, the upload and its errors stay here.
 */
@Component({
  selector: 'kf-assets',
  imports: [KgLogoCardComponent, KgUploadBoxComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (look === 'logo') {
    <div class="kg-logo-card" kgLogoCard [assets]="this"></div>
    } @else {
    <div class="kg-upbox" kgUploadBox [assets]="this"></div>
    }
    @if (errors.length) {
      <!-- Every refusal of the last batch, each once and on its own line; read out as it appears. -->
      <div class="ui-error-text" role="alert">@for (m of errors; track $index) { <p>{{ m }}</p> }</div>
    }
  `,
})
export class KfAssetsComponent implements KfAssetsHandle {
  readonly s = inject(Lang);
  private readonly store = inject(DesignStore);
  /** The demo's smaller upload limits; null in the normal build, where the catalog's apply. */
  private readonly demoLimits = inject(KF_DEMO)?.mediaLimitsMb ?? null;
  /**
   * The open design's session (none outside the editor). An upload can end after its step was left:
   * nobody hears `changed` then, so the field tells the session itself, or the design would still
   * say "Saved" and a save would skip the file.
   */
  private readonly session = inject(KfEditorSession, { optional: true });
  private gone = false;
  constructor() {
    inject(DestroyRef).onDestroy(() => (this.gone = true));
  }
  @Input({ required: true }) prop!: KfProperty;
  @Input({ required: true }) model!: KfObject;
  @Input({ required: true }) media!: KfMediaBook;
  @Input() disabled = false;
  /** How it is drawn: the guided upload box, or the guided logo card. */
  @Input() look: 'box' | 'logo' = 'box';
  @Input() title = '';
  /** The box shows (and takes) one kind only; the list itself keeps every item. */
  @Input() only: 'image' | 'video' | null = null;
  @Output() changed = new EventEmitter<string>();
  busy = false;
  /** What the last batch could not take, and why (empty when it took everything). */
  errors: string[] = [];

  get list() {
    return this.prop.type === 'assetList';
  }

  ids(): string[] {
    const v = getPath(this.model, this.prop.path);
    if (this.list) return Array.isArray(v) ? v.map((x) => mediaIdOf(x)).filter((x): x is string => !!x) : [];
    const id = mediaIdOf(v);
    return id ? [id] : [];
  }

  /** The items this box shows. */
  shown(): string[] {
    return this.only ? this.ids().filter((id) => this.media.kind(id) === this.only) : this.ids();
  }

  removeId(id: string) {
    const i = this.ids().indexOf(id);
    if (i >= 0) this.remove(i);
  }

  canAdd() {
    if (!this.list) return true;
    return this.ids().length < (this.prop.asset?.maxItems ?? 8);
  }

  accept() {
    if (this.only === 'image') return 'image/png,image/jpeg,image/webp';
    if (this.only === 'video') return VIDEO_ACCEPT;
    switch (this.prop.asset?.kind) {
      case 'video':
        return VIDEO_ACCEPT;
      case 'media':
        return 'image/png,image/jpeg,image/webp,' + VIDEO_ACCEPT;
      default:
        return 'image/png,image/jpeg,image/webp';
    }
  }

  addText() {
    const k = this.prop.asset?.kind;
    if (!this.list && this.ids().length) return this.s.t('استبدال الملف', 'Replace file');
    if (this.only === 'image') return this.s.t('إضافة صور', 'Add pictures');
    if (this.only === 'video') return this.s.t('إضافة فيديو', 'Add a video');
    return k === 'video'
      ? this.s.t('رفع فيديو MP4', 'Upload an MP4 video')
      : k === 'media'
        ? this.s.t('رفع صور أو فيديوهات', 'Upload pictures or videos')
        : this.s.t('رفع صورة', 'Upload a picture');
  }

  rule() {
    const a = this.prop.asset;
    if (!a) return '';
    // The guided box: the suggested size from the media guide, when the setting has one.
    const line = recommendedLine(a, this.only, this.s.arabic());
    if (line) return line;
    // Numbers as the UI writes them (Arabic-Indic in Arabic); a size has no thousands mark (٢٠٤٨×٢٠٤٨).
    const n = (x: number) => localNumber(x, this.s.arabic());
    const size = (w: number, h: number) => `${localDigits(w, this.s.arabic())}×${localDigits(h, this.s.arabic())}`;
    const parts: string[] = [];
    for (const { kind, mb } of uploadLimits(a, this.only, this.demoLimits)) {
      parts.push(
        kind === 'image'
          ? this.s.t(`صور حتى ${n(mb)} ميجا`, `pictures up to ${mb} MB`)
          : kind === 'video'
            ? this.s.t(`فيديو حتى ${n(mb)} ميجا`, `videos up to ${mb} MB`)
            : this.s.t(`حتى ${n(mb)} ميجا`, `up to ${mb} MB`),
      );
    }
    if (a.minWidth && a.minHeight)
      parts.push(this.s.t(`على الأقل ${size(a.minWidth, a.minHeight)}`, `at least ${a.minWidth}×${a.minHeight}`));
    if (a.maxWidth && a.maxHeight) parts.push(this.s.t(`حتى ${size(a.maxWidth, a.maxHeight)}`, `up to ${a.maxWidth}×${a.maxHeight}`));
    if (this.list && a.maxItems) parts.push(this.s.t(`${n(a.maxItems)} ملفات كحد أقصى`, `at most ${a.maxItems} files`));
    if (a.kind !== 'image' && this.only !== 'image') parts.push('H.264 (avc1)');
    return parts.join(' · ');
  }

  onImage(id: string, ev: Event) {
    const img = ev.target as HTMLImageElement;
    this.media.loaded(id, 'image', img.naturalWidth, img.naturalHeight);
  }

  onVideo(id: string, ev: Event) {
    const v = ev.target as HTMLVideoElement;
    this.media.loaded(id, 'video', v.videoWidth, v.videoHeight, v.duration);
  }

  private write(ids: string[]) {
    const value: KfJson | undefined = this.list ? ids.map((mediaId) => ({ mediaId })) : ids[0] ? { mediaId: ids[0] } : undefined;
    setPath(this.model, this.prop.path, value);
    if (this.gone) this.session?.changed();
    else this.changed.emit(this.prop.path);
  }

  remove(i: number) {
    const ids = this.ids();
    ids.splice(i, 1);
    this.write(ids);
  }

  async upload(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    const { take, errors } = checkUpload(files, this.prop.asset, {
      list: this.list,
      count: this.ids().length,
      only: this.only,
      demo: this.demoLimits,
    });
    // Every refusal shows, once each, so "too many files" is never hidden by a later one.
    this.errors = uniqueWords(errors).map((w) => this.s.t(w.ar, w.en));
    this.busy = true;
    try {
      for (const f of take) {
        const m = await this.store.uploadMedia(f);
        this.media.addUpload(m);
        const ids = this.list ? [...this.ids(), m.mediaId] : [m.mediaId];
        this.write(ids);
      }
    } catch (e) {
      // Added to the refusals, not in their place.
      const failed = errorText(e, this.s.t('تعذّرت إضافة الملف.', 'The file could not be added.'));
      if (!this.errors.includes(failed)) this.errors = [...this.errors, failed];
    } finally {
      this.busy = false;
    }
  }
}
