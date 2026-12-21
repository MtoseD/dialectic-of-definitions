// npm run test:browser: opens the built site in headless Chrome.
//
// 1. Accessibility: axe checks every page against WCAG 2.2 AA, by day and by
//    night, on a wide screen and a phone, with and without JavaScript, and in
//    the states a reader can switch to (an entry in both languages, a search).
// 2. Privacy and safety on every page: no request leaves the site, no cookie
//    is set, nothing is blocked by the Content-Security-Policy, no script
//    error, nothing missing.
// 3. Behaviour: search, filters, the entry language switch, day / night, the
//    forward from the home address, copying a citation, the 404 page.
//
// It serves the upload folder the way the .htaccess does (scripts/lib/serve.js).

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer';
import { serve } from './lib/serve.js';
import { cspString } from '../lib/config.js';

const OUT = path.resolve('upload');
if (!fs.existsSync(OUT)) {
  console.error('No upload folder: run “npm run build” first.');
  process.exit(1);
}

const AXE = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const WIDE = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const onGitHub = process.env.GITHUB_ACTIONS === 'true';

// Every page of the site, by address.
const pages = fs
  .readdirSync(OUT, { recursive: true })
  .map((f) => f.split(path.sep).join('/'))
  .filter((f) => f.endsWith('.html') && f !== '404.html')
  .map((f) => `/${f.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`)
  .sort();
const termPages = pages.filter((p) => /^\/(de|en)\/[^/]+$/.test(p) && !/\/(methode|method)$/.test(p));

let browser;
try {
  browser = await puppeteer.launch({
    // GitHub's Ubuntu runners don't allow Chrome's sandbox; only our own
    // local pages are opened.
    args: process.env.CI ? ['--no-sandbox'] : [],
  });
} catch (error) {
  console.error(`Chrome could not start (${error.message.split('\n')[0]}).\nInstall it once with “npm run browser”.`);
  process.exit(1);
}
const { origin, close } = await serve(OUT);

const failures = [];
let passed = 0;

async function attempt(name, fn) {
  try {
    await fn();
    return { name };
  } catch (error) {
    return { name, error: String(error.message ?? error) };
  }
}

function report({ name, error }) {
  if (!error) {
    passed++;
    console.log(`  ✔ ${name}`);
    return;
  }
  failures.push(name);
  const text = `${name}\n${error.replace(/^/gm, '      ')}`;
  console.log(onGitHub ? `::error::${text.replace(/\n/g, '%0A')}` : `  ✖ ${text}`);
}

const step = async (name, fn) => report(await attempt(name, fn));

