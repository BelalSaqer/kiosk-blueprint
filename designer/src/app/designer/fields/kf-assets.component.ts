import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { Lang, errorText } from '../state/lang';
import { getPath, setPath } from '../core/catalog';
import { KfMediaBook, VIDEO_ACCEPT, mediaIdOf, mediaTypeOf, recommendedLine, uploadLimitMb, uploadLimits } from '../core/media';
import { KfJson, KfObject, KfProperty } from '../core/models';
import { localNumber } from '../core/numbers';
import { DesignStore } from '../state/store';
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
  template: `
    @if (look === 'logo') {
    <div class="kg-logo-card" kgLogoCard [assets]="this"></div>
    } @else if (look === 'box') {
    <div class="kg-upbox" kgUploadBox [assets]="this"></div>
    } @else {
    <div class="kf-assets">
      @for (id of ids(); track $index; let i = $index; let first = $first; let last = $last) {
        <div class="kf-asset">
          <div class="kf-asset-media">
            @if (media.kind(id) === 'video') {
              <video [src]="media.url(id)" muted [muted]="true" playsinline preload="metadata" (loadedmetadata)="onVideo(id, $event)"></video>
              <span class="kf-asset-kind">▶</span>
            } @else {
              <img [src]="media.url(id)" alt="" (load)="onImage(id, $event)" (error)="media.notImage(id)" />
            }
          </div>
          <div class="kf-asset-info ui-ltr">{{ info(id) }}</div>
          <div class="kf-asset-acts">
            @if (list) {
              <button type="button" class="kf-mini" (click)="move(i, -1)" [disabled]="disabled || first" [attr.aria-label]="s.t('للأعلى', 'Move up')">▲</button>
              <button type="button" class="kf-mini" (click)="move(i, 1)" [disabled]="disabled || last" [attr.aria-label]="s.t('للأسفل', 'Move down')">▼</button>
            }
            <button type="button" class="kf-mini kf-mini-danger" (click)="remove(i)" [disabled]="disabled" [attr.aria-label]="s.t('حذف', 'Remove')" [attr.data-tip]="s.t('حذف', 'Remove')">✕</button>
          </div>
        </div>
      }
      @if (canAdd()) {
        <label class="ui-drop kf-drop" [class.kf-off]="disabled" [attr.data-tip]="rule()">
          <i class="kf-drop-plus">{{ busy ? '⏳' : '＋' }}</i><span>{{ busy ? s.t('جارٍ الإضافة…', 'Adding…') : addText() }}</span>
          <input type="file" [accept]="accept()" [multiple]="list" (change)="upload($event)" [disabled]="disabled || busy" />
        </label>
      }
    </div>
    }
    @if (error) { <div class="ui-error-text">{{ error }}</div> }
  `,
})
export class KfAssetsComponent implements KfAssetsHandle {
  readonly s = inject(Lang);
  private readonly store = inject(DesignStore);
  /** The demo's smaller upload limits; null in the normal build, where the catalog's apply. */
  private readonly demoLimits = inject(KF_DEMO)?.mediaLimitsMb ?? null;
  @Input({ required: true }) prop!: KfProperty;
  @Input({ required: true }) model!: KfObject;
  @Input({ required: true }) media!: KfMediaBook;
  @Input() disabled = false;
  /** How it is drawn: the old editor's rows, the guided upload box, or the guided logo card. */
  @Input() look: 'plain' | 'box' | 'logo' = 'plain';
  @Input() title = '';
  /** The box shows (and takes) one kind only; the list itself keeps every item. */
  @Input() only: 'image' | 'video' | null = null;
  @Output() changed = new EventEmitter<string>();
  busy = false;
  error = '';

  get list() { return this.prop.type === 'assetList'; }

  ids(): string[] {
    const v = getPath(this.model, this.prop.path);
    if (this.list) return Array.isArray(v) ? v.map((x) => mediaIdOf(x)).filter((x): x is string => !!x) : [];
    const id = mediaIdOf(v);
    return id ? [id] : [];
  }

  /** The items this box shows. */
  shown(): string[] { return this.only ? this.ids().filter((id) => this.media.kind(id) === this.only) : this.ids(); }

  removeId(id: string) { const i = this.ids().indexOf(id); if (i >= 0) this.remove(i); }

  canAdd() {
    if (!this.list) return true;
    return this.ids().length < (this.prop.asset?.maxItems ?? 8);
  }

  accept() {
    if (this.only === 'image') return 'image/png,image/jpeg,image/webp';
    if (this.only === 'video') return VIDEO_ACCEPT;
    switch (this.prop.asset?.kind) {
      case 'video': return VIDEO_ACCEPT;
      case 'media': return 'image/png,image/jpeg,image/webp,' + VIDEO_ACCEPT;
      default: return 'image/png,image/jpeg,image/webp';
    }
  }

