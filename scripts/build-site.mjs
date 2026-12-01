import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from './lib/site.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (args.length !== 1) {
  console.error('Usage: node scripts/build-site.mjs <output folder>');
  process.exitCode = 1;
} else {
  try {
    const files = await buildSite(root, resolve(args[0]));
    for (const file of files) console.log(file);
    console.log('Total: ' + files.length + ' file(s)');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
