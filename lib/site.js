// Turns the checked content into what the templates need: one start page,
// method page and term page per site language, the 404 page, the search
// index and the sitemap.

import { loadContent, SECTION_ORDER } from './content.js';
import { LANGS, KINDS, ui, other, formatDate, capitalize, joinList } from './i18n.js';
import { SITE, cspString, SECURITY_HEADERS } from './config.js';
import { indexLetter, searchNormalize } from './text.js';

export class ContentError extends Error {
  constructor(problems) {
    super(`The content has ${problems.errors.length} error(s); run “npm run check” for the list.`);
    this.problems = problems;
  }
}

const ANCHORS = {
  de: { terms: 'begriffe', search: 'suche' },
  en: { terms: 'terms', search: 'search' },
};

const pathOf = (lang, slug) => `/${lang}/${slug}`;
const absolute = (path) => `${SITE.origin}${path}`;
const printable = (path) => `${SITE.host}${path}`;

function chrome(lang, switchPaths) {
  const t = ui[lang];
  return {
    lang,
    t,
    anchors: ANCHORS[lang],
    home: `/${lang}/`,
    nav: {
      terms: `/${lang}/#${ANCHORS[lang].terms}`,
      search: `/${lang}/#${ANCHORS[lang].search}`,
      method: pathOf(lang, SITE.methodSlug[lang]),
    },
    languages: LANGS.map((code) => ({
      code,
      label: ui[code].code,
      htmlLang: ui[code].htmlLang,
      href: switchPaths[code],
      current: code === lang,
    })),
  };
}

function headMeta(lang, { title, description, path, alternates, type = 'website' }) {
  return {
    htmlLang: ui[lang].htmlLang,
    title,
    description,
    canonical: absolute(path),
    alternates,
    ogType: type,
    ogLocale: ui[lang].ogLocale,
    ogLocaleAlternate: ui[other(lang)].ogLocale,
    image: absolute(SITE.previewImage.path),
    imageAlt: ui[lang].previewAlt,
    siteName: ui[lang].site,
  };
}

const alternatesOf = (paths) => [
  ...LANGS.map((lang) => ({ hreflang: ui[lang].htmlLang, href: absolute(paths[lang]) })),
];

// ---------------------------------------------------------------------------
// Citations

