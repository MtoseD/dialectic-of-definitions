// npm run new <folder>: creates terms/<folder>/de.md and en.md from the
// templates, with today's date. Example: npm run new staat

import fs from 'node:fs';
import path from 'node:path';
import { SLUG_PATTERN, slugify } from '../lib/text.js';

const folder = process.argv[2];
if (!folder) {
  console.error('Name the folder of the new term, for example: npm run new staat');
  process.exit(1);
}
if (!SLUG_PATTERN.test(folder)) {
  console.error(`“${folder}” can't be a folder name: use lowercase letters, digits and hyphens, with ä → ae, ö → oe, ü → ue, for example “${slugify(folder)}”.`);
  process.exit(1);
}

const dir = path.join('terms', folder);
if (fs.existsSync(dir)) {
  console.error(`${dir} already exists.`);
  process.exit(1);
}

const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

fs.mkdirSync(dir, { recursive: true });
for (const lang of ['de', 'en']) {
  const template = fs.readFileSync(path.join('templates', `${lang}.md`), 'utf8');
  const text = template.replace(/^date: .*$/m, `date: ${today}`);
  fs.writeFileSync(path.join(dir, `${lang}.md`), text);
}

console.log(`Created ${dir}/de.md and ${dir}/en.md.
Fill in the title and your text; delete en.md if there is no English text yet.
npm run dev shows a live preview; npm run check lists anything still missing.`);
