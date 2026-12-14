import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import plugin, { rule } from '../src/index.mjs';

const root = resolve(import.meta.dirname, '..');
const pluginPath = join(root, 'src/index.mjs');
const oxlintBin =
  process.env.OXLINT_BIN ??
  (existsSync(join(root, 'node_modules/.bin/oxlint'))
    ? join(root, 'node_modules/.bin/oxlint')
    : 'oxlint');

function lint(t, code, filename = 'fixture.tsx') {
  const dir = mkdtempSync(join(tmpdir(), 'oxlint-no-manual-dom-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const configPath = join(dir, '.oxlintrc.json');
  const filePath = join(dir, filename);
  writeFileSync(
    configPath,
    JSON.stringify({
      categories: { correctness: 'off' },
      jsPlugins: [pluginPath],
      rules: {
        'oxlint-no-manual-dom/no-manual-dom': 'error',
      },
    }),
  );
  writeFileSync(filePath, code);
  const result = spawnSync(oxlintBin, ['-c', configPath, '-f', 'json', filePath], {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.ifError(result.error);
  assert.ok(result.status === 0 || result.status === 1, result.stderr || result.stdout);
  return JSON.parse(result.stdout).diagnostics;
}

test('flags innerHTML writes, appendChild, replaceChildren, and document.createElement', (t) => {
  const cases = [
    "element.innerHTML = 'text';",
    "element['innerHTML'] = '<p>hi</p>';",
    "element.innerHTML += '<span>more</span>';",
    'element.appendChild(child);',
    "element['appendChild'](child);",
    'element?.replaceChildren();',
    'element.replaceChildren(node);',
    "document.createElement('div');",
    "document['createElement']('a');",
  ];
  for (const code of cases) {
    const diagnostics = lint(t, code);
    assert.equal(diagnostics.length, 1, code);
    assert.equal(diagnostics[0].code, 'oxlint-no-manual-dom(no-manual-dom)');
  }
});

test('flags multiple imperative DOM operations in one module while ignoring reads and comments', (t) => {
  const diagnostics = lint(
    t,
    `
    const html = element.innerHTML;
    // document.createElement("div")
    element.innerHTML = 'text';
    element.appendChild(child);
    element?.replaceChildren();
    document['createElement']('a');
    `,
  );
  assert.equal(diagnostics.length, 4);
});

test('allows innerHTML reads, React.createElement, other createElement helpers, and JSX', (t) => {
  const cases = [
    'const html = element.innerHTML;',
    '// element.appendChild(child);',
    "import React from 'react'; const el = React.createElement('div', null, 'hello');",
    "const node = factory.createElement('item');",
    'export function Card({ title }: { title: string }) { return <section><h2>{title}</h2></section>; }',
  ];
  for (const code of cases) {
    const diagnostics = lint(t, code);
    assert.deepEqual(diagnostics, [], code);
  }
});

test('exports the rule and default Oxlint plugin metadata', () => {
  assert.equal(plugin.meta.name, 'oxlint-no-manual-dom');
  assert.equal(plugin.rules['no-manual-dom'], rule);
  assert.equal(typeof rule.create, 'function');
});