const BIB_CHARS = {
  ä: '{\\"a}', ö: '{\\"o}', ü: '{\\"u}', Ä: '{\\"A}', Ö: '{\\"O}', Ü: '{\\"U}',
  é: "{\\'e}", è: '{\\`e}', à: '{\\`a}', ç: '{\\c c}', ë: '{\\"e}', ï: '{\\"i}',
  '&': '\\&', '%': '\\%', $: '\\$', '#': '\\#', _: '\\_', '{': '\\{', '}': '\\}',
  '–': '--', '—': '---',
};
const bib = (text) => text.replace(/[äöüÄÖÜéèàçëï&%$#_{}–—]/g, (c) => BIB_CHARS[c]);

function citationOf(term, lang) {
  const text = term.texts[lang];
  const c = ui[lang].cite;
  const path = pathOf(lang, term.slugs[lang]);
  const date = formatDate(text.date, lang);
  const { family, given } = SITE.author;
  const quotedTitle = lang === 'de' ? `«${text.title}»` : `“${text.title}.”`;
  const plain =
    lang === 'de'
      ? `${family}, ${given}: ${quotedTitle}. ${c.in}: ${ui.de.site}. ${c.version} ${date}. ${absolute(path)}. ${c.license}: ${SITE.license}.`
      : `${family}, ${given}: ${quotedTitle} ${c.in}: ${ui.en.site}. ${c.version} ${date}. ${absolute(path)}. ${c.license}: ${SITE.license}.`;

  let source = null;
  let prefix = null;
  if (text.kind === 'adopted') {
    const authors = [...new Set(text.rendered.thesis.flatMap((q) => q.authors))];
    const template = text.rendered.thesis.length > 1 ? c.sourceMany : c.sourceOne;
    source = template.replace('{authors}', joinList(authors, lang));
    if (text.rendered.why) prefix = c.reasoning;
  }

  const key = `daetwyler-${term.slugs[lang]}-${text.date}`;
  const bibtex = [
    `@misc{${key},`,
    `  author       = {${bib(`${family}, ${given}`)}},`,
    `  title        = {${bib(text.title)}},`,
    `  howpublished = {${bib(ui[lang].site)}},`,
    `  year         = {${text.date.slice(0, 4)}},`,
    `  date         = {${text.date}},`,
    `  url          = {${absolute(path)}},`,
    `  note         = {${bib(`${c.version} ${date}. ${c.license}: ${SITE.license}`)}},`,
    `  language     = {${lang === 'de' ? 'ngerman' : 'american'}}`,
    '}',
  ].join('\n');

  return { lang, htmlLang: ui[lang].htmlLang, text: plain, source, prefix, bibtex };
}

// ---------------------------------------------------------------------------
// Term pages

function sectionLabel(text, key, t) {
  if (key === 'thesis') {
    if (text.kind === 'adopted') return { text: t.labels.adopted, note: t.notes.adopted, rubric: true };
    const many = text.rendered.thesis.length > 1;
    return { text: t.labels.thesis, note: many ? t.notes.thesisMany : t.notes.thesisOne, rubric: false };
  }
  if (key === 'antithesis') return { text: t.labels.antithesis, note: t.notes.antithesis, rubric: false };
  if (key === 'synthesis') return { text: t.labels.synthesis, note: t.notes.synthesis, rubric: true };
  return { text: t.labels.why, note: null, rubric: false };
}

function termPage(term, lang, context) {
  const t = ui[lang];
  const ordered = [lang, other(lang)].filter((l) => term.texts[l]);
  const bilingual = ordered.length === 2;
  const primary = ordered[0];
  const variant = (l) => (bilingual ? l : null);
  const textOf = (l) => term.texts[l];
  const path = pathOf(lang, term.slugs[lang]);
  const paths = { de: pathOf('de', term.slugs.de), en: pathOf('en', term.slugs.en) };

  const titles = ordered.map((l) => ({ for: variant(l), text: textOf(l).title, htmlLang: ui[l].htmlLang }));
  const translations = bilingual
    ? ordered
        .map((l) => ({ for: l, text: textOf(other(l)).title, htmlLang: ui[other(l)].htmlLang }))
        .filter((tr) => tr.text !== textOf(tr.for).title)
    : [];

  const metaLines = ordered.map((l) => ({
    for: variant(l),
    langName: ui[l].name,
    htmlLang: ui[l].htmlLang,
    text: capitalize(t.kinds[textOf(l).kind].label),
  }));
  const metaSame = bilingual && metaLines[0].text === metaLines[1].text;

  const rows = [];
  for (const key of SECTION_ORDER) {
    const present = ordered.filter((l) => textOf(l).has[key]);
    if (!present.length) continue;
    const labels = present.map((l) => ({ for: variant(l), ...sectionLabel(textOf(l), key, t) }));
    const sameLabel = labels.every((x) => x.text === labels[0].text && x.note === labels[0].note);
    const cells = (bilingual ? ordered : present).map((l) => {
      const text = textOf(l);
      const has = text.has[key];
      return {
        for: variant(l),
        lang: l,
        langName: ui[l].name,
        htmlLang: ui[l].htmlLang,
        empty: !has,
        adopted: text.kind === 'adopted',
        quotes: key === 'thesis' && has ? text.rendered.thesis : null,
        html: key !== 'thesis' && has ? text.rendered[key] : null,
      };
    });
    rows.push({
      key,
      has: present.join(' '),
      labels: sameLabel ? [{ ...labels[0], for: null }] : labels,
      cells,
    });
  }

  const see = term.see.map((folder) => {
    const target = context.byFolder.get(folder);
    const own = target.texts[lang];
    const targetPath = pathOf(lang, target.slugs[lang]);
    return {
      href: targetPath,
      text: own ? own.title : target.texts[other(lang)].title,
      htmlLang: own ? null : ui[other(lang)].htmlLang,
      note: own ? null : t.only[other(lang)],
      print: printable(targetPath),
    };
  });

  const neighbour = (index) => {
    const target = context.order[lang][index];
    if (!target) return null;
    const title = context.displayTitle(target, lang);
    return { href: pathOf(lang, target.slugs[lang]), text: title.text, htmlLang: title.lang === lang ? null : ui[title.lang].htmlLang };
  };
  const position = context.order[lang].indexOf(term);

  return {
    ...chrome(lang, paths),
    type: 'term',
    file: `${path.slice(1)}.html`,
    path,
    print: printable(path),
    folder: term.folder,
    bilingual,
    primary,
    only: bilingual ? null : t.only[primary],
    otherLink: bilingual ? { href: paths[other(lang)], code: ui[other(lang)].code, htmlLang: ui[other(lang)].htmlLang } : null,
    langHeads: bilingual ? ordered.map((l) => ({ name: ui[l].name, htmlLang: ui[l].htmlLang })) : [],
    titles,
    translations,
    metaLines,
    metaSame,
    rows,
    see,
    citations: ordered.map((l) => ({ for: variant(l), ...citationOf(term, l) })),
    prev: neighbour(position - 1),
    next: neighbour(position + 1),
    meta: headMeta(lang, {
      title: `${textOf(primary).title} – ${t.site}`,
      description: textOf(primary).rendered.description,
      path,
      alternates: alternatesOf(paths),
      type: 'article',
    }),
    lastmod: ordered.map((l) => textOf(l).date).sort().at(-1),
  };
}

// ---------------------------------------------------------------------------
// Start pages

function homePage(lang, context) {
  const t = ui[lang];
  const groups = [];
  for (const term of context.order[lang]) {
    const title = context.displayTitle(term, lang);
    const langs = LANGS.filter((l) => term.texts[l]);
    const own = term.texts[title.lang];
    const otherText = term.texts[other(title.lang)];
    const letter = indexLetter(title.text);
    let group = groups.at(-1);
    if (!group || group.letter !== letter) {
      group = { letter, id: `${lang === 'de' ? 'buchstabe' : 'letter'}-${letter.toLowerCase()}`, items: [] };
      groups.push(group);
    }
    group.items.push({
      folder: term.folder,
      href: pathOf(lang, term.slugs[lang]),
      title: title.text,
      titleLang: title.lang === lang ? null : ui[title.lang].htmlLang,
      translation: otherText && otherText.title !== own.title ? otherText.title : null,
      translationLang: otherText ? ui[other(title.lang)].htmlLang : null,
      only: langs.length === 1 ? t.only[langs[0]] : null,
      kind: own.kind,
      kindLabel: own.kind === 'dialectical' ? null : t.kinds[own.kind].label,
      langs: langs.join(' '),
    });
  }
  const used = new Set(groups.map((g) => g.letter));
  const alphabet = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...[...used].filter((l) => !/^[A-Z]$/.test(l)).sort()];
  const letters = alphabet.map((letter) => ({
    letter,
    href: used.has(letter) ? `#${groups.find((g) => g.letter === letter).id}` : null,
  }));
  const paths = { de: '/de/', en: '/en/' };
  return {
    ...chrome(lang, paths),
    type: 'home',
    file: `${lang}/index.html`,
    path: paths[lang],
    print: printable(paths[lang]),
    groups,
    letters,
    kinds: KINDS.map((key) => ({ key, label: t.kinds[key].label, param: t.kinds[key].param })),
    textLangs: LANGS.map((code) => ({ key: code, label: ui[code].code })),
    meta: headMeta(lang, { title: t.site, description: t.tagline, path: paths[lang], alternates: [...alternatesOf(paths), { hreflang: 'x-default', href: absolute('/') }] }),
  };
}

// ---------------------------------------------------------------------------

export function buildSite(root, { onProblems } = {}) {
  const { terms, pages, problems } = loadContent(root);
  onProblems?.(problems);
  if (problems.errors.length) throw new ContentError(problems);

  const byFolder = new Map(terms.map((term) => [term.folder, term]));
  const displayTitle = (term, lang) => {
    const l = term.texts[lang] ? lang : other(lang);
    return { text: term.texts[l].title, lang: l };
  };
  const order = {};
  for (const lang of LANGS) {
    const collator = new Intl.Collator(ui[lang].htmlLang);
    order[lang] = [...terms].sort((a, b) => collator.compare(displayTitle(a, lang).text, displayTitle(b, lang).text));
  }
  const context = { byFolder, order, displayTitle };

  const homePages = LANGS.map((lang) => homePage(lang, context));
  const termPages = LANGS.flatMap((lang) => order[lang].map((term) => termPage(term, lang, context)));

  const methodPaths = { de: pathOf('de', SITE.methodSlug.de), en: pathOf('en', SITE.methodSlug.en) };
  const textPages = LANGS.map((lang) => ({
    ...chrome(lang, methodPaths),
    type: 'page',
    file: `${methodPaths[lang].slice(1)}.html`,
    path: methodPaths[lang],
    print: printable(methodPaths[lang]),
    title: pages.method[lang].title,
    html: pages.method[lang].html,
    meta: headMeta(lang, {
      title: `${pages.method[lang].title} – ${ui[lang].site}`,
      description: pages.method[lang].description,
      path: methodPaths[lang],
      alternates: alternatesOf(methodPaths),
    }),
  }));

  const rootMeta = {
    ...headMeta('de', {
      title: `${ui.de.site} · ${ui.en.site}`,
      description: `${ui.de.tagline} · ${ui.en.tagline}`,
      path: '/',
      alternates: [...alternatesOf({ de: '/de/', en: '/en/' }), { hreflang: 'x-default', href: absolute('/') }],
    }),
  };
  const forward = { type: 'forward', file: 'index.html', de: ui.de, en: ui.en, meta: rootMeta };
  const notFound = {
    type: 'notfound',
    file: '404.html',
    texts: LANGS.map((lang) => ({ lang, t: ui[lang], home: `/${lang}/`, ...pages['404'][lang] })),
    meta: { ...rootMeta, title: `${pages['404'].de.title} · ${pages['404'].en.title} – ${ui.de.site}`, description: pages['404'].de.description, canonical: null, alternates: [] },
  };

  const searchIndex = terms.map((term) => ({
    f: term.folder,
    t: searchNormalize(LANGS.map((l) => term.texts[l]?.title ?? '').join(' ')),
    x: searchNormalize(LANGS.map((l) => term.texts[l]?.rendered.plain ?? '').join(' ')),
  }));

  const sitemap = [
    ...homePages.map((p) => ({ loc: absolute(p.path), alternates: p.meta.alternates, lastmod: null })),
    ...textPages.map((p) => ({ loc: absolute(p.path), alternates: p.meta.alternates, lastmod: null })),
    ...termPages.map((p) => ({ loc: absolute(p.path), alternates: p.meta.alternates, lastmod: p.lastmod })),
  ];

  return {
    site: {
      ...SITE,
      cspMeta: cspString({ meta: true }),
      headers: SECURITY_HEADERS,
      languageNames: { de: ui.de.name, en: ui.en.name },
    },
    homePages,
    termPages,
    textPages,
    notFound: [notFound],
    forward: [forward],
    searchIndex,
    sitemap,
    problems,
  };
}
