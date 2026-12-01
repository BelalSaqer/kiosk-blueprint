// The kiosk designer's data: the catalog (public/catalog.json) that says what
// a design may set, and the designs the designer server keeps.

/** Arabic and English words. */
export interface KfWords {
  ar: string;
  en: string;
}

/** A JSON value of a design's configuration. */
export type KfJson = string | number | boolean | null | KfJson[] | { [key: string]: KfJson };
export type KfObject = { [key: string]: KfJson };

// ── The catalog: what may be configured ─────────────────────────────────────

export type KfPropType =
  'color' | 'text' | 'i18n' | 'int' | 'bool' | 'enum' | 'enumList' | 'asset' | 'assetList' | 'ledSignal' | 'ledPriority';

export type KfSection = 'userScreens' | 'texts' | 'supervisorScreens' | 'hardware' | 'data';

export interface KfOption {
  value: string;
  label: KfWords;
  platforms?: string[];
  requires?: string[];
}

export interface KfAssetRule {
  /** image, video or media (either). */
  kind: 'image' | 'video' | 'media';
  maxMb?: number;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  orientation?: string;
  aspect?: number;
  aspectTolerance?: number;
  /** The size to make files for the area (the supervisor's media guide); shown, not checked. */
  recommendedWidth?: number;
  recommendedHeight?: number;
  maxItems?: number;
  videoCodecs?: string[];
}

export interface KfProperty {
  /** Dotted path in the configuration; also the simulator key (data-k). */
  path: string;
  type: KfPropType;
  section: KfSection;
  group: string;
  /** The simulator screens that show it; the first is the one opened for it. */
  screens?: string[];
  label: KfWords;
  help?: KfWords;
  default?: KfJson;
  /** The value in a design started as Restaurant ("demo") or Café ("cafe"). */
  demo?: KfJson;
  cafe?: KfJson;
  required?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  options?: KfOption[];
  asset?: KfAssetRule;
  /** "path=value|value2" or "path!=value", joined by "&". */
  visibleWhen?: string;
}

export interface KfScreen {
  id: string;
  audience: 'user' | 'supervisor' | 'hardware' | string;
  label: KfWords;
}
export interface KfResolution {
  id: string;
  width: number;
  height: number;
  label: KfWords;
}
export interface KfAdapter {
  id: string;
  kind: string;
  label: KfWords;
  platforms: string[];
}

export interface KfCatalog {
  schemaVersion: number;
  screens: KfScreen[];
  fonts: Record<string, string[]>;
  resolutions: KfResolution[];
  ledConditions: string[];
  properties: KfProperty[];
  adapters: KfAdapter[];
}

// ── Designs ────────────────────────────────────────────────────────────────

export type KfPreset = 'neutral' | 'demo' | 'cafe';

/** A design as the designer server keeps it. */
export interface KfDesign {
  id: string;
  name: string;
  description: string | null;
  basePreset: KfPreset;
  createdAtUtc: string;
  updatedAtUtc: string;
  draft: KfObject;
}

/** A design on the designs page. */
export interface KfDesignRow {
  id: string;
  name: string;
  description: string | null;
  basePreset: KfPreset;
  updatedAtUtc: string;
  /** Primary, secondary, accent, background ("" when not set). */
  colors: string[];
}

export interface KfIssue {
  path: string;
  severity: 'error' | 'warning' | string;
  code: string;
  en: string;
  ar: string;
}

export interface KfMediaUpload {
  mediaId: string;
  url: string | null;
  fileName: string;
  contentType: string;
  size: number;
  kind: string | null;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  videoCodec: string | null;
}

/** What the server knows about a picture or video. */
export interface KfMediaInfo {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  kind: 'image' | 'video';
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
}
