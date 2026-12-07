// Architecture fitness: the layering rules of the README, checked against the import statements of every file in src/.
//   ui -> app -> (sources | audio) -> domain, with shared/ below all of them. Only the composition root (main.js) sees everything.
// The scan reads the code with its comments removed, so a type-only `import('...')` inside a JSDoc comment is not an import.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : path.endsWith('.js') ? [path] : [];
  });
}

/** Source text without block and line comments (a `//` inside a string such as a URL is kept). */
const withoutComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\w])\/\/.*$/gm, '$1');

const IMPORT = /(?:^|[\n;])\s*(?:import|export)\s+(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;

/** @returns {{file: string, layer: string, code: string, imports: {specifier: string, layer: string|null, external: boolean}[]}[]} */
const modules = filesIn(SRC).map((path) => {
  const file = relative(SRC, path).split(sep).join('/');
  const code = withoutComments(readFileSync(path, 'utf8'));
  const imports = [...code.matchAll(IMPORT)].map((match) => {
    const specifier = match[1] ?? match[2];
    const external = !specifier.startsWith('.');
    const target = external ? null : relative(SRC, resolve(dirname(path), specifier)).split(sep).join('/');
    return { specifier, external, target, layer: target === null ? null : target.includes('/') ? target.split('/')[0] : 'root' };
  });
  return { file, layer: file.includes('/') ? file.split('/')[0] : 'root', code, imports };
});

const inLayers = (...layers) => modules.filter((m) => layers.includes(m.layer));
const importsOf = (m) => m.imports.filter((i) => !i.external && !/\.(css)$/.test(i.specifier));
const offenders = (list, bad) => list.flatMap((m) => m.imports.filter(bad).map((i) => `${m.file} imports ${i.specifier}`));

test('the scan sees the code: every layer has files and the imports are found', () => {
  for (const layer of ['domain', 'app', 'sources', 'audio', 'ui', 'shared', 'infra']) assert.ok(inLayers(layer).length > 0, layer);
  assert.ok(modules.find((m) => m.file === 'app/track.js').imports.some((i) => i.layer === 'domain'));
  assert.ok(modules.find((m) => m.file === 'main.js').imports.some((i) => i.specifier === 'tone'));
});

test('third-party libraries have one home each: tone in the composition root, tonal in domain/theory.js, strudel in sources/strudel-source.js', () => {
  const only = (pattern, ...allowed) => modules.filter((m) => m.imports.some((i) => pattern.test(i.specifier)) && !allowed.includes(m.file)).map((m) => m.file);
  assert.deepEqual(only(/^tone$/, 'main.js'), []);
  assert.deepEqual(only(/^tonal$/, 'domain/theory.js'), []);
  assert.deepEqual(only(/^@strudel\//, 'sources/strudel-source.js'), []);
  for (const library of [/^tone$/, /^tonal$/, /^@strudel\//]) {
    assert.ok(modules.some((m) => m.imports.some((i) => library.test(i.specifier))), `${library} is used somewhere (the rule is not vacuous)`);
  }
});

test('only the UI and the infrastructure touch the browser: no document, window or localStorage in domain, app, sources, audio or shared', () => {
  const browser = /\b(document|window|localStorage|sessionStorage|requestAnimationFrame|navigator)\b/;
  const offending = inLayers('domain', 'app', 'sources', 'audio', 'shared').filter((m) => browser.test(m.code)).map((m) => m.file);
  assert.deepEqual(offending, []);
});

test('the domain imports only the domain (and tonal)', () => {
  assert.deepEqual(offenders(inLayers('domain'), (i) => (i.external ? i.specifier !== 'tonal' : i.layer !== 'domain')), []);
});

test('shared/ depends on nothing of the application', () => {
  assert.deepEqual(offenders(inLayers('shared'), (i) => !i.external && i.layer !== 'shared'), []);
});

test('sources and audio see only the domain and shared/ - audio also the contracts in app/ports.js, as types, never at runtime', () => {
  assert.deepEqual(offenders(inLayers('sources'), (i) => !i.external && !['domain', 'shared', 'sources'].includes(i.layer)), []);
  assert.deepEqual(offenders(inLayers('sources'), (i) => i.external && !i.specifier.startsWith('@strudel/')), []);
  assert.deepEqual(offenders(inLayers('audio'), (i) => !i.external && !['domain', 'shared', 'audio'].includes(i.layer)), [], 'ports.js holds only typedefs: audio takes it by JSDoc import(), not an import statement');
  assert.deepEqual(offenders(inLayers('audio'), (i) => i.external), []);
});

test('the application layer knows nothing of the audio engine, the UI or the DOM; it reaches sound only through ports.js', () => {
  assert.deepEqual(offenders(inLayers('app'), (i) => !i.external && ['audio', 'ui', 'infra'].includes(i.layer)), []);
  assert.deepEqual(offenders(inLayers('app'), (i) => i.external), []);
});

test('the UI reaches the application through app/ and the domain for definitions; never the audio, the sources, shared/ or infra/', () => {
  assert.deepEqual(offenders(inLayers('ui'), (i) => !i.external && !['ui', 'app', 'domain'].includes(i.layer) && !/\.css$/.test(i.specifier)), []);
  assert.deepEqual(offenders(inLayers('ui'), (i) => i.external), []);
});

test('nothing imports the composition root, and the root wires every layer', () => {
  assert.deepEqual(offenders(modules, (i) => i.target === 'main'), []);
  assert.ok(importsOf(modules.find((m) => m.file === 'main.js')).length > 5, 'the root wires the layers');
});
