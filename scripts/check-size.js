// npm run test:size: the built site must fit the Infomaniak Starter plan.
// Above 8 MB it warns, above 10 MB it fails before anything is uploaded.

import fs from 'node:fs';
import path from 'node:path';
import { SIZE } from '../lib/config.js';

const OUT = path.resolve('upload');
if (!fs.existsSync(OUT)) {
  console.error('No upload folder: run “npm run build” first.');
  process.exit(1);
}

const files = fs
  .readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => {
    const file = path.join(entry.parentPath, entry.name);
    return { rel: path.relative(OUT, file), bytes: fs.statSync(file).size };
  })
  .sort((a, b) => b.bytes - a.bytes);

const total = files.reduce((sum, f) => sum + f.bytes, 0);
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;
const onGitHub = process.env.GITHUB_ACTIONS === 'true';

console.log(`Site size: ${mb(total)} in ${files.length} files (warning at ${mb(SIZE.warn)}, limit ${mb(SIZE.max)}).`);
console.log(`Largest:\n${files.slice(0, 5).map((f) => `  ${kb(f.bytes).padStart(7)}  ${f.rel}`).join('\n')}`);

if (total > SIZE.max) {
  const message = `The site is ${mb(total)}, more than the ${mb(SIZE.max)} the hosting allows. Nothing was uploaded.`;
  console.log(onGitHub ? `::error::${message}` : message);
  process.exit(1);
}
if (total > SIZE.warn) {
  const message = `The site is ${mb(total)}, close to the ${mb(SIZE.max)} limit.`;
  console.log(onGitHub ? `::warning::${message}` : `Warning: ${message}`);
}
