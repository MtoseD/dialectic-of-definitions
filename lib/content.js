// Reads terms/*/de.md and en.md and pages/*/de.md and en.md, checks them,
// works out the kind of each entry and renders its Markdown.
//
// Every problem is collected with its file and line, so one run reports all
// of them. Errors stop the build; warnings are shown and the build carries on.

import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import { LANGS, ui, other } from './i18n.js';
import { SITE } from './config.js';
import { slugify, SLUG_PATTERN, htmlToText, truncate } from './text.js';
import { createMarkdown, QUOTE_MARKS } from './markdown.js';

export const SECTION_HEADINGS = {
  de: { thesis: 'These', antithesis: 'Antithese', synthesis: 'Synthese', why: 'Warum diese' },
  en: { thesis: 'Thesis', antithesis: 'Antithesis', synthesis: 'Synthesis', why: 'Why this one' },
};
export const SECTION_ORDER = ['thesis', 'antithesis', 'synthesis', 'why'];

const LANGUAGE_NAME = { de: 'German', en: 'English' };
const PARAPHRASE = /^(?:sinngemäss|sinngemäß|in substance)\s*:\s*/i;
const SOURCE_LINE = /^(?:—|–|--)\s*(.*)$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// The kind follows from the sections that contain text.
export function kindOf({ thesis, antithesis, synthesis }) {
  if (thesis && antithesis && synthesis) return 'dialectical';
  if (thesis && antithesis) return 'objection';
  if (thesis && synthesis) return 'extended';
  if (thesis) return 'adopted';
  if (synthesis && !antithesis) return 'own';
  return null;
}

class Problems {
  constructor(root) {
    this.root = root;
    this.list = [];
  }
  add(level, file, line, message) {
    this.list.push({ level, file: path.relative(this.root, file) || file, line, message });
  }
  error(file, line, message) {
    this.add('error', file, line, message);
  }
  warn(file, line, message) {
    this.add('warning', file, line, message);
  }
  get errors() {
    return this.list.filter((p) => p.level === 'error');
  }
  get warnings() {
    return this.list.filter((p) => p.level === 'warning');
  }
}

const headingList = (lang) =>
  SECTION_ORDER.map((key) => `## ${SECTION_HEADINGS[lang][key]}`).join(', ');

function headingKey(name, lang) {
  const wanted = name.trim().replace(/\s+/g, ' ').toLowerCase();
  return SECTION_ORDER.find((key) => SECTION_HEADINGS[lang][key].toLowerCase() === wanted) ?? null;
}

function validDate(text) {
  const m = text.match(DATE);
  if (!m) return false;
  const [y, mo, d] = m.slice(1).map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

// ---------------------------------------------------------------------------
// Reading one file

// Splits a file into front matter and body lines, keeping line numbers.
function readFile(file, problems) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = raw.split('\n');
  if (lines[0].trim() !== '---') {
    problems.error(file, 1, 'The file must start with a line “---”, then the fields (title, date …), then another “---”.');
    return null;
  }
  const close = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
  if (close < 0) {
    problems.error(file, 1, 'The fields at the top have no closing “---” line.');
    return null;
  }
  let data;
  try {
    data = yaml.load(lines.slice(1, close).join('\n'), { schema: yaml.CORE_SCHEMA }) ?? {};
  } catch (error) {
    const line = error.mark ? error.mark.line + 2 : 2;
    problems.error(file, line, `The fields at the top cannot be read: ${error.reason || error.message}.`);
    return null;
  }
  if (typeof data !== 'object' || Array.isArray(data)) {
    problems.error(file, 2, 'The top of the file must hold fields such as “title: Aufklärung”.');
    return null;
  }
  const fieldLine = (key) => {
    const i = lines.slice(1, close).findIndex((line) => line.startsWith(`${key}:`));
    return i < 0 ? 2 : i + 2;
  };

  // HTML comments are notes for the author: drop them, keep the line count.
  let body = lines.slice(close + 1).join('\n');
  body = body.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, ''));
  const open = body.indexOf('<!--');
  if (open >= 0) {
    const line = close + 2 + body.slice(0, open).split('\n').length - 1;
    problems.error(file, line, 'A comment “<!--” is never closed with “-->”.');
    body = body.slice(0, open);
  }
  const bodyLines = body.split('\n').map((text, i) => ({ text, line: close + 2 + i }));
  return { data, fieldLine, bodyLines };
}

