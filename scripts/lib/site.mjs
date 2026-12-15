import { constants, copyFile, lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { checkAppsRoot, checkFiles, META_FIELDS } from './opat-core.mjs';

export const ROOT_FILES = ['index.html', 'portal.js'];

export function parseStoppedApps(text) {
  const prefix = 'Invalid scripts/stopped-apps.json: ';
  let data;
  try {
    // Prefix JSON keys before parsing so numeric IDs retain their file order.
    const json = text.replace(/^\uFEFF/, '').replace(/"(?:[^"\\]|\\.)*"(\s*:)?/g,
      (token, colon) => colon ? '"@' + token.slice(1) : token);
    data = JSON.parse(json);
  } catch {
    throw new Error(prefix + 'not valid JSON');
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(prefix + 'expected an object');
  }
  for (const key of Object.keys(data)) {
    if (key !== '@stopped') throw new Error(prefix + 'unexpected key ' + key.slice(1));
  }
  if (!Object.hasOwn(data, '@stopped')) throw new Error(prefix + 'missing "stopped"');
  const stopped = data['@stopped'];
  if (stopped === null || typeof stopped !== 'object' || Array.isArray(stopped)) {
    throw new Error(prefix + '"stopped" must be an object');
  }
  return Object.entries(stopped).map(([key, reason]) => {
    const id = key.slice(1);
    if (typeof reason !== 'string' || !reason.trim()) {
      throw new Error(prefix + 'empty reason for ' + id);
    }
    return id;
  });
}

export function buildAppsIndex(apps) {
  const data = [...apps].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    .map(({ id, metaText }) => {
      const meta = JSON.parse(metaText.replace(/^\uFEFF/, ''));
      if (meta === null || typeof meta !== 'object' || Array.isArray(meta)) {
        throw new Error('Expected a metadata object: ' + id);
      }
      const knownFields = Object.fromEntries(
        Object.entries(meta).filter(([key]) => META_FIELDS.includes(key)),
      );
      knownFields.id = id;
      return knownFields;
    });
  return '// 自動生成されたインデックスデータです。変更しないでください。\nwindow.globalAppsData = ' +
    JSON.stringify(data, null, 2) + ';';
}

async function requireFile(path) {
  if (!(await lstat(path)).isFile()) throw new Error('Not a regular file: ' + path);
}

export async function collectSite(root) {
  const files = [...ROOT_FILES];
  for (const name of ROOT_FILES) await requireFile(join(root, name));
  const appsDir = join(root, 'apps');
  if (!(await lstat(appsDir)).isDirectory()) throw new Error('Not a directory: ' + appsDir);
  const children = await readdir(appsDir, { withFileTypes: true });
  const rootFindings = checkAppsRoot(children.map(child => ({
    name: child.name, directory: child.isDirectory(), file: child.isFile(),
  })));
  if (rootFindings.length) {
    throw new Error(rootFindings.map(result => result.ruleId + ': apps/' + result.path).join('\n'));
  }
  const stopped = new Set(parseStoppedApps(await readFile(join(root, 'scripts', 'stopped-apps.json'), 'utf8')));
  const directories = children.filter(child => child.isDirectory());
  const appIds = new Set(directories.map(child => child.name));
  for (const id of stopped) {
    if (!appIds.has(id)) throw new Error('Unknown app in scripts/stopped-apps.json: ' + id);
  }
  const apps = [];
  for (const child of directories) {
    if (stopped.has(child.name)) continue;
    const folder = join(appsDir, child.name);
    const contents = await readdir(folder, { withFileTypes: true });
    const entries = await Promise.all(contents.map(async entry => ({
      path: entry.name, directory: entry.isDirectory(), special: !entry.isFile() && !entry.isDirectory(),
      size: entry.isFile() ? (await lstat(join(folder, entry.name))).size : 0,
    })));
    const errors = checkFiles(entries, { folderName: child.name })
      .filter(result => result.severity === 'error');
    if (errors.length) {
      throw new Error(errors.map(result =>
        result.ruleId + ': apps/' + child.name + '/' + result.path).join('\n'));
    }
    for (const entry of contents) {
      await requireFile(join(folder, entry.name));
      files.push('apps/' + child.name + '/' + entry.name);
    }
    apps.push({ id: child.name, metaText: await readFile(join(folder, 'meta.json'), 'utf8') });
  }
  return { files, index: buildAppsIndex(apps) };
}

export async function buildSite(root, outDir) {
  const { files, index } = await collectSite(root);
  await mkdir(outDir);
  for (const file of files) {
    const source = join(root, file);
    await requireFile(source);
    const destination = join(outDir, file);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(source, destination, constants.COPYFILE_EXCL);
  }
  await mkdir(join(outDir, 'apps'), { recursive: true });
  await writeFile(join(outDir, 'apps/apps-index.js'), index, { encoding: 'utf8', flag: 'wx' });
  return [...files, 'apps/apps-index.js'].sort();
}
