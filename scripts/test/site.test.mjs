import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile, lstat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { buildAppsIndex, buildSite, collectSite, parseStoppedApps, ROOT_FILES } from '../lib/site.mjs';
import { tokenizeHtml } from '../lib/opat-core.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const expected = [
  'apps/a/index.html', 'apps/a/meta.json', 'apps/a/notes.txt', 'apps/apps-index.js',
  'apps/b/index.html', 'apps/b/meta.json', 'index.html', 'portal.js',
];
const metas = [{ id: 'a', metaText: '{"name":"A"}' }, { id: 'b', metaText: '{"id":"wrong","name":"B"}' }];
async function fixture(t) {
  const temp = await mkdtemp(join(tmpdir(), 'opat-site-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const repo = join(temp, 'repo');
  const sources = {
    'index.html': '<html>portal</html>', 'portal.js': 'void 0;', 'README.md': 'private',
    'scripts/x.mjs': 'private', 'apps/apps-index.js': 'evil',
    'scripts/stopped-apps.json': '{"stopped":{}}',
    'apps/a/index.html': '<html>A</html>', 'apps/a/meta.json': metas[0].metaText,
    'apps/a/notes.txt': 'notes\r\n日本語', 'apps/b/index.html': '<html>B</html>',
    'apps/b/meta.json': metas[1].metaText,
  };
  for (const [file, content] of Object.entries(sources)) {
    await mkdir(dirname(join(repo, file)), { recursive: true });
    await writeFile(join(repo, file), content);
  }
  return { repo, out: join(temp, 'out'), temp, sources };
}
async function walk(folder, prefix = '') {
  const files = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) files.push(...await walk(join(folder, entry.name), path + '/'));
    else files.push(path);
  }
  return files.sort();
}
async function rejectsWithoutOutput(repo, out, pattern) {
  await assert.rejects(buildSite(repo, out), pattern);
  await assert.rejects(lstat(out), { code: 'ENOENT' });
}

test('ROOT_FILES lists the portal HTML and script', () => {
  assert.deepEqual(ROOT_FILES, ['index.html', 'portal.js']);
});

test('portal HTML uses the expected CSP and external scripts', async () => {
  const [html, script] = await Promise.all([
    readFile(join(root, 'index.html'), 'utf8'),
    readFile(join(root, 'portal.js'), 'utf8'),
  ]);
  const tags = tokenizeHtml(html).filter(token => token.type === 'start');
  const policies = tags.filter(({ name, attrs }) =>
    name === 'meta' && attrs['http-equiv']?.toLowerCase() === 'content-security-policy');
  assert.equal(policies.length, 1);
  assert.equal(policies[0].attrs.content,
    "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; " +
    "connect-src 'self'; base-uri 'none'; form-action 'none'");
  const scripts = tags.filter(tag => tag.name === 'script');
  assert.deepEqual(scripts.map(tag => tag.attrs.src), ['./apps/apps-index.js', './portal.js']);
  assert.ok(scripts.every(tag => tag.body === ''));
  assert.ok(tags.every(tag => tag.attrNames.every(name => !name.startsWith('on'))));
  assert.ok(tags.every(tag => !['iframe', 'object', 'embed'].includes(tag.name)));
  assert.ok(tags.some(tag => tag.attrs.id === 'before-use'));
  for (const value of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function']) {
    assert.ok(!script.includes(value), value);
  }
  for (const value of ['opentoonz.github.io', 'github.com/opentoonz/ai_tools']) {
    assert.ok(!html.includes(value) && !script.includes(value), value);
  }
});

test('portal renders links and lazy images for valid screenshot names', async () => {
  function createElement(tag) {
    return {
      tag,
      children: [],
      classList: { toggle() {} },
      append(...children) { this.children.push(...children); },
      replaceChildren() { this.children.length = 0; },
      setAttribute() {},
      addEventListener() {},
    };
  }
  const nodes = {
    appList: createElement('div'),
    detail: createElement('div'),
    searchInput: { ...createElement('input'), value: '' },
    themeBtn: createElement('button'),
  };
  const location = new URL('https://example.test/portal/?app=drawing');
  const script = await readFile(join(root, 'portal.js'), 'utf8');
  runInNewContext(script, {
    document: { getElementById: id => nodes[id], createElement },
    window: {
      globalAppsData: [{
        id: 'drawing',
        name: 'Drawing',
        screenshots: ['main-screen.png', null, '../outside.png', 'second_view.webp', 'other.svg'],
      }],
    },
    location,
    history: { replaceState() {} },
    URL,
    URLSearchParams,
  });

  const gallery = nodes.detail.children.find(node => node.className === 'screenshots');
  assert.ok(gallery);
  assert.deepEqual(gallery.children.map(link => link.href),
    ['./apps/drawing/main-screen.png', './apps/drawing/second_view.webp']);
  for (const link of gallery.children) {
    assert.equal(link.tag, 'a');
    assert.equal(link.target, '_blank');
    assert.equal(link.rel, 'noopener noreferrer');
    assert.equal(link.children.length, 1);
    const [image] = link.children;
    assert.equal(image.tag, 'img');
    assert.equal(image.src, link.href);
    assert.equal(image.alt, 'Drawing のスクリーンショット');
    assert.equal(image.loading, 'lazy');
  }
});