function checkFields(file, lang, parsed, problems, { allowed, slugAllowed }) {
  const { data, fieldLine } = parsed;
  const fields = { title: null, date: null, slug: null, see: [] };
  for (const key of Object.keys(data)) {
    if (allowed.includes(key)) continue;
    if (key === 'slug' && !slugAllowed) {
      problems.error(file, fieldLine(key), '“slug” belongs in en.md only: the German address is always the folder name.');
    } else {
      problems.error(file, fieldLine(key), `Unknown field “${key}”. Allowed: ${allowed.join(', ')}.`);
    }
  }

  const title = data.title == null ? '' : String(data.title).trim();
  if (!title) problems.error(file, fieldLine('title'), '“title” is missing: the term in this language.');
  else fields.title = title;

  if (allowed.includes('date')) {
    const date = data.date == null ? '' : String(data.date).trim();
    if (!date) problems.error(file, fieldLine('date'), '“date” is missing: the version date, such as 2026-12-21.');
    else if (!validDate(date)) problems.error(file, fieldLine('date'), `“date” must be a date such as 2026-12-21, not “${date}”.`);
    else fields.date = date;
  }

  if (data.slug != null && slugAllowed) {
    const slug = String(data.slug).trim();
    if (!SLUG_PATTERN.test(slug)) {
      problems.error(file, fieldLine('slug'), `“slug” must be lowercase letters, digits and hyphens, such as “enlightenment”, not “${slug}”.`);
    } else fields.slug = slug;
  }

  if (data.see != null && allowed.includes('see')) {
    const list = Array.isArray(data.see) ? data.see : String(data.see).split(',');
    fields.see = list.map((item) => String(item ?? '').trim()).filter(Boolean);
    fields.seeLine = fieldLine('see');
  }
  return fields;
}

// Groups body lines under their ## headings.
function splitSections(file, lang, bodyLines, problems) {
  const sections = {};
  let current = null;
  let fence = false;
  let reportedLoose = false;
  for (const { text, line } of bodyLines) {
    if (/^\s{0,3}(```|~~~)/.test(text)) fence = !fence;
    const heading = !fence && text.match(/^\s{0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/);
    if (heading) {
      const name = (heading[2] ?? '').trim();
      const key = heading[1].length === 2 ? headingKey(name, lang) : null;
      if (key) {
        if (sections[key]) problems.error(file, line, `The section “## ${name}” appears twice.`);
        current = sections[key] = { key, name, line, lines: [] };
        continue;
      }
      const otherKey = heading[1].length === 2 ? headingKey(name, other(lang)) : null;
      if (otherKey) {
        problems.error(file, line, `“## ${name}” is the ${LANGUAGE_NAME[other(lang)]} heading; in ${lang}.md write “## ${SECTION_HEADINGS[lang][otherKey]}”.`);
      } else {
        problems.error(file, line, `Unknown heading “${text.trim()}”. Allowed in ${lang}.md: ${headingList(lang)}.`);
      }
      current = { ignored: true, lines: [] };
      continue;
    }
    if (current) current.lines.push({ text, line });
    else if (text.trim() && !reportedLoose) {
      problems.error(file, line, `Text before the first section. Start with a heading such as “## ${SECTION_HEADINGS[lang].thesis}”.`);
      reportedLoose = true;
    }
  }
  for (const key of Object.keys(sections)) {
    // A heading without text counts as missing, so templates can keep all four.
    if (!sections[key].lines.some((l) => l.text.trim())) delete sections[key];
  }
  return sections;
}

function trimBlank(lines) {
  const out = [...lines];
  while (out.length && !out[0].text.trim()) out.shift();
  while (out.length && !out.at(-1).text.trim()) out.pop();
  return out;
}

