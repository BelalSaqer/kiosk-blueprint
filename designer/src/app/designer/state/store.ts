import { KfCatalog, KfDesign, KfDesignRow, KfMediaInfo, KfMediaUpload, KfObject, KfPreset } from '../core/models';

/**
 * Where the designs and their media are kept. The pages ask for this class; the
 * build chooses who answers (state/store.provider.ts):
 * - ServerDesignStore: the designer's server (the normal build);
 * - DemoDesignStore: this browser only (the demo build, `ng build --configuration demo`).
 */
export abstract class DesignStore {
  private catalogP: Promise<KfCatalog> | null = null;

  /** The catalog, read once per visit (a static file, the same in both builds). */
  catalog(): Promise<KfCatalog> {
    this.catalogP ??= fetch('catalog.json')
      .then((r) => {
        if (!r.ok) throw new Error(`catalog.json: ${r.status}`);
        return r.json() as Promise<KfCatalog>;
      })
      .catch((e) => {
        this.catalogP = null;
        throw e;
      });
    return this.catalogP;
  }

  // ── Designs ──

  /** The designs page's cards, the latest edited first. */
  abstract rows(): Promise<KfDesignRow[]>;
  /** One design, brought up to the catalog. */
  abstract design(id: string): Promise<KfDesign>;
  /** A new design from a preset; returns its id. */
  abstract create(name: string, preset: KfPreset, description: string | null): Promise<string>;
  abstract save(id: string, draft: KfObject): Promise<void>;
  /** A copy under another name; returns its id. */
  abstract duplicate(id: string, name: string): Promise<string>;
  abstract rename(id: string, name: string, description: string | null): Promise<void>;
  /** Deletes a design, and the media no other design uses. */
  abstract remove(id: string): Promise<void>;

  // ── Download and open a design file ──

  /** The design as one file: its settings and, inside it, every picture and video it uses. */
  abstract download(id: string): Promise<void>;
  /** Adds a design from a downloaded file; returns its id. */
  abstract open(file: File): Promise<string>;

  // ── Media ──

  /** Keeps a picture or video, with the size the browser measured. */
  abstract uploadMedia(file: File): Promise<KfMediaUpload>;
  /** Addresses of the media a configuration uses. */
  abstract mediaUrls(config: unknown): Promise<Record<string, string>>;
  /** What each media file a configuration uses is. A file the store does not have is left out (the check calls it missing); a store that could not answer throws instead. */
  abstract mediaInfo(config: unknown): Promise<Map<string, KfMediaInfo>>;
}