// Independent checks run a few at a time; results are printed in order.
async function inParallel(checks, width = 4) {
  const results = new Array(checks.length);
  let next = 0;
  const worker = async () => {
    while (next < checks.length) {
      const i = next++;
      results[i] = await attempt(...checks[i]);
    }
  };
  await Promise.all(Array.from({ length: width }, worker));
  results.forEach(report);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// A fresh page in its own browser context (own storage), watched for
// requests to other sites, cookies, console errors and failed loads.
async function open(address, { dark = false, js = true, viewport = WIDE, languages, storage, status = 200 } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const trouble = [];
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warn') return;
    // The page itself answering 404 is expected on the 404 page.
    if (status !== 200 && m.location()?.url === origin + address && /status of \d+/.test(m.text())) return;
    trouble.push(`console ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => trouble.push(`script error: ${e.message}`));
  page.on('requestfailed', (r) => {
    if (r.url().startsWith(origin)) trouble.push(`failed to load ${r.url()}: ${r.failure()?.errorText}`);
  });
  page.on('response', (r) => {
    if (r.headers()['set-cookie']) trouble.push(`${r.url()} sets a cookie`);
    if (r.status() >= 400 && r.request().resourceType() !== 'document') trouble.push(`${r.status()} for ${r.url()}`);
  });
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const url = r.url();
    if (url.startsWith(origin) || url.startsWith('data:')) return r.continue();
    trouble.push(`request to another site: ${url}`);
    return r.abort();
  });
  await page.setJavaScriptEnabled(js);
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
  await page.evaluateOnNewDocument(
    (languages, storage) => {
      if (languages) {
        Object.defineProperty(navigator, 'languages', { get: () => languages });
        Object.defineProperty(navigator, 'language', { get: () => languages[0] });
      }
      if (storage && !sessionStorage.getItem('seeded')) {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
        sessionStorage.setItem('seeded', '1');
      }
    },
    languages,
    storage,
  );
  const response = await page.goto(origin + address, { waitUntil: 'networkidle0' });
  assert(response.status() === status, `${address} answered ${response.status()}, expected ${status}`);
  if (js) await page.evaluate(() => document.fonts.ready);

  const finish = async () => {
    const cookies = await context.cookies();
    if (cookies.length) trouble.push(`cookies set: ${cookies.map((c) => c.name).join(', ')}`);
    if (js) {
      const keys = await page.evaluate(() => Object.keys(localStorage));
      const unexpected = keys.filter((k) => !['dod-lang', 'dod-theme'].includes(k));
      if (unexpected.length) trouble.push(`unexpected storage: ${unexpected.join(', ')}`);
    }
    await context.close();
    assert(!trouble.length, trouble.join('\n'));
  };
  return { page, finish };
}

async function axe(page) {
  await page.evaluate(AXE);
  const violations = await page.evaluate(async (tags) => {
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')}: ${n.failureSummary.split('\n').slice(1).join(' ').trim()}`),
    }));
  }, WCAG);
  assert(
    !violations.length,
    violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.join('\n  ')}`).join('\n'),
  );
}

// With JavaScript off, axe is still injected through the DevTools protocol,
// which the page's own setting doesn't block; run it from a second page that
// shares nothing but the HTML.
async function axeWithoutScripts(address) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport(WIDE);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  // Load the page as it is without scripts: no "js" class, no forward.
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.resourceType() === 'script' ? r.abort() : r.continue()));
  await page.goto(origin + address, { waitUntil: 'networkidle0' });
  const hasJsClass = await page.evaluate(() => document.documentElement.classList.contains('js'));
  assert(!hasJsClass, 'the page was marked as having JavaScript');
  await axe(page);
  await context.close();
}

// ------------------------------------------------------------ 1. axe

console.log(`Accessibility (axe, WCAG 2.2 AA), ${pages.length} pages and the 404 page:`);
const variants = [
  { name: 'day', options: {} },
  { name: 'night', options: { dark: true } },
  { name: 'phone', options: { viewport: PHONE } },
  { name: 'phone, night', options: { viewport: PHONE, dark: true } },
];
const checks = [];
for (const address of [...pages.filter((p) => p !== '/'), '/404-test']) {
  for (const variant of variants) {
    checks.push([`${address} (${variant.name})`, async () => {
      const { page, finish } = await open(address, { ...variant.options, status: address === '/404-test' ? 404 : 200 });
      await axe(page);
      await finish();
    }]);
  }
  checks.push([`${address} (no JavaScript)`, () => axeWithoutScripts(address)]);
}
checks.push(['/ (no JavaScript: both choices)', () => axeWithoutScripts('/')]);
for (const address of termPages) {
  for (const variant of [variants[0], variants[1], variants[2]]) {
    checks.push([`${address} in both languages (${variant.name})`, async () => {
      const { page, finish } = await open(address, variant.options);
      const button = await page.$('[data-entry="both"]');
      assert(button, 'no “both” button');
      await button.click();
      await axe(page);
      await finish();
    }]);
  }
}
for (const [address, query] of [['/de/', 'macht'], ['/en/', 'power']]) {
  for (const variant of [variants[0], variants[1]]) {
    checks.push([`${address} while searching (${variant.name})`, async () => {
      const { page, finish } = await open(address, variant.options);
      await page.type('#search-input', query);
      await page.waitForSelector('.results:not([hidden]) li');
      await axe(page);
      await finish();
    }]);
  }
}
await inParallel(checks);

// ---------------------------------------------------- 2. page rules

console.log('Every page:');
await step('the CSP meta tag matches the policy in lib/config.js', async () => {
  for (const address of pages) {
    const html = await (await fetch(origin + address)).text();
    const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert(meta, `${address} has no CSP meta tag`);
    const policy = meta[1].replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    assert(policy === cspString({ meta: true }), `${address}: ${policy}`);
    assert(!/<script(?![^>]*\ssrc=)[^>]*>/.test(html), `${address} has an inline script`);
    assert(!/\sstyle="/.test(html), `${address} has an inline style`);
    assert(!/\son[a-z]+="/.test(html), `${address} has an inline event handler`);
  }
});
await step('head.js runs before the page is drawn (no flash of the wrong theme)', async () => {
  for (const address of pages) {
    const html = await (await fetch(origin + address)).text();
    const head = html.slice(0, html.indexOf('</head>'));
    const script = head.match(/<script src="\/assets\/js\/head\.js[^"]*"([^>]*)>/);
    assert(script, `${address}: head.js is not in the head`);
    assert(!/\b(defer|async)\b/.test(script[1]), `${address}: head.js must not be deferred`);
    assert(head.indexOf('head.js') < head.indexOf('site.css'), `${address}: head.js must come before the stylesheet`);
  }
});

// ------------------------------------------------------- 3. behaviour

console.log('Behaviour:');

await step('search: “aufklarung”, “Aufklaerung” and “Aufklärung” all find Aufklärung first', async () => {
  for (const query of ['aufklarung', 'Aufklaerung', 'Aufklärung', 'AUFKLÄRUNG']) {
    const { page, finish } = await open('/de/');
    await page.type('#search-input', query);
    await page.waitForSelector('.results:not([hidden]) li');
    const first = await page.$eval('.results li', (li) => li.dataset.term);
    assert(first === 'aufklaerung', `“${query}” found ${first} first`);
    await page.waitForFunction(() => document.querySelector('.results-status').textContent !== '');
    const status = await page.$eval('.results-status', (el) => el.textContent);
    assert(/Treffer/.test(status), `status says “${status}”`);
    await finish();
  }
});

await step('search: text matches count, and the English index searches the English texts', async () => {
  const { page, finish } = await open('/en/');
  await page.type('#search-input', 'enlightenment');
  await page.waitForSelector('.results:not([hidden]) li');
  const terms = await page.$$eval('.results li', (lis) => lis.map((li) => li.dataset.term));
  assert(terms[0] === 'aufklaerung', `found ${terms.join(', ')}`);
  await page.click('#search-input', { count: 3 });
  await page.keyboard.press('Backspace');
  await page.waitForSelector('.results[hidden]');
  const hidden = await page.$$eval('.groups li[hidden]', (lis) => lis.length);
  assert(hidden === 0, 'clearing the search did not bring the index back');
  await finish();
});

await step('filters: ?art=eigene shows only own entries and can be changed', async () => {
  const { page, finish } = await open('/de/?art=eigene');
  const visible = () => page.$$eval('.groups li:not([hidden])', (lis) => lis.filter((li) => li.offsetParent).map((li) => li.dataset.kind));
  const kinds = await visible();
  assert(kinds.length > 0 && kinds.every((k) => k === 'own'), `visible kinds: ${kinds.join(', ')}`);
  const pressed = await page.$eval('[data-filter="kind"][aria-pressed="true"]', (b) => b.dataset.param);
  assert(pressed === 'eigene', `pressed: ${pressed}`);
  await page.click('[data-filter="kind"][data-value="objection"]');
  const none = await visible();
  assert(none.length === 0, `an objection filter shows ${none.join(', ')}`);
  assert(new URL(page.url()).searchParams.get('art') === 'einwand', `address is ${page.url()}`);
  const off = await page.$$eval('.az a', (as) => as.every((a) => a.getAttribute('aria-disabled') === 'true' && !a.hasAttribute('href')));
  assert(off, 'letters without entries are still links');
  await page.waitForFunction(() => document.querySelector('.results-status').textContent === 'Keine Treffer');
  await page.click('[data-filter="kind"][data-value=""]');
  assert((await visible()).length === termPages.length / 2, '“Alle” does not show every entry');
  assert(!new URL(page.url()).searchParams.has('art'), `address is ${page.url()}`);
  await finish();
});

await step('filters: language filter on the English index', async () => {
  const { page, finish } = await open('/en/?language=de');
  const langs = await page.$$eval('.groups li:not([hidden])', (lis) => lis.map((li) => li.dataset.langs));
  assert(langs.length && langs.every((l) => l.split(' ').includes('de')), langs.join(' | '));
  await finish();
});

await step('entry switch: DE · EN · beide', async () => {
  const { page, finish } = await open('/de/aufklaerung');
  const shown = (lang) =>
    page.$$eval(`.entry [data-for="${lang}"]`, (els) => els.some((el) => el.getClientRects().length > 0));
  assert((await shown('de')) && !(await shown('en')), 'the German page should show German only');
  await page.click('[data-entry="en"]');
  assert(!(await shown('de')) && (await shown('en')), '“EN” should show English only');
  assert((await page.$eval('[data-entry="en"]', (b) => b.getAttribute('aria-pressed'))) === 'true', 'EN not pressed');
  await page.click('[data-entry="both"]');
  assert((await shown('de')) && (await shown('en')), '“beide” should show both');
  const columns = await page.$$eval('.entry .section .text-col', (cols) =>
    cols.slice(0, 1).map((c) => getComputedStyle(c).gridTemplateColumns.split(' ').length),
  );
  assert(columns[0] === 2, `both languages should stand side by side on a wide screen (${columns})`);
  const pressed = await page.$$eval('[data-entry][aria-pressed="true"]', (bs) => bs.map((b) => b.dataset.entry));
  assert(pressed.join() === 'both', `pressed: ${pressed}`);
  await finish();
});

await step('entry switch without JavaScript: a link to the other language', async () => {
  const { page, finish } = await open('/de/aufklaerung', { js: false });
  const link = await page.$eval('.entry-switch.no-js a', (a) => a.getAttribute('href'));
  assert(link === '/en/enlightenment', `links to ${link}`);
  const buttons = await page.$$eval('.entry-switch.js-only', (els) => els.every((el) => getComputedStyle(el).display === 'none'));
  assert(buttons, 'the buttons are shown without JavaScript');
  await finish();
});

await step('day / night: follows the system, the button overrides it and is remembered', async () => {
  const { page, finish } = await open('/de/macht');
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const day = await background();
  assert((await page.$eval('.theme-label', (el) => el.textContent)) === 'Nacht', 'by day the button should offer “Nacht”');
  await page.click('.theme-toggle');
  assert((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'no data-theme="dark"');
  assert((await background()) !== day, 'the colours did not change');
  assert((await page.evaluate(() => localStorage.getItem('dod-theme'))) === 'dark', 'not remembered');
  // On the next page the choice is applied before the first paint.
  await page.evaluateOnNewDocument(() => {
    document.addEventListener('DOMContentLoaded', () => {
      window.themeAtStart = document.documentElement.dataset.theme;
    });
  });
  await page.goto(`${origin}/de/`, { waitUntil: 'networkidle0' });
  assert((await page.evaluate(() => window.themeAtStart)) === 'dark', 'the theme was not set before the page was drawn');
  assert((await page.$eval('.theme-label', (el) => el.textContent)) === 'Tag', 'by night the button should offer “Tag”');
  await finish();
});

await step('night from the system, without a choice', async () => {
  const { page, finish } = await open('/en/', { dark: true });
  const label = await page.$eval('.theme-label', (el) => el.textContent);
  assert(label === 'Day', `the button says “${label}”`);
  assert(!(await page.evaluate(() => document.documentElement.dataset.theme)), 'a theme was set without a choice');
  await finish();
});

for (const [languages, expected] of [
  [['de-CH', 'de'], '/de/'],
  [['de'], '/de/'],
  [['fr-CH', 'de-CH', 'en'], '/de/'],
  [['en-GB'], '/en/'],
  [['fr-FR', 'it'], '/en/'],
]) {
  await step(`home address: browser ${languages.join(', ')} → ${expected}`, async () => {
    const { page, finish } = await open('/', { languages });
    assert(new URL(page.url()).pathname === expected, `ended at ${page.url()}`);
    await finish();
  });
}

await step('home address: a language chosen with DE · EN wins over the browser', async () => {
  const { page, finish } = await open('/de/aufklaerung', { languages: ['de-CH'] });
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('.langs a[data-set-lang="en"]')]);
  assert(new URL(page.url()).pathname === '/en/enlightenment', `switched to ${page.url()}`);
  assert((await page.evaluate(() => localStorage.getItem('dod-lang'))) === 'en', 'the choice was not stored');
  await page.goto(`${origin}/`, { waitUntil: 'networkidle0' });
  assert(new URL(page.url()).pathname === '/en/', `the home address went to ${page.url()}`);
  await finish();
});

await step('home address without JavaScript: both choices, no forward', async () => {
  const { page, finish } = await open('/', { js: false });
  const links = await page.$$eval('.choices a', (as) => as.map((a) => a.getAttribute('href')));
  assert(links.join() === '/de/,/en/', links.join());
  await finish();
});

await step('citation: the copy button copies the reference', async () => {
  const context = browser.defaultBrowserContext();
  await context.overridePermissions(origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  const { page, finish } = await open('/de/macht');
  await page.bringToFront();
  const expected = await page.$eval('.citation .cite-ref', (el) => el.textContent.trim());
  await page.click('.citation [data-copy]');
  await page.waitForFunction(() => document.querySelector('.citation [data-copy]').textContent === 'Kopiert');
  const copied = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  if (copied !== null) assert(copied === expected, `copied “${copied}”`);
  await finish();
});

await step('citation without JavaScript: the reference and BibTeX are there', async () => {
  const { page, finish } = await open('/en/power', { js: false });
  const text = await page.$eval('.citation .cite-ref', (el) => el.textContent);
  assert(/Dätwyler, Mike/.test(text) && /CC BY 4\.0/.test(text), text);
  const bibtex = await page.$eval('details.bibtex', (el) => el.textContent);
  assert(/@misc\{/.test(bibtex), bibtex);
  await finish();
});

await step('the 404 page answers 404, in both languages, and is not indexed', async () => {
  const { page, finish } = await open('/gibt-es-nicht', { status: 404 });
  const langs = await page.$$eval('main [lang]', (els) => [...new Set(els.map((el) => el.lang.slice(0, 2)))]);
  assert(langs.includes('de') && langs.includes('en'), `languages: ${langs}`);
  const robots = await page.$eval('meta[name="robots"]', (m) => m.content).catch(() => '');
  assert(/noindex/.test(robots), `robots: ${robots}`);
  await finish();
});

await step('print: A4 without navigation, buttons or search', async () => {
  const { page, finish } = await open('/de/aufklaerung');
  await page.emulateMediaType('print');
  const printed = await page.$$eval('.site-nav, .theme-toggle, [data-copy], .entry-switch, .paging', (els) =>
    els.filter((el) => el.getClientRects().length > 0).map((el) => el.className || el.tagName),
  );
  assert(!printed.length, `still printed: ${printed.join(', ')}`);
  const head = await page.$eval('.print-head', (el) => el.getClientRects().length > 0);
  assert(head, 'the print head line is missing');
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
  assert(pdf.length > 10_000, 'the PDF is empty');
  await finish();
});

await browser.close();
close();

if (failures.length) {
  console.log(`Browser check failed: ${failures.length} of ${failures.length + passed} checks.`);
  process.exit(1);
}
console.log(`Browser check passed: ${passed} checks.`);
