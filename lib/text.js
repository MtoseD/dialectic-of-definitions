// Small text helpers shared by the build and its tests.

const UMLAUTS = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss', ẞ: 'Ss' };

// An address from a title: lowercase, ä → ae, ö → oe, ü → ue, hyphens for spaces.
export function slugify(title) {
  return title
    .replace(/[äöüÄÖÜßẞ]/g, (c) => UMLAUTS[c])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// The first letter for the A–Z index: Ä is filed under A, Ö under O.
export function indexLetter(title) {
  const first = title.trim().normalize('NFD').replace(/\p{M}/gu, '').charAt(0);
  return first.toLocaleUpperCase('de-CH');
}

// The same rule runs in the browser search (site/assets/js/site.js): case and
// accents are ignored, ae/oe/ue count as a/o/u and ß as ss, so "aufklarung",
// "Aufklaerung" and "Aufklärung" all match.
export function searchNormalize(text) {
  return text
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: '\u00a0' };

export function htmlToText(html) {
  return html
    .replace(/<\/(p|li|blockquote|h\d)>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENTITIES[e])
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Cut at a word near `limit` characters and end in " …", the way the
// interface writes an ellipsis ("Begriff oder Stichwort …").
export function truncate(text, limit = 155) {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit + 1);
  const space = cut.lastIndexOf(' ');
  const base = space > limit * 0.6 ? cut.slice(0, space) : text.slice(0, limit);
  return `${base.replace(/[\s,;:–—-]+$/, '')} …`;
}
