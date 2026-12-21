// One line coverage for the designer's two test runs (npm run test:coverage):
// the Node specs (vitest.config.ts → coverage/node) and the component specs (ng test → coverage/kiosk-designer).
// A line counts when either run has a statement on it, and is covered when either run executed one there.
// Prints the total and each folder of src/app/designer; writes coverage/summary.json.
// The component run also counts the templates' lines (each binding is a statement), which the Node run does not see.
// So a second total counts only the lines the Node run lists (its TypeScript statements, every source file
// included): the same lines as before the component tests, for a like-for-like comparison.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RUNS = ['coverage/node/coverage-final.json', 'coverage/kiosk-designer/coverage-final.json'];

/** file (relative, with /) → line → covered */
const files = new Map();
/** The lines the Node run lists: file → lines. */
const nodeLines = new Map();
for (const run of RUNS) {
  const path = resolve(ROOT, run);
  if (!existsSync(path)) {
    console.error(`missing ${run}: run npm run test:coverage`);
    process.exit(1);
  }
  for (const [file, data] of Object.entries(JSON.parse(readFileSync(path, 'utf8')))) {
    const name = relative(ROOT, file).replaceAll('\\', '/');
    const lines = files.get(name) ?? new Map();
    const listed = run === RUNS[0] ? (nodeLines.get(name) ?? new Set()) : null;
    for (const [id, loc] of Object.entries(data.statementMap)) {
      const line = loc.start.line;
      lines.set(line, lines.get(line) === true || data.s[id] > 0);
      listed?.add(line);
    }
    if (listed) nodeLines.set(name, listed);
    files.set(name, lines);
  }
}

const folders = new Map();
const add = (key, lines) => {
  const f = folders.get(key) ?? { covered: 0, total: 0 };
  for (const covered of lines.values()) {
    f.total++;
    if (covered) f.covered++;
  }
  folders.set(key, f);
};
for (const [name, lines] of files) {
  const m = /^src\/app\/designer\/([^/]+)\//.exec(name);
  add(m ? m[1] : 'app', lines);
  add('total', lines);
  const listed = nodeLines.get(name);
  if (listed) add('ts-lines', new Map([...lines].filter(([line]) => listed.has(line))));
}

const rank = (k) => (k === 'total' ? 1 : k === 'ts-lines' ? 2 : 0);
const pct = (f) => (f.total ? (100 * f.covered) / f.total : 100).toFixed(2);
for (const [key, f] of [...folders].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))) {
  console.log(`${key.padEnd(10)} ${pct(f).padStart(6)}%  ${f.covered}/${f.total}`);
}
writeFileSync(resolve(ROOT, 'coverage/summary.json'), JSON.stringify(Object.fromEntries(folders), null, 2) + '\n');
