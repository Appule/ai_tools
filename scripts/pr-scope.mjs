import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function checkScope(paths) {
  const folders = new Set();
  const outside = [];
  for (const path of paths) {
    const match = /^apps\/([^/]+)\/[^/]/.exec(path);
    if (match) folders.add(match[1]);
    else outside.push(path);
  }
  const apps = [...folders].sort();
  outside.sort();
  return { ok: outside.length === 0 && apps.length <= 1, apps, outside };
}

export function scopeReport({ ok, apps, outside }) {
  if (ok) {
    return apps.length
      ? 'All changed files are inside apps/' + apps[0] + '/.\n' +
        '変更したファイルは、すべて apps/' + apps[0] + '/ の中です。\n'
      : 'No files are changed.\n変更したファイルはありません。\n';
  }
  const lines = [
    'This pull request changes files outside a single app folder. A maintainer must read every change.',
    'この PR は、1つのアプリのフォルダの外のファイルを変えています。メンテナーが、すべての変更を読みます。'
  ];
  if (apps.length) {
    lines.push('', 'App folders changed:',
      ...apps.map(app => '- ' + JSON.stringify('apps/' + app + '/')));
  }
  if (outside.length) {
    lines.push('', 'Files outside an app folder:',
      ...outside.map(path => '- ' + JSON.stringify(path)));
  }
  return lines.join('\n') + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length > 2) {
    console.error('Usage: git diff --name-only --no-renames -z HEAD^1 HEAD | node scripts/pr-scope.mjs');
    process.exitCode = 1;
  } else {
    const paths = readFileSync(0, 'utf8').split('\0').filter(Boolean);
    const result = checkScope(paths);
    const report = scopeReport(result);
    process.stdout.write(report);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
    if (!result.ok) process.exitCode = 1;
  }
}
