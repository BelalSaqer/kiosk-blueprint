import { KfMediaBook } from '../core/media';
import { KfJson, KfProperty, KfWords } from '../core/models';

/**
 * What a guided look needs from its kf-field: the setting, its value and
 * marks, and how to change it. kf-field owns all of it; the look only draws.
 */
export interface KfFieldHandle {
  readonly prop: KfProperty;
  readonly disabled: boolean;
  /** The label as the guided screens say it. */
  label(): string;
  str(): string;
  num(): number | null;
  bool(): boolean;
  words(): KfWords;
  led(): { color: string; pattern: string };
  ledColorOr(): string;
  /** Whether a language's text has an error, or only warnings (the yellow border). */
  bad(lang: 'ar' | 'en'): boolean;
  warned(lang: 'ar' | 'en'): boolean;
  listHas(v: string): boolean;
  set(v: KfJson | undefined): void;
  setWord(lang: 'ar' | 'en', text: string): void;
  setLed(k: 'color' | 'pattern', v: string): void;
  toggle(v: string): void;
}

/** What the guided upload looks need from kf-assets, which keeps the value, the upload and its errors. */
export interface KfAssetsHandle {
  readonly media: KfMediaBook;
  readonly disabled: boolean;
  readonly busy: boolean;
  readonly title: string;
  readonly only: 'image' | 'video' | null;
  readonly list: boolean;
  ids(): string[];
  shown(): string[];
  canAdd(): boolean;
  accept(): string;
  addText(): string;
  rule(): string;
  upload(ev: Event): void;
  remove(i: number): void;
  removeId(id: string): void;
  onImage(id: string, ev: Event): void;
  onVideo(id: string, ev: Event): void;
}
