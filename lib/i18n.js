// Interface texts in both site languages, as listed in the website brief.
// German follows the Swiss writing rules: no ß, «…» and ‹…›, gender-neutral.

export const LANGS = ['de', 'en'];

export const other = (lang) => (lang === 'de' ? 'en' : 'de');

// The five kinds of entry. The key is used internally and in data attributes;
// `param` is what appears in the address of a filtered index (?art=einwand).
export const KINDS = ['adopted', 'objection', 'dialectical', 'extended', 'own'];

export const ui = {
  de: {
    code: 'DE',
    htmlLang: 'de-CH',
    ogLocale: 'de_CH',
    name: 'Deutsch',
    site: 'Dialektik der Definitionen',
    // On the start page the sentence breaks only between the first two
    // parts and the byline has its own line; elsewhere the parts are joined.
    taglineParts: ['Begriffe aus Politik und Philosophie\u00a0–', 'bestehende Definitionen, befragt und neu gefasst.', 'Von Mike Dätwyler.'],
    nav: {
      label: 'Hauptnavigation',
      terms: 'Begriffe',
      method: 'Methode',
      search: 'Suche',
      languages: 'Sprache der Website',
    },
    theme: { night: 'Nacht', day: 'Tag' },
    method: {
      heading: 'Methode',
      thesis: 'Eine bestehende Definition – zitiert oder sinngemäss, immer mit Quelle.',
      antithesis: 'Der Einwand: warum ich sie nicht einfach übernehme.',
      synthesis: 'Meine eigene Fassung des Begriffs – das, worum es auf dieser Seite geht.',
      note: 'Nicht jeder Eintrag geht alle drei Schritte: Manche Definitionen übernehme ich, wie sie sind, und manche stehen vorerst für sich.',
    },
    search: {
      label: 'Suche',
      placeholder: 'Begriff oder Stichwort …',
      hint: 'Durchsucht Begriffe und Texte, auf Deutsch und Englisch.',
      zero: 'Keine Treffer',
      one: '1 Treffer',
      many: '{n} Treffer',
    },
    index: {
      heading: 'Alle Begriffe',
      kind: 'Art',
      language: 'Sprache',
      all: 'alle',
      letters: 'Begriffe nach Anfangsbuchstabe',
      kindParam: 'art',
      languageParam: 'sprache',
    },
    only: { de: 'nur Deutsch', en: 'nur Englisch' },
    labels: {
      thesis: 'These',
      antithesis: 'Antithese',
      synthesis: 'Synthese',
      why: 'Warum diese',
      adopted: 'Übernommen',
      see: 'Siehe auch',
      cite: 'Zitieren',
    },
    notes: {
      thesisOne: 'Bestehende Definition',
      thesisMany: 'Bestehende Definitionen',
      antithesis: 'Warum nicht übernehmen?',
      synthesis: 'Meine Definition',
      adopted: 'Meine Definition',
    },
    paraphrase: 'Sinngemäss',
    entry: { label: 'Dieser Eintrag:', both: 'beide' },
    cite: {
      copy: 'Zitat kopieren',
      copied: 'Kopiert',
      bibtex: 'BibTeX',
      version: 'Fassung vom',
      license: 'Lizenz',
      in: 'In',
      sourceOne: 'Die Definition stammt von {authors} – bitte diese Quelle nennen.',
      sourceMany: 'Die Definitionen stammen von {authors} – bitte diese Quellen nennen.',
      reasoning: 'Meine Begründung:',
    },
    paging: {
      back: '← Alle Begriffe',
      prev: 'Vorheriger Begriff',
      next: 'Nächster Begriff',
      label: 'Benachbarte Begriffe',
    },
    skip: 'Zum Inhalt',
    licenseBefore: 'Meine Texte sind frei nutzbar unter ',
    licenseAfter: ', mit Namensnennung – zitierte Stellen ausgenommen.',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.de',
    printed: 'Gedruckt am',
    and: 'und',
    previewAlt: 'Dialektik der Definitionen – Dialectic of Definitions, von Mike Dätwyler',
    kinds: {
      adopted: { label: 'übernommen', param: 'uebernommen' },
      objection: { label: 'Einwand', param: 'einwand' },
      dialectical: { label: 'dialektisch', param: 'dialektisch' },
      extended: { label: 'weitergedacht', param: 'weitergedacht' },
      own: { label: 'eigene', param: 'eigene' },
    },
    months: [
      'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
      'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
    ],
  },
  en: {
    code: 'EN',
    htmlLang: 'en-US',
    ogLocale: 'en_US',
    name: 'English',
    site: 'Dialectic of Definitions',
    taglineParts: ['Terms from politics and philosophy\u00a0–', 'existing definitions, questioned and reframed.', 'By Mike Dätwyler.'],
    nav: {
      label: 'Main navigation',
      terms: 'Terms',
      method: 'Method',
      search: 'Search',
      languages: 'Site language',
    },
    theme: { night: 'Night', day: 'Day' },
    method: {
      heading: 'Method',
      thesis: 'An existing definition – quoted or paraphrased, always with its source.',
      antithesis: 'The objection: why I don’t simply adopt it.',
      synthesis: 'My own version of the term – what this site is about.',
      note: 'Not every entry takes all three steps: some definitions I adopt as they are, and some stand on their own for now.',
    },
    search: {
      label: 'Search',
      placeholder: 'Term or keyword …',
      hint: 'Searches terms and texts, in German and English.',
      zero: 'No results',
      one: '1 result',
      many: '{n} results',
    },
    index: {
      heading: 'All terms',
      kind: 'Kind',
      language: 'Language',
      all: 'all',
      letters: 'Terms by first letter',
      kindParam: 'kind',
      languageParam: 'language',
    },
    only: { de: 'only German', en: 'only English' },
    labels: {
      thesis: 'Thesis',
      antithesis: 'Antithesis',
      synthesis: 'Synthesis',
      why: 'Why this one',
      adopted: 'Adopted',
      see: 'See also',
      cite: 'Cite',
    },
    notes: {
      thesisOne: 'Existing definition',
      thesisMany: 'Existing definitions',
      antithesis: 'Why not adopt it?',
      synthesis: 'My definition',
      adopted: 'My definition',
    },
    paraphrase: 'In substance',
    entry: { label: 'This entry:', both: 'both' },
    cite: {
      copy: 'Copy citation',
      copied: 'Copied',
      bibtex: 'BibTeX',
      version: 'Version of',
      license: 'License',
      in: 'In',
      sourceOne: 'The definition is by {authors} – please cite that source.',
      sourceMany: 'The definitions are by {authors} – please cite those sources.',
      reasoning: 'My reasoning:',
    },
    paging: {
      back: '← All terms',
      prev: 'Previous term',
      next: 'Next term',
      label: 'Neighboring terms',
    },
    skip: 'Skip to content',
    licenseBefore: 'My texts are free to use under ',
    licenseAfter: ', with attribution – quoted passages excepted.',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.en',
    printed: 'Printed',
    and: 'and',
    previewAlt: 'Dialektik der Definitionen – Dialectic of Definitions, by Mike Dätwyler',
    kinds: {
      adopted: { label: 'adopted', param: 'adopted' },
      objection: { label: 'objection', param: 'objection' },
      dialectical: { label: 'dialectical', param: 'dialectical' },
      extended: { label: 'extended', param: 'extended' },
      own: { label: 'own', param: 'own' },
    },
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ],
  },
};

for (const t of Object.values(ui)) t.tagline = t.taglineParts.join(' ');

// "20. Dezember 2026" and "December 20, 2026", from an ISO date.
export function formatDate(iso, lang) {
  const [y, m, d] = iso.split('-').map(Number);
  const month = ui[lang].months[m - 1];
  return lang === 'de' ? `${d}. ${month} ${y}` : `${month} ${d}, ${y}`;
}

export function capitalize(text) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

// "A", "A und B", "A, B und C"
export function joinList(items, lang) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${ui[lang].and} ${items.at(-1)}`;
}
