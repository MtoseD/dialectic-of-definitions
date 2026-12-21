// Titles and texts of all entries in both languages, already normalized for
// the search in site.js. Loaded only when someone clicks into the search field.

export default class {
  data() {
    return { permalink: 'search-index.json', eleventyExcludeFromCollections: true };
  }

  render({ lexicon }) {
    return JSON.stringify(lexicon.searchIndex);
  }
}
