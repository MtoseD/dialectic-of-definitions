// npm run test:links: every internal link in the built site leads somewhere.
// Reads each page in the upload folder, follows href, src and the site's own absolute
// addresses (canonical, hreflang, sitemap), resolves them the way the
// .htaccess does (/de/macht → de/macht.html, /de/ → de/index.html) and checks
// that a #fragment names an id on the target page. Links to other sites are
// not fetched: the build must not depend on them, and they are listed only.

import fs from 'node:fs';
import path from 'node:path';
import { SITE } from '../lib/config.js';

const OUT = path.resolve('upload');
if (!fs.existsSync(OUT)) {
  console.error('No upload folder: run “npm run build” first.');
  process.exit(1);
}

const files = fs.readdirSync(OUT, { recursive: true }).map((f) => f.split(path.sep).join('/'));
const isFile = (rel) => fs.existsSync(path.join(OUT, rel)) && fs.statSync(path.join(OUT, rel)).isFile();
const isDir = (rel) => fs.existsSync(path.join(OUT, rel)) && fs.statSync(path.join(OUT, rel)).isDirectory();

// The file an address is served from, or null.
function resolve(pathname) {
  const rel = decodeURIComponent(pathname).replace(/^\//, '');
  if (rel === '' || rel.endsWith('/')) return isFile(`${rel}index.html`) ? `${rel}index.html` : null;
  if (isFile(rel)) return rel;
  if (isFile(`${rel}.html`)) return `${rel}.html`;
  if (isDir(rel) && isFile(`${rel}/index.html`)) return `${rel}/index.html`;
  return null;
}

const idCache = new Map();
function idsOf(rel) {
  if (!idCache.has(rel)) {
    const html = fs.readFileSync(path.join(OUT, rel), 'utf8');
    idCache.set(rel, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(rel);
}

const ATTRIBUTE = /\s(href|src|content|data-index)="([^"]*)"/g;
const problems = [];
const external = new Set();
let checked = 0;

function check(from, raw, line) {
  if (!raw || raw.startsWith('mailto:') || raw.startsWith('data:')) return;
  let url;
  try {
    url = new URL(raw.replace(/&amp;/g, '&'), `${SITE.origin}/${from}`);
  } catch {
    problems.push(`${from}:${line}  “${raw}” is not a valid address`);
    return;
  }
  if (url.origin !== SITE.origin) {
    if (/^https?:$/.test(url.protocol)) external.add(url.href);
    return;
  }
  checked++;
  const target = resolve(url.pathname);
  if (!target) {
    problems.push(`${from}:${line}  ${raw} leads nowhere (no file for ${url.pathname})`);
    return;
  }
  const fragment = decodeURIComponent(url.hash.slice(1));
  if (fragment && target.endsWith('.html') && !idsOf(target).has(fragment)) {
    problems.push(`${from}:${line}  ${raw}: ${target} has no element with id “${fragment}”`);
  }
}

for (const rel of files.filter((f) => f.endsWith('.html'))) {
  const lines = fs.readFileSync(path.join(OUT, rel), 'utf8').split('\n');
  lines.forEach((text, i) => {
    for (const [, name, value] of text.matchAll(ATTRIBUTE)) {
      // content="" holds addresses only in <meta property="og:…"> and the like.
      if (name === 'content' && !/^(https?:)?\//.test(value)) continue;
      check(rel, value, i + 1);
    }
  });
}

const sitemap = fs.readFileSync(path.join(OUT, 'sitemap.xml'), 'utf8');
for (const [, loc] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) check('sitemap.xml', loc, 0);
for (const [, href] of sitemap.matchAll(/href="([^"]+)"/g)) check('sitemap.xml', href, 0);

const robots = fs.readFileSync(path.join(OUT, 'robots.txt'), 'utf8');
for (const [, url] of robots.matchAll(/^Sitemap:\s*(\S+)/gm)) check('robots.txt', url, 0);

const htaccess = fs.readFileSync(path.join(OUT, '.htaccess'), 'utf8');
for (const [, doc] of htaccess.matchAll(/^ErrorDocument \d+ (\S+)/gm)) check('.htaccess', doc, 0);

if (external.size) {
  console.log(`Links to other sites (not fetched):\n${[...external].sort().map((u) => `  ${u}`).join('\n')}`);
}
if (problems.length) {
  for (const p of problems) console.log(process.env.GITHUB_ACTIONS === 'true' ? `::error::${p}` : `  ${p}`);
  console.log(`Link check failed: ${problems.length} broken of ${checked} internal links.`);
  process.exit(1);
}
console.log(`Link check passed: ${checked} internal links, all lead somewhere.`);