// One quotation block per existing definition; its last line is the source.
function parseQuotes(file, lang, section, problems) {
  const quotes = [];
  const thesis = SECTION_HEADINGS[lang].thesis;
  let block = null;
  const flush = () => {
    if (!block) return;
    const lines = trimBlank(block.lines);
    block = null;
    if (!lines.length) return;
    const last = lines.at(-1);
    const source = last.text.trim().match(SOURCE_LINE);
    if (!source || !source[1].trim()) {
      problems.error(file, lines[0].line, 'This quotation has no source. Its last line must start with “> — ” or “> -- ”, followed by author, work and year.');
      return;
    }
    const textLines = lines.slice(0, -1);
    const inner = textLines.find((l) => SOURCE_LINE.test(l.text.trim()));
    if (inner) {
      problems.error(file, inner.line, 'Two quotations need an empty line between them, without “>”.');
      return;
    }
    for (const l of lines) {
      if (l.text.includes('[[')) {
        problems.error(file, l.line, 'Links to other entries ([[…]]) are not allowed inside quotations; put them in your own text.');
      }
    }
    let text = textLines.map((l) => l.text).join('\n').trim();
    if (!text) {
      problems.error(file, last.line, 'This quotation has a source but no text.');
      return;
    }
    const marker = text.match(PARAPHRASE);
    if (marker) text = text.slice(marker[0].length);
    quotes.push({ line: lines[0].line, text, paraphrase: Boolean(marker), source: source[1].trim() });
  };

  for (const { text, line } of section.lines) {
    if (/^\s{0,3}>/.test(text)) {
      block ??= { lines: [] };
      block.lines.push({ text: text.replace(/^\s{0,3}>\s?/, ''), line });
    } else if (!text.trim()) {
      flush();
    } else {
      flush();
      if (SOURCE_LINE.test(text.trim())) {
        problems.error(file, line, 'The source line belongs to the quotation: start it with “>” as well.');
      } else {
        problems.error(file, line, `Under “## ${thesis}” only quotations are allowed, each line starting with “>”. Your own text belongs in the other sections.`);
      }
    }
  }
  flush();
  return quotes;
}

// [[folder]] links must point to an existing term.
function checkWikiLinks(file, lines, folders, problems) {
  for (const { text, line } of lines) {
    for (const match of text.matchAll(/\[\[([^[\]\n]*)\]\]/g)) {
      const target = match[1].split('|')[0].trim();
      if (folders.has(target)) continue;
      const guess = slugify(target);
      const hint = folders.has(guess) && guess !== target ? ` Did you mean [[${guess}]]? Links use the folder name.` : '';
      problems.error(file, line, `[[${match[1]}]] links to a term that doesn’t exist: there is no folder terms/${target}.${hint}`);
    }
    const unclosed = text.replace(/\[\[[^[\]\n]*\]\]/g, '');
    if (unclosed.includes('[[')) problems.error(file, line, 'A link “[[” is never closed with “]]”.');
  }
}

function parseTermFile(file, lang, problems) {
  const parsed = readFile(file, problems);
  if (!parsed) return null;
  const fields = checkFields(file, lang, parsed, problems, {
    allowed: lang === 'en' ? ['title', 'date', 'slug', 'see'] : ['title', 'date', 'see'],
    slugAllowed: lang === 'en',
  });
  const sections = splitSections(file, lang, parsed.bodyLines, problems);
  const quotes = sections.thesis ? parseQuotes(file, lang, sections.thesis, problems) : [];
  const has = Object.fromEntries(SECTION_ORDER.map((key) => [key, Boolean(sections[key])]));
  const h = SECTION_HEADINGS[lang];

  let kind = null;
  if (has.antithesis && !has.thesis) {
    problems.error(file, sections.antithesis.line, `An “## ${h.antithesis}” needs a “## ${h.thesis}”: add the existing definition it objects to.`);
  } else if (!has.thesis && !has.synthesis) {
    problems.error(file, parsed.bodyLines[0]?.line ?? 1, `There is no text under “## ${h.thesis}” or “## ${h.synthesis}” yet, so this is not an entry. If there is no ${lang === 'en' ? 'English' : 'German'} text yet, delete this file.`);
  } else {
    kind = kindOf(has);
    if (has.why && kind !== 'adopted') {
      problems.error(file, sections.why.line, `“## ${h.why}” is only for adopted entries, which have a “## ${h.thesis}” and nothing else.`);
    }
  }

  if (lang === 'de') {
    // Swiss Standard German writes ss; quotations keep their spelling.
    const own = ['antithesis', 'synthesis', 'why'].flatMap((key) => sections[key]?.lines ?? []);
    if (fields.title?.includes('ß')) problems.warn(file, parsed.fieldLine('title'), 'ß in the title: Swiss Standard German writes ss.');
    for (const { text, line } of own) {
      if (text.includes('ß')) problems.warn(file, line, 'ß outside a quotation: Swiss Standard German writes ss.');
    }
  }

  return { lang, file, ...fields, sections, quotes, has, kind };
}

