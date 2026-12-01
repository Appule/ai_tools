import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkScope, scopeReport } from '../pr-scope.mjs';

const cli = fileURLToPath(new URL('../pr-scope.mjs', import.meta.url));
const run = (input, args = [], summary = '') => spawnSync(process.execPath, [cli, ...args], {
  input, encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: summary }
});

test('files in one app, including nested files, are in scope', () => {
  assert.deepEqual(checkScope(['apps/a/index.html', 'apps/a/meta.json']),
    { ok: true, apps: ['a'], outside: [] });
  assert.deepEqual(checkScope(['apps/a/sub/x.txt']),
    { ok: true, apps: ['a'], outside: [] });
});

test('two app folders are out of scope', () => {
  assert.deepEqual(checkScope(['apps/b/y', 'apps/a/x']),
    { ok: false, apps: ['a', 'b'], outside: [] });
});

test('paths outside app folders are retained', () => {
  const paths = ['apps/x.html', 'apps/apps-index.js', 'apps//x', 'apps/a',
    'scripts/x.mjs', '.github/workflows/x.yaml', 'README.md'];
  assert.deepEqual(checkScope(paths),
    { ok: false, apps: [], outside: [...paths].sort() });
});

test('empty changes are in scope', () => {
  assert.deepEqual(checkScope([]), { ok: true, apps: [], outside: [] });
});

test('code unit ordering, unique apps, and duplicate outside paths', () => {
  const paths = ['apps/z/x', 'z', 'apps/a/x', 'a', 'apps/Z/x', 'Z',
    'apps/a/y', 'a'];
  assert.deepEqual(checkScope(paths),
    { ok: false, apps: ['Z', 'a', 'z'], outside: ['Z', 'a', 'a', 'z'] });
});

test('report for a single app is exact', () => {
  assert.equal(scopeReport(checkScope(['apps/a/x'])),
    'All changed files are inside apps/a/.\n' +
    '変更したファイルは、すべて apps/a/ の中です。\n');
});

test('report for empty changes is exact', () => {
  assert.equal(scopeReport(checkScope([])),
    'No files are changed.\n変更したファイルはありません。\n');
});

const failure = 'This pull request changes files outside a single app folder. A maintainer must read every change.\n' +
  'この PR は、1つのアプリのフォルダの外のファイルを変えています。メンテナーが、すべての変更を読みます。\n';

test('failure report lists app folders and quoted outside paths exactly', () => {
  assert.equal(scopeReport(checkScope(['README.md', 'apps/b/y', 'a"\nx', 'apps/a/x'])),
    failure + '\nApp folders changed:\n- "apps/a/"\n- "apps/b/"\n' +
    '\nFiles outside an app folder:\n- "README.md"\n- "a\\"\\nx"\n');
});

test('failure report omits empty sections', () => {
  assert.equal(scopeReport(checkScope(['apps/b/y', 'apps/a/x'])),
    failure + '\nApp folders changed:\n- "apps/a/"\n- "apps/b/"\n');
  assert.equal(scopeReport(checkScope(['README.md'])),
    failure + '\nFiles outside an app folder:\n- "README.md"\n');
});

for (const paths of [[], ['apps/a/index.html', 'apps/a/日本語\n.txt'],
  ['apps/a/x', 'apps/b/y'], ['README.md']]) {
  test('CLI reads NUL-separated paths: ' + JSON.stringify(paths), () => {
    const result = checkScope(paths);
    const child = run('\0' + paths.join('\0') + '\0\0');
    assert.ifError(child.error);
    assert.equal(child.status, result.ok ? 0 : 1);
    assert.equal(child.stdout, scopeReport(result));
    assert.equal(child.stderr, '');
  });
}

test('CLI appends the report to an existing summary', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pr-scope-'));
  try {
    const summary = join(dir, 'summary.md');
    writeFileSync(summary, 'Existing summary\n', 'utf8');
    const child = run('README.md\0', [], summary);
    assert.ifError(child.error);
    assert.equal(child.status, 1);
    assert.equal(readFileSync(summary, 'utf8'), 'Existing summary\n' + child.stdout);
    assert.equal(child.stdout, scopeReport(checkScope(['README.md'])));
    assert.equal(child.stderr, '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI rejects arguments before reading input or writing a summary', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pr-scope-'));
  try {
    const summary = join(dir, 'summary.md');
    writeFileSync(summary, 'Existing summary\n', 'utf8');
    const child = run('apps/a/x\0', ['extra'], summary);
    assert.ifError(child.error);
    assert.equal(child.status, 1);
    assert.equal(child.stdout, '');
    assert.equal(child.stderr,
      'Usage: git diff --name-only --no-renames -z HEAD^1 HEAD | node scripts/pr-scope.mjs\n');
    assert.equal(readFileSync(summary, 'utf8'), 'Existing summary\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
