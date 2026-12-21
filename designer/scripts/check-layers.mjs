// Layer check for the designer's source (src/app/designer).
//
// Each folder is a layer, and a layer may import only the layers allowed below.
// The check also forbids Angular in `core/` (pure logic, testable without a
// browser) and reports import cycles between files.
//
//   node scripts/check-layers.mjs        (or: npm run check:layers)
//
// Prints "N files | crossing imports: X | cycles: Y" and exits with 1 when
// X or Y is not zero. Spec files (*.spec.ts) are not checked. A source file
// outside the known layers counts as a crossing: a new folder must be given
// its place in ALLOWED first, so nothing escapes the check unnoticed.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../src/app/designer');

/** What each layer may import, besides itself. */
const ALLOWED = {
  core: [],
  state: ['core'],
  shared: [],
  fields: ['core', 'state', 'shared'],
  simulator: ['core', 'state', 'shared'],
  pages: ['core', 'state', 'shared', 'fields', 'simulator'],
};
/** Narrower rules inside an allowed layer: the simulator reads only the language from state. */
const ONLY = { simulator: { state: ['state/lang.ts'] } };

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return name.endsWith('.ts') && !name.endsWith('.spec.ts') ? [path] : [];
  });
}

const rel = (path) => relative(ROOT, path).split(sep).join('/');
const layerOf = (path) => rel(path).split('/')[0];

/** The module names a file imports or re-exports. */
function specifiers(text) {
  const out = [];
  const re = /^\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]/gm;
  for (const m of text.matchAll(re)) out.push(m[1]);
  for (const m of text.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)) out.push(m[1]);
  return out;
}

/** A relative import as a file in the tree, or null when it leaves the designer folder. */
function resolveImport(from, spec) {
  const base = resolve(dirname(from), spec);
  for (const path of [base, `${base}.ts`, join(base, 'index.ts')]) {
    try {
      if (statSync(path).isFile()) return path;
    } catch {
      /* try the next form */
    }
  }
  return null;
}

const files = sourceFiles(ROOT);
const graph = new Map(files.map((f) => [f, []]));
const problems = [];

for (const file of files) {
  const layer = layerOf(file);
  if (!Object.hasOwn(ALLOWED, layer)) {
    problems.push(`${rel(file)}: not in a known layer (give its folder a place in ALLOWED)`);
    continue;
  }
  for (const spec of specifiers(readFileSync(file, 'utf8'))) {
    if (!spec.startsWith('.')) {
      if (layer === 'core' && spec.startsWith('@angular/')) problems.push(`${rel(file)}: Angular in core (${spec})`);
      continue;
    }
    const target = resolveImport(file, spec);
    if (!target || !target.startsWith(ROOT)) continue;
    graph.get(file)?.push(target);
    const to = layerOf(target);
    if (to === layer) continue;
    if (!ALLOWED[layer].includes(to)) {
      problems.push(`${rel(file)}: ${layer} may not import ${to} (${spec})`);
    } else if (ONLY[layer]?.[to] && !ONLY[layer][to].includes(rel(target))) {
      problems.push(`${rel(file)}: ${layer} may import only ${ONLY[layer][to].join(', ')} from ${to} (${spec})`);
    }
  }
}

// Cycles: a depth-first walk; a file met again while still on the path closes a cycle.
const cycles = [];
const state = new Map(); // 1 = on the current path, 2 = done
const path = [];
function walk(file) {
  state.set(file, 1);
  path.push(file);
  for (const next of graph.get(file) ?? []) {
    if (state.get(next) === 1) cycles.push([...path.slice(path.indexOf(next)), next].map(rel).join(' -> '));
    else if (!state.has(next)) walk(next);
  }
  path.pop();
  state.set(file, 2);
}
for (const file of files) if (!state.has(file)) walk(file);

for (const p of problems) console.log(`  crossing: ${p}`);
for (const c of cycles) console.log(`  cycle: ${c}`);
console.log(`${files.length} files | crossing imports: ${problems.length} | cycles: ${cycles.length}`);
process.exit(problems.length || cycles.length ? 1 : 0);