function parsePageFile(file, lang, problems) {
  const parsed = readFile(file, problems);
  if (!parsed) return null;
  const fields = checkFields(file, lang, parsed, problems, { allowed: ['title'], slugAllowed: false });
  return { lang, file, title: fields.title, lines: parsed.bodyLines };
}

// ---------------------------------------------------------------------------
// Rendering

function authorsOf(source) {
  const plain = source
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .trim();
  const colon = plain.indexOf(':');
  const comma = plain.indexOf(',');
  const head = colon > 0 ? plain.slice(0, colon) : comma > 0 ? plain.slice(0, comma) : plain;
  return head
    .replace(/\s*\(.*$/, '')
    .split(/\s*(?:,|&|\bund\b|\band\b)\s*/)
    .map((name) => name.trim())
    .filter(Boolean);
}

function renderQuote(quote, lang, md) {
  let html;
  if (quote.paraphrase) {
    html = md.render(lang, quote.text).replace(/^<p>/, `<p><span class="paraphrase">${ui[lang].paraphrase}:</span> `);
  } else if (/^[«»"“”„‹›‘’]/.test(quote.text)) {
    html = md.render(lang, quote.text);
  } else {
    const { open, close } = QUOTE_MARKS[lang];
    html = md
      .render(lang, quote.text, {}, { inner: true })
      .replace(/^<p>/, `<p>${open}`)
      .replace(/<\/p>\n?$/, `${close}</p>\n`);
  }
  return {
    html,
    source: md.renderInline(lang, quote.source),
    paraphrase: quote.paraphrase,
    authors: authorsOf(quote.source),
  };
}

const sectionText = (section) => trimBlank(section.lines).map((l) => l.text).join('\n');

function renderTerm(text, md) {
  const { lang } = text;
  const rendered = { thesis: text.quotes.map((q) => renderQuote(q, lang, md)) };
  for (const key of ['antithesis', 'synthesis', 'why']) {
    rendered[key] = text.sections[key] ? md.render(lang, sectionText(text.sections[key])) : null;
  }
  const quoteText = rendered.thesis.map((q) => `${htmlToText(q.html)} ${htmlToText(q.source)}`);
  const plain = [quoteText.join(' '), ...['antithesis', 'synthesis', 'why'].map((k) => htmlToText(rendered[k] ?? ''))]
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  const lead = rendered.synthesis ?? rendered.antithesis ?? rendered.thesis[0]?.html ?? '';
  return { ...rendered, plain, description: truncate(htmlToText(lead)) };
}

// ---------------------------------------------------------------------------
// Loading everything

// `pages: false` reads only the terms, for tests.
export function loadContent(root, { pages: withPages = true } = {}) {
  const problems = new Problems(root);
  const termsDir = path.join(root, 'terms');
  const terms = [];

  const entries = fs.existsSync(termsDir) ? fs.readdirSync(termsDir, { withFileTypes: true }) : [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const folder = entry.name;
    const dir = path.join(termsDir, folder);
    if (!SLUG_PATTERN.test(folder)) {
      problems.error(dir, null, `The folder name “${folder}” must be lowercase letters, digits and hyphens, with ä → ae, ö → oe, ü → ue: for example “${slugify(folder)}”.`);
      continue;
    }
    const files = fs.readdirSync(dir).filter((name) => !name.startsWith('.'));
    for (const name of files) {
      if (name !== 'de.md' && name !== 'en.md') {
        problems.error(path.join(dir, name), null, `Unexpected file “${name}”: a term folder holds only de.md and en.md.`);
      }
    }
    const texts = {};
    for (const lang of LANGS) {
      if (files.includes(`${lang}.md`)) texts[lang] = parseTermFile(path.join(dir, `${lang}.md`), lang, problems);
    }
    if (!files.includes('de.md') && !files.includes('en.md')) {
      problems.error(dir, null, 'This folder has neither de.md nor en.md.');
      continue;
    }
    terms.push({ folder, dir, texts });
  }

  const folders = new Set(terms.map((t) => t.folder));
  const byFolder = new Map(terms.map((t) => [t.folder, t]));

  // Addresses: German from the folder, English from the title or `slug`.
  for (const term of terms) {
    const en = term.texts.en;
    term.slugs = {
      de: term.folder,
      en: en ? en.slug || slugify(en.title ?? '') || term.folder : term.folder,
    };
  }
  for (const lang of LANGS) {
    const reserved = new Set(['index', SITE.methodSlug[lang]]);
    const seen = new Map();
    for (const term of terms) {
      const slug = term.slugs[lang];
      const file = term.texts[lang]?.file ?? term.dir;
      const fix = lang === 'en' && term.texts.en ? 'Set a different “slug” in en.md.' : 'Rename the folder.';
      if (reserved.has(slug)) {
        problems.error(file, null, `The address /${lang}/${slug} is used by the site itself. ${fix}`);
      } else if (seen.has(slug)) {
        problems.error(file, null, `The address /${lang}/${slug} is already taken by terms/${seen.get(slug)}. ${fix}`);
      } else seen.set(slug, term.folder);
    }
  }

  // Links: `see` and [[…]] must point to existing folders.
  for (const term of terms) {
    const see = [];
    for (const text of Object.values(term.texts)) {
      if (!text) continue;
      for (const target of text.see) {
        if (!folders.has(target)) {
          problems.error(text.file, text.seeLine, `“see” names “${target}”, but there is no folder terms/${target}.`);
        } else if (target !== term.folder && !see.includes(target)) see.push(target);
      }
      const own = ['antithesis', 'synthesis', 'why'].flatMap((key) => text.sections[key]?.lines ?? []);
      checkWikiLinks(text.file, own, folders, problems);
    }
    term.see = see;
  }

  const md = createMarkdown((folder, label, env) => {
    const target = byFolder.get(folder);
    if (!target) return null;
    const lang = env.lang;
    const own = target.texts[lang]?.title;
    const fallback = target.texts[other(lang)]?.title;
    return {
      href: `/${lang}/${target.slugs[lang]}`,
      text: label || own || fallback || folder,
      lang: !label && !own && fallback ? ui[other(lang)].htmlLang : null,
    };
  });

  // Render only when the files are sound; otherwise the errors say enough.
  if (!problems.errors.length) {
    for (const term of terms) {
      for (const text of Object.values(term.texts)) Object.assign(text, { rendered: renderTerm(text, md) });
    }
  }

  const pages = {};
  for (const name of withPages ? ['method', '404'] : []) {
    pages[name] = {};
    for (const lang of LANGS) {
      const file = path.join(root, 'pages', name, `${lang}.md`);
      if (!fs.existsSync(file)) {
        problems.error(file, null, `The ${name} page is missing its ${LANGUAGE_NAME[lang]} file.`);
        continue;
      }
      const page = parsePageFile(file, lang, problems);
      if (!page) continue;
      checkWikiLinks(file, page.lines, folders, problems);
      const source = page.lines.map((l) => l.text).join('\n');
      page.html = md.render(lang, source);
      page.description = truncate(htmlToText(md.render(lang, source.trim().split(/\n\s*\n/).find((p) => !p.trim().startsWith('#')) ?? '')));
      pages[name][lang] = page;
    }
  }

  return { terms, pages, problems };
}