  addText() {
    const k = this.prop.asset?.kind;
    if (!this.list && this.ids().length) return this.s.t('استبدال الملف', 'Replace file');
    if (this.only === 'image') return this.s.t('إضافة صور', 'Add pictures');
    if (this.only === 'video') return this.s.t('إضافة فيديو', 'Add a video');
    return k === 'video' ? this.s.t('رفع فيديو MP4', 'Upload an MP4 video')
      : k === 'media' ? this.s.t('رفع صور أو فيديوهات', 'Upload pictures or videos')
      : this.s.t('رفع صورة', 'Upload a picture');
  }

  rule() {
    const a = this.prop.asset;
    if (!a) return '';
    // The guided box: the suggested size from the media guide, when the setting has one.
    const line = this.look === 'plain' ? '' : recommendedLine(a, this.only, this.s.arabic());
    if (line) return line;
    // The guided looks write numbers as the UI does (Arabic-Indic in Arabic); the old editor's rows stay as they were.
    const n = (x: number) => (this.look === 'plain' ? String(x) : localNumber(x, this.s.arabic()));
    const parts: string[] = [];
    for (const { kind, mb } of uploadLimits(a, this.only, this.demoLimits)) {
      parts.push(kind === 'image' ? this.s.t(`صور حتى ${n(mb)} ميجا`, `pictures up to ${mb} MB`)
        : kind === 'video' ? this.s.t(`فيديو حتى ${n(mb)} ميجا`, `videos up to ${mb} MB`)
        : this.s.t(`حتى ${n(mb)} ميجا`, `up to ${mb} MB`));
    }
    if (a.minWidth && a.minHeight) parts.push(this.s.t(`على الأقل ${n(a.minWidth)}×${n(a.minHeight)}`, `at least ${a.minWidth}×${a.minHeight}`));
    if (a.maxWidth && a.maxHeight) parts.push(this.s.t(`حتى ${n(a.maxWidth)}×${n(a.maxHeight)}`, `up to ${a.maxWidth}×${a.maxHeight}`));
    if (this.list && a.maxItems) parts.push(this.s.t(`${n(a.maxItems)} ملفات كحد أقصى`, `at most ${a.maxItems} files`));
    if (a.kind !== 'image' && this.only !== 'image') parts.push('H.264 (avc1)');
    return parts.join(' · ');
  }

  info(id: string): string {
    const f = this.media.facts$(id);
    if (!f) return '…';
    const bits: string[] = [];
    if (f.width && f.height) bits.push(`${f.width}×${f.height}`);
    if (f.durationSeconds) bits.push(`${f.durationSeconds.toFixed(1)} s`);
    if (f.videoCodec) bits.push(f.videoCodec);
    if (f.size) bits.push(`${(f.size / 1024 / 1024).toFixed(1)} MB`);
    return bits.join(' · ') || '…';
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
    this.changed.emit(this.prop.path);
  }

  move(i: number, d: number) {
    const ids = this.ids();
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    this.write(ids);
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
    this.error = '';
    const a = this.prop.asset;
    const room = this.list ? (a?.maxItems ?? 8) - this.ids().length : 1;
    const take = files.slice(0, Math.max(0, room));
    if (take.length < files.length) this.error = this.s.t('تجاوزت عدد الملفات المسموح؛ لم تُرفع البقية.', 'Too many files: the rest were not uploaded.');
    this.busy = true;
    try {
      for (const f of take) {
        const isVideo = mediaTypeOf(f.name, f.type).startsWith('video/');
        const maxMb = uploadLimitMb(a, isVideo ? 'video' : 'image', this.demoLimits);
        if (maxMb && f.size > maxMb * 1024 * 1024) {
          this.error = this.s.t(`${f.name} أكبر من ${maxMb} ميجا.`, `${f.name} is over ${maxMb} MB.`);
          continue;
        }
        if ((a?.kind === 'image' && isVideo) || (a?.kind === 'video' && !isVideo) || (this.only === 'image' && isVideo) || (this.only === 'video' && !isVideo)) {
          this.error = this.s.t(`${f.name}: نوع الملف غير مناسب.`, `${f.name}: not the right kind of file.`);
          continue;
        }
        const m = await this.store.uploadMedia(f);
        this.media.addUpload(m);
        const ids = this.list ? [...this.ids(), m.mediaId] : [m.mediaId];
        this.write(ids);
      }
    } catch (e) {
      this.error = errorText(e, this.s.t('تعذّرت إضافة الملف.', 'The file could not be added.'));
    } finally {
      this.busy = false;
    }
  }
}
