// The content rules of the brief: the five kinds, the checks that stop the
// build, typography and links. Each test writes a small terms/ folder into a
// temporary directory and loads it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadContent } from '../lib/content.js';
import { buildSite } from '../lib/site.js';
import { slugify, searchNormalize, truncate } from '../lib/text.js';

const REPO = path.resolve(import.meta.dirname, '..');

function fixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dod-'));
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return root;
}

const de = (title, body, extra = '') => `---\ntitle: ${title}\ndate: 2026-12-20\n${extra}---\n\n${body}\n`;
const en = de;
const quote = (text = 'Text.', source = '-- Immanuel Kant: Werk (1784)') => `> ${text}\n> ${source}\n`;

function load(files, options = { pages: false }) {
  return loadContent(fixture(files), options);
}
// The pages buildSite needs, without links, so a fixture needs no other terms.
const PAGES = {
  'pages/method/de.md': '---\ntitle: Methode\n---\n\nText.\n',
  'pages/method/en.md': '---\ntitle: Method\n---\n\nText.\n',
  'pages/404/de.md': '---\ntitle: Nicht gefunden\n---\n\nText.\n',
  'pages/404/en.md': '---\ntitle: Not found\n---\n\nText.\n',
};

const errors = (result) => result.problems.errors.map((p) => p.message);
const warnings = (result) => result.problems.warnings.map((p) => p.message);
const kindOfTerm = (result, folder, lang = 'de') => result.terms.find((t) => t.folder === folder).texts[lang].kind;

test('the kind follows from the sections', () => {
  const result = load({
    'terms/a/de.md': de('A', `## These\n\n${quote()}`),
    'terms/b/de.md': de('B', `## These\n\n${quote()}\n## Antithese\n\nEinwand.`),
    'terms/c/de.md': de('C', `## These\n\n${quote()}\n## Antithese\n\nEinwand.\n\n## Synthese\n\nMeine.`),
    'terms/d/de.md': de('D', `## These\n\n${quote()}\n## Synthese\n\nMeine.`),
    'terms/e/de.md': de('E', '## Synthese\n\nMeine.'),
    'terms/f/de.md': de('F', `## These\n\n${quote()}\n## Warum diese\n\nKurz und genau.`),
  });
  assert.deepEqual(errors(result), []);
  assert.equal(kindOfTerm(result, 'a'), 'adopted');
  assert.equal(kindOfTerm(result, 'b'), 'objection');
  assert.equal(kindOfTerm(result, 'c'), 'dialectical');
  assert.equal(kindOfTerm(result, 'd'), 'extended');
  assert.equal(kindOfTerm(result, 'e'), 'own');
  assert.equal(kindOfTerm(result, 'f'), 'adopted');
});

test('each language has its own kind, and empty headings count as missing', () => {
  const result = load({
    'terms/a/de.md': de('A', `## These\n\n${quote()}\n## Antithese\n\nEinwand.\n\n## Synthese\n\nMeine.`),
    'terms/a/en.md': en('A', `## Thesis\n\n${quote()}\n## Antithesis\n\nObjection.\n\n## Synthesis\n\n<!-- later -->\n\n## Why this one\n`),
  });
  assert.deepEqual(errors(result), []);
  assert.equal(kindOfTerm(result, 'a', 'de'), 'dialectical');
  assert.equal(kindOfTerm(result, 'a', 'en'), 'objection');
});

