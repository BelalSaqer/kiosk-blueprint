// Set up before every component test file (angular.json, "test"): TestBed itself is started by Angular's runner.
import 'fake-indexeddb/auto';

// The first Intl use of a locale loads its data; loading them here keeps that outside every test's timeout.
for (const locale of ['ar-EG', 'en-GB']) new Intl.NumberFormat(locale).format(1);

// jsdom has no object URLs: each blob gets a numbered address, and `blobOfUrl` gives it back to a test.
const blobs = new Map<string, Blob>();
let nextUrl = 1;
URL.createObjectURL = (b: Blob | MediaSource) => {
  const url = `blob:test/${nextUrl++}`;
  blobs.set(url, b as Blob);
  return url;
};
URL.revokeObjectURL = (url: string) => void blobs.delete(url);
(globalThis as { blobOfUrl?: (url: string) => Blob | undefined }).blobOfUrl = (url) => blobs.get(url);

// Test files share the browser's storage: each starts without what another one kept (a language, a design).
localStorage.clear();
sessionStorage.clear();

// jsdom does not download: a download link's click is recorded instead of logging "not implemented". Other links
// (the router's) are clicked as usual.
const linkClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
  if (!this.hasAttribute('download')) return linkClick.call(this);
  (globalThis as { clickedLinks?: { href: string; download: string }[] }).clickedLinks?.push({ href: this.href, download: this.download });
};

// Node's structuredClone (which fake-indexeddb uses to keep values) does not know jsdom's Blob and turns it into an
// empty object. A blob cannot change, so a clone may share it: blobs are kept as they are, the rest is cloned.
const nodeClone = globalThis.structuredClone;
const cloneKeepingBlobs = (value: unknown): unknown => {
  if (value instanceof Blob) return value;
  if (Array.isArray(value)) return value.map(cloneKeepingBlobs);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, cloneKeepingBlobs(v)]));
  }
  return nodeClone(value);
};
globalThis.structuredClone = ((value: unknown) => cloneKeepingBlobs(value)) as typeof structuredClone;

// jsdom does not lay out the page: scrolling a field into view is recorded (scrolledTo) instead.
Element.prototype.scrollIntoView = function (this: Element) {
  (globalThis as { scrolledTo?: Element[] }).scrolledTo?.push(this);
};

// jsdom has no media queries: every query answers for `mediaSize` (a wide screen unless a test sets a phone's).
(globalThis as { mediaSize?: [number, number] }).mediaSize = [1280, 800];
window.matchMedia = (query: string) => {
  const max = /max-width:\s*([\d.]+)px/.exec(query);
  const min = /min-width:\s*([\d.]+)px/.exec(query);
  const tall = /max-height:\s*([\d.]+)px/.exec(query);
  const turn = /orientation:\s*(\w+)/.exec(query);
  const [width, height] = (globalThis as { mediaSize?: [number, number] }).mediaSize ?? [1280, 800];
  const matches =
    (!max || width <= Number(max[1])) &&
    (!min || width >= Number(min[1])) &&
    (!tall || height <= Number(tall[1])) &&
    (!turn || turn[1] === (height >= width ? 'portrait' : 'landscape'));
  return {
    matches,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  } as MediaQueryList;
};
