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

// jsdom does not navigate: a link's click (a download) is recorded instead of logging "not implemented".
HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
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