test('broken files stop the build with a reason', () => {
  const cases = [
    [de('A', '## Antithese\n\nEinwand.'), /needs a “## These”/],
    [de('A', '## Warum diese\n\nNur das.'), /no text under “## These” or “## Synthese”/],
    [de('A', ''), /no text under “## These” or “## Synthese”/],
    [de('A', `## These\n\n${quote()}\n## Synthese\n\nX.\n\n## Warum diese\n\nY.`), /only for adopted entries/],
    [de('A', '## Definition\n\nX.'), /Unknown heading/],
    [de('A', '## Synthesis\n\nX.'), /is the English heading; in de.md write “## Synthese”/],
    [de('A', '### Synthese\n\nX.'), /Unknown heading/],
    [de('A', 'Lose.\n\n## Synthese\n\nX.'), /Text before the first section/],
    ['---\ndate: 2026-12-20\n---\n\n## Synthese\n\nX.', /“title” is missing/],
    ['---\ntitle: A\n---\n\n## Synthese\n\nX.', /“date” is missing/],
    ['---\ntitle: A\ndate: 2026-13-40\n---\n\n## Synthese\n\nX.', /“date” must be a date/],
    ['---\ntitle: A\ndate: 2026-12-20\nslug: a\n---\n\n## Synthese\n\nX.', /belongs in en.md only/],
    ['---\ntitle: A\ndate: 2026-12-20\ntitel: B\n---\n\n## Synthese\n\nX.', /Unknown field “titel”/],
    ['## Synthese\n\nX.', /must start with a line “---”/],
    [de('A', '## These\n\n> Ein Zitat ohne Quelle.\n'), /has no source/],
    [de('A', '## These\n\n> Zitat.\n-- Kant: Werk (1784)\n'), /source line belongs to the quotation/],
    [de('A', '## These\n\nEigener Text.\n'), /only quotations are allowed/],
    [de('A', '## These\n\n> Eins.\n> -- Kant: A (1)\n> Zwei.\n> -- Kant: B (2)\n'), /empty line between them/],
    [de('A', `## These\n\n${quote('Mit [[b]] darin.')}`), /not allowed inside quotations/],
    [de('A', '## Synthese\n\nSiehe [[fehlt]].'), /no folder terms\/fehlt/],
    [de('A', '## Synthese\n\nSiehe [[B]].'), /Did you mean \[\[b\]\]/],
    [de('A', '## Synthese\n\nX.', 'see: [fehlt]\n'), /“see” names “fehlt”/],
  ];
  for (const [text, pattern] of cases) {
    const result = load({ 'terms/a/de.md': text, 'terms/b/de.md': de('B', '## Synthese\n\nX.') });
    assert.ok(
      errors(result).some((message) => pattern.test(message)),
      `expected ${pattern} for:\n${text}\ngot: ${errors(result).join(' | ') || 'no error'}`,
    );
  }
});

test('problems carry the file and line', () => {
  const result = load({ 'terms/a/de.md': de('A', '## Synthese\n\nX.\n\n## Unsinn\n\nY.') });
  const [problem] = result.problems.errors;
  assert.equal(problem.file, path.join('terms', 'a', 'de.md'));
  assert.equal(problem.line, 10);
});

test('folder names, stray files and duplicate addresses are checked', () => {
  assert.match(errors(load({ 'terms/Aufklärung/de.md': de('A', '## Synthese\n\nX.') })).join(), /must be lowercase.*“aufklarung”|for example/);
  assert.match(errors(load({ 'terms/a/de.md': de('A', '## Synthese\n\nX.'), 'terms/a/notes.txt': 'x' })).join(), /Unexpected file “notes.txt”/);
  const twins = load({
    'terms/a/en.md': en('Power', '## Synthesis\n\nX.'),
    'terms/b/en.md': en('Power', '## Synthesis\n\nY.'),
  });
  assert.match(errors(twins).join(), /\/en\/power is already taken by terms\/a/);
  const kept = load({
    'terms/a/en.md': en('Power', '## Synthesis\n\nX.'),
    'terms/b/en.md': en('Power', '## Synthesis\n\nY.', 'slug: might\n'),
  });
  assert.deepEqual(errors(kept), []);
  assert.match(errors(load({ 'terms/methode/de.md': de('Methode', '## Synthese\n\nX.') })).join(), /used by the site itself/);
});

test('ß outside quotations is a warning, inside it is fine', () => {
  const result = load({
    'terms/a/de.md': de('A', `## These\n\n${quote('Das Maß aller Dinge.')}\n## Antithese\n\nDie Straße.`),
  });
  assert.deepEqual(errors(result), []);
  assert.equal(warnings(result).length, 1);
  assert.match(warnings(result)[0], /Swiss Standard German writes ss/);
});

test('typography: quotation marks, dashes and ellipses per language', () => {
  const result = load({
    'terms/a/de.md': de('A', `## These\n\n${quote('Er sagt "nein" -- und geht...')}\n> Sinngemäss: Ein "Kern".\n> -- Hannah Arendt: Macht und Gewalt (1970)\n\n## Antithese\n\nDas ist "falsch" -- (a), (b), (c) bleiben.\n\n## Synthese\n\nX.`),
    'terms/a/en.md': en('A', `## Thesis\n\n${quote('He says "no."')}\n## Synthesis\n\nIt's "right," she said -- really.`),
  });
  assert.deepEqual(errors(result), []);
  const { de: textDe, en: textEn } = result.terms[0].texts;
  assert.equal(textDe.rendered.thesis[0].html, '<p>«Er sagt ‹nein› – und geht…»</p>\n');
  assert.equal(textDe.rendered.thesis[1].html, '<p><span class="paraphrase">Sinngemäss:</span> Ein «Kern».</p>\n');
  assert.equal(textDe.rendered.thesis[1].paraphrase, true);
  assert.equal(textDe.rendered.thesis[0].source, 'Immanuel Kant: Werk (1784)');
  assert.equal(textDe.rendered.antithesis, '<p>Das ist «falsch» – (a), (b), (c) bleiben.</p>\n');
  assert.equal(textEn.rendered.thesis[0].html, '<p>“He says ‘no.’”</p>\n');
  assert.equal(textEn.rendered.synthesis, '<p>It’s “right,” she said – really.</p>\n');
});

test('a dash before punctuation stays on the line of the word before it', () => {
  const result = load({ 'terms/a/de.md': de('A', '## Synthese\n\nBildung, Zeit -- eine Öffentlichkeit --, einschliesslich.') });
  assert.equal(result.terms[0].texts.de.rendered.synthesis, '<p>Bildung, Zeit – eine Öffentlichkeit\u00a0–, einschliesslich.</p>\n');
});

test('[[links]] show the title in the file’s language and lead to that language', () => {
  const result = load({
    'terms/aufklaerung/de.md': de('Aufklärung', '## Synthese\n\nDie [[dialektik]], [[macht|Mächte]] und [[muendigkeit]].'),
    'terms/aufklaerung/en.md': en('Enlightenment', '## Synthesis\n\nThe [[dialektik|dialectic]] and [[muendigkeit]].'),
    'terms/dialektik/de.md': de('Dialektik', '## Synthese\n\nX.'),
    'terms/dialektik/en.md': en('Dialectic', '## Synthesis\n\nX.'),
    'terms/macht/de.md': de('Macht', '## Synthese\n\nX.'),
    'terms/muendigkeit/de.md': de('Mündigkeit', '## Synthese\n\nX.'),
  });
  assert.deepEqual(errors(result), []);
  const term = result.terms.find((t) => t.folder === 'aufklaerung');
  assert.equal(
    term.texts.de.rendered.synthesis,
    '<p>Die <a href="/de/dialektik">Dialektik</a>, <a href="/de/macht">Mächte</a> und <a href="/de/muendigkeit">Mündigkeit</a>.</p>\n',
  );
  assert.equal(
    term.texts.en.rendered.synthesis,
    '<p>The <a href="/en/dialectic">dialectic</a> and <a href="/en/muendigkeit" lang="de-CH">Mündigkeit</a>.</p>\n',
  );
});

test('links to sources send no referrer', () => {
  const result = load({ 'terms/a/de.md': de('A', `## These\n\n${quote('Text.', '-- Kant: [Werk](https://example.org/werk) (1784)')}`) });
  assert.match(result.terms[0].texts.de.rendered.thesis[0].source, /<a href="https:\/\/example.org\/werk" rel="noreferrer">Werk<\/a>/);
});

test('an adopted entry names its source first in the citation', () => {
  const root = fixture({
    'terms/unmuendigkeit/de.md': de('Unmündigkeit', `## These\n\n${quote('Unmündigkeit ist das Unvermögen …')}\n## Warum diese\n\nKurz und genau.`),
    ...PAGES,
    'terms/staat/de.md': de('Staat', `## These\n\n${quote('Eins.', '-- Max Weber: Politik als Beruf (1919)')}\n${quote('Zwei.', '-- Georg Jellinek: Allgemeine Staatslehre (1900)')}\n## Antithese\n\nEinwand.`),
  });
  const site = buildSite(root);
  const page = site.termPages.find((p) => p.path === '/de/unmuendigkeit');
  const [citation] = page.citations;
  assert.equal(citation.source, 'Die Definition stammt von Immanuel Kant – bitte diese Quelle nennen.');
  assert.equal(citation.prefix, 'Meine Begründung:');
  assert.equal(
    citation.text,
    'Dätwyler, Mike: «Unmündigkeit». In: Dialektik der Definitionen. Fassung vom 20. Dezember 2026. https://dialectic-of-definitions.com/de/unmuendigkeit. Lizenz: CC BY 4.0.',
  );
  assert.equal(page.rows[0].labels[0].text, 'Übernommen');
  assert.equal(page.only, 'nur Deutsch');
  const english = site.termPages.find((p) => p.path === '/en/unmuendigkeit');
  assert.equal(english.only, 'only German');
  const home = site.homePages.find((p) => p.lang === 'de');
  const kinds = Object.fromEntries(home.groups.flatMap((g) => g.items).map((i) => [i.folder, i.kindLabel]));
  assert.deepEqual(kinds, { staat: 'Einwand', unmuendigkeit: 'übernommen' });
});

test('the index files Ä under A and sorts in each language’s order', () => {
  const root = fixture({
    'terms/aerger/de.md': de('Ärger', '## Synthese\n\nX.'),
    'terms/zorn/de.md': de('Zorn', '## Synthese\n\nX.'),
    'terms/zorn/en.md': en('Anger', '## Synthesis\n\nX.'),
    'terms/anfang/de.md': de('Anfang', '## Synthese\n\nX.'),
    ...PAGES,
  });
  const site = buildSite(root);
  const order = (lang) => site.homePages.find((p) => p.lang === lang).groups.map((g) => `${g.letter}:${g.items.map((i) => i.title).join(',')}`);
  assert.deepEqual(order('de'), ['A:Anfang,Ärger', 'Z:Zorn']);
  assert.deepEqual(order('en'), ['A:Anfang,Anger,Ärger']);
});

test('the blank templates are not entries yet', () => {
  const template = fs.readFileSync(path.join(REPO, 'templates', 'de.md'), 'utf8');
  const result = load({ 'terms/neu/de.md': template });
  const messages = errors(result).join(' | ');
  assert.match(messages, /“title” is missing/);
  assert.match(messages, /“date” must be a date/);
  assert.match(messages, /no text under/);
});

test('the starter content passes', () => {
  const result = loadContent(REPO);
  assert.deepEqual(errors(result), []);
  assert.deepEqual(warnings(result), []);
});

test('text helpers', () => {
  assert.equal(slugify('Aufklärung'), 'aufklaerung');
  assert.equal(slugify('Public sphere'), 'public-sphere');
  assert.equal(slugify('Souveränität'), 'souveraenitaet');
  assert.equal(slugify('Rousseau’s état'), 'rousseau-s-etat');
  const target = searchNormalize('Aufklärung');
  for (const typed of ['aufklarung', 'Aufklaerung', 'AUFKLÄRUNG']) assert.equal(searchNormalize(typed), target);
  assert.equal(searchNormalize('Straße'), searchNormalize('strasse'));
  const long = 'Wort '.repeat(60).trim();
  const cut = truncate(long);
  assert.ok(cut.length <= 157 && cut.endsWith(' …'), cut);
  assert.equal(truncate('Kurz.'), 'Kurz.');
});
