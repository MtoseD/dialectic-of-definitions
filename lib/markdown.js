// Markdown for entries and pages: markdown-it with the typography of each
// language and [[folder]] links between entries.

import MarkdownIt from 'markdown-it';

// Outer and inner quotation marks. Inside a quotation that the build wraps in
// «…», the author's own quotation marks become ‹…›.
const QUOTES = {
  de: { outer: ['«', '»', '‹', '›'], inner: ['‹', '›', '«', '»'] },
  en: { outer: ['“', '”', '‘', '’'], inner: ['‘', '’', '“', '”'] },
};

export const QUOTE_MARKS = {
  de: { open: '«', close: '»' },
  en: { open: '“', close: '”' },
};

// -- becomes –, --- becomes — and ... becomes …. markdown-it's own
// replacements are switched off because they also turn (c) into ©, which
// would spoil enumerations such as "(a), (b), (c)".
// A dash that closes an aside and is followed by punctuation ("–,") stays on
// the line of the word before it.
function replaceDashes(text) {
  return text
    .replace(/(^|[^-])---(?=[^-]|$)/gm, '$1\u2014')
    .replace(/(^|[^-])--(?=[^-]|$)/gm, '$1\u2013')
    .replace(/\.\.\./g, '\u2026')
    .replace(/ ([\u2013\u2014])(?=[,.;:!?)])/g, '\u00a0$1');
}

function dashesRule(state) {
  for (const block of state.tokens) {
    if (block.type !== 'inline' || !block.children) continue;
    const autolinks = [];
    for (const token of block.children) {
      if (token.type === 'link_open') autolinks.push(token.info === 'auto');
      else if (token.type === 'link_close') autolinks.pop();
      else if (token.type === 'text' && !autolinks.includes(true)) {
        token.content = replaceDashes(token.content);
      }
    }
  }
}

// [[folder]] and [[folder|other words]]. `resolve(folder, label, env)` returns
// { href, text, lang } or null; unknown folders are reported by the content
// checks before anything is rendered.
function wikiLinks(md, resolve) {
  md.inline.ruler.before('link', 'wikilink', (state, silent) => {
    const { src, pos } = state;
    if (src.charCodeAt(pos) !== 0x5b || src.charCodeAt(pos + 1) !== 0x5b) return false;
    const end = src.indexOf(']]', pos + 2);
    if (end < 0) return false;
    const inner = src.slice(pos + 2, end);
    if (/[[\]\n]/.test(inner)) return false;
    if (!silent) {
      const [folder, label] = inner.split('|').map((part) => part.trim());
      const link = resolve(folder, label || null, state.env);
      if (link) {
        const open = state.push('link_open', 'a', 1);
        open.attrSet('href', link.href);
        if (link.lang) open.attrSet('lang', link.lang);
        open.markup = 'wikilink';
        state.push('text', '', 0).content = link.text;
        state.push('link_close', 'a', -1);
      } else {
        state.push('text', '', 0).content = label || folder;
      }
    }
    state.pos = end + 2;
    return true;
  });
}

// Links to sources send no referrer.
function externalLinks(md) {
  const fallback = (tokens, idx, options, env, self) => self.renderToken(tokens, idx, options);
  const open = md.renderer.rules.link_open || fallback;
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    if (/^https?:/i.test(tokens[idx].attrGet('href') || '')) tokens[idx].attrSet('rel', 'noreferrer');
    return open(tokens, idx, options, env, self);
  };
}

function create(quotes, resolve) {
  const md = new MarkdownIt('default', { html: false, linkify: true, typographer: true, quotes });
  md.linkify.set({ fuzzyLink: false, fuzzyEmail: false });
  md.disable(['replacements', 'image']);
  md.core.ruler.before('smartquotes', 'dashes', dashesRule);
  md.use(wikiLinks, resolve);
  md.use(externalLinks);
  return md;
}

export function createMarkdown(resolve = () => null) {
  const renderers = {};
  for (const lang of Object.keys(QUOTES)) {
    renderers[lang] = {
      outer: create(QUOTES[lang].outer, resolve),
      inner: create(QUOTES[lang].inner, resolve),
    };
  }
  return {
    render: (lang, text, env = {}, { inner = false } = {}) =>
      renderers[lang][inner ? 'inner' : 'outer'].render(text, { ...env, lang }),
    renderInline: (lang, text, env = {}) =>
      renderers[lang].outer.renderInline(text, { ...env, lang }),
  };
}