test('buildAppsIndex sorts without mutating input and preserves key order', () => {
  const apps = [metas[1], metas[0]];
  const before = structuredClone(apps);
  assert.equal(buildAppsIndex(apps),
    '// 自動生成されたインデックスデータです。変更しないでください。\n' +
    'window.globalAppsData = [\n' +
    '  {\n    "name": "A",\n    "id": "a"\n  },\n' +
    '  {\n    "id": "b",\n    "name": "B"\n  }\n];');
  assert.deepEqual(apps, before);
  const data = buildAppsIndex([{ id: 'a', metaText: '{}' }, { id: 'Z', metaText: '{}' }]);
  assert.ok(data.indexOf('"Z"') < data.indexOf('"a"'));
});

test('buildAppsIndex keeps only known top-level fields in metadata order', () => {
  const metaText = '{"tags":["drawing"],"downloadUrl":"https://example.test/old.zip",' +
    '"name":"A","extra":true,"screenshots":["main-screen.png"]}';
  const index = buildAppsIndex([{ id: 'a', metaText }]);
  assert.equal(index, buildAppsIndex([{
    id: 'a', metaText: '{"tags":["drawing"],"name":"A","screenshots":["main-screen.png"]}',
  }]));
  assert.ok(index.indexOf('"tags"') < index.indexOf('"name"'));
  assert.ok(index.indexOf('"name"') < index.indexOf('"screenshots"'));
});

test('buildAppsIndex replaces a metadata id with the folder name in place', () => {
  const index = buildAppsIndex([{ id: 'a', metaText: '{"name":"A","id":"wrong","author":"B"}' }]);
  assert.ok(index.includes('"name": "A",\n    "id": "a",\n    "author": "B"'));
});

test('buildAppsIndex preserves aiInfo arrays and nested keys', () => {
  const aiInfo = [{ model: 'Claude Code', role: 'planning' }, { model: 'Gemini', version: '3.5' }];
  const metaText = JSON.stringify({ aiInfo });
  const index = buildAppsIndex([{ id: 'a', metaText }]);
  const data = JSON.parse(index.slice(index.indexOf('['), -1));
  assert.deepEqual(data[0].aiInfo, aiInfo);
});

test('buildAppsIndex accepts a leading BOM', () => {
  assert.equal(buildAppsIndex([{ id: 'a', metaText: '\uFEFF{"name":"A"}' }]),
    buildAppsIndex([metas[0]]));
});
for (const metaText of ['[]', 'null', '42']) {
  test('buildAppsIndex rejects non-object ' + metaText, () => {
    assert.throws(() => buildAppsIndex([{ id: 'bad_meta', metaText }]), /bad_meta/);
  });
}
test('buildAppsIndex rejects malformed JSON', () => {
  assert.throws(() => buildAppsIndex([{ id: 'a', metaText: '{' }]), SyntaxError);
});

test('parseStoppedApps returns IDs in file order and accepts a leading BOM', () => {
  assert.deepEqual(parseStoppedApps('{"stopped":{}}'), []);
  assert.deepEqual(parseStoppedApps('{"stopped":{"b":"Review pending"}}'), ['b']);
  assert.deepEqual(parseStoppedApps('\uFEFF{"stopped":{"b":"Review","a":"Repair"}}'), ['b', 'a']);
  assert.deepEqual(parseStoppedApps('{"stopped":{"10":"Review","2":"Repair"}}'), ['10', '2']);
});

for (const [text, reason] of [
  ['{', 'not valid JSON'],
  ['null', 'expected an object'],
  ['[]', 'expected an object'],
  ['{"stopped":{},"extra":true}', 'unexpected key extra'],
  ['{}', 'missing "stopped"'],
  ['{"stopped":null}', '"stopped" must be an object'],
  ['{"stopped":[]}', '"stopped" must be an object'],
  ['{"stopped":{"b":false}}', 'empty reason for b'],
  ['{"stopped":{"b":"  "}}', 'empty reason for b'],
]) {
  test('parseStoppedApps rejects ' + text, () => {
    assert.throws(() => parseStoppedApps(text), {
      message: 'Invalid scripts/stopped-apps.json: ' + reason,
    });
  });
}

test('the repository stop list is empty', async () => {
  const text = await readFile(join(root, 'scripts/stopped-apps.json'), 'utf8');
  assert.deepEqual(parseStoppedApps(text), []);
});

test('collectSite excludes stopped apps from files and the index', async t => {
  const { repo } = await fixture(t);
  await writeFile(join(repo, 'scripts/stopped-apps.json'), '{"stopped":{"b":"Review pending"}}');

  const { files, index } = await collectSite(repo);
  assert.deepEqual(files.sort(), [
    'apps/a/index.html', 'apps/a/meta.json', 'apps/a/notes.txt', 'index.html', 'portal.js',
  ]);
  assert.equal(index, buildAppsIndex([metas[0]]));
});

test('collectSite skips file checks inside a stopped app', async t => {
  const { repo } = await fixture(t);
  await writeFile(join(repo, 'scripts/stopped-apps.json'), '{"stopped":{"b":"Review pending"}}');
  await writeFile(join(repo, 'apps/b/x.exe'), '');
  await collectSite(repo);
});

for (const [name, content, pattern] of [
  ['missing', undefined, /ENOENT.*stopped-apps\.json/],
  ['malformed', '{', /Invalid scripts\/stopped-apps\.json: not valid JSON/],
  ['unknown app in', '{"stopped":{"missing":"Review pending"}}',
    /Unknown app in scripts\/stopped-apps\.json: missing/],
]) {
  test('buildSite rejects ' + name + ' stopped-apps.json before creating output', async t => {
    const { repo, out } = await fixture(t);
    const path = join(repo, 'scripts/stopped-apps.json');
    if (content === undefined) await rm(path);
    else await writeFile(path, content);
    await rejectsWithoutOutput(repo, out, pattern);
  });
}

test('buildSite publishes exactly the allowlist with identical bytes and a fresh index', async t => {
  const { repo, out, sources } = await fixture(t);
  const collected = await collectSite(repo);
  assert.ok(!collected.files.includes('apps/apps-index.js'));
  await assert.rejects(lstat(out), { code: 'ENOENT' });
  assert.deepEqual(await buildSite(repo, out), expected);
  assert.deepEqual(await walk(out), expected);
  for (const file of expected.filter(file => file !== 'apps/apps-index.js')) {
    assert.deepEqual(await readFile(join(out, file)), await readFile(join(repo, file)));
  }
  assert.equal(await readFile(join(out, 'apps/apps-index.js'), 'utf8'), buildAppsIndex(metas));
  assert.notEqual(await readFile(join(out, 'apps/apps-index.js'), 'utf8'), sources['apps/apps-index.js']);
});

for (const [name, change, pattern] of [
  ['stray apps file', repo => writeFile(join(repo, 'apps/x.html'), ''), /apps-entry-not-allowed/],
  ['JavaScript file', repo => writeFile(join(repo, 'apps/a/a.js'), ''), /file-not-allowed/],
  ['subdirectory', repo => mkdir(join(repo, 'apps/a/sub')), /subdir-not-allowed/],
  ['missing metadata', repo => rm(join(repo, 'apps/a/meta.json')), /missing-meta/],
  ['missing root file', repo => rm(join(repo, 'portal.js')), /portal\.js/],
]) {
  test('buildSite rejects ' + name + ' before creating output', async t => {
    const { repo, out } = await fixture(t);
    await change(repo);
    await rejectsWithoutOutput(repo, out, pattern);
  });
}

test('buildSite keeps existing output intact', async t => {
  const { repo, out } = await fixture(t);
  await mkdir(out);
  await writeFile(join(out, 'keep.txt'), 'unchanged');
  await assert.rejects(buildSite(repo, out), { code: 'EEXIST' });
  assert.deepEqual(await walk(out), ['keep.txt']);
  assert.equal(await readFile(join(out, 'keep.txt'), 'utf8'), 'unchanged');
});

for (const [name, source, target, type] of [
  ['root file link', 'index.html', 'portal.js', 'file'],
  ['app file link', 'apps/a/notes.txt', 'apps/a/index.html', 'file'],
  ['app directory link', 'apps/link', 'apps/a', process.platform === 'win32' ? 'junction' : 'dir'],
]) {
  test('buildSite rejects ' + name + ' before creating output', async t => {
    const { repo, out } = await fixture(t);
    await rm(join(repo, source), { force: true });
    try {
      await symlink(join(repo, target), join(repo, source), type);
    } catch (error) {
      t.skip('Cannot create link: ' + error.code);
      return;
    }
    await rejectsWithoutOutput(repo, out);
  });
}

for (const args of [[], ['one', 'two']]) {
  test('build-site CLI rejects ' + args.length + ' arguments', () => {
    const result = spawnSync(process.execPath, [join(root, 'scripts/build-site.mjs'), ...args],
      { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stderr.trim(), 'Usage: node scripts/build-site.mjs <output folder>');
    assert.equal(result.stdout, '');
  });
}
