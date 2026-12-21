// Eleventy builds the site from site/ into upload/. The entries themselves are
// not Eleventy templates: site/_data/lexicon.js reads terms/ and pages/
// through lib/, and the templates in site/ turn that data into pages.

import fs from 'node:fs';
import crypto from 'node:crypto';

const hashes = new Map();

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ 'site/assets': 'assets' });
  eleventyConfig.addPassthroughCopy({
    'site/assets/icons/favicon.svg': 'favicon.svg',
    'site/assets/icons/favicon.ico': 'favicon.ico',
    'site/assets/icons/apple-touch-icon.png': 'apple-touch-icon.png',
  });

  for (const dir of ['terms/', 'pages/', 'lib/']) eleventyConfig.addWatchTarget(dir);

  eleventyConfig.setNunjucksEnvironmentOptions({ autoescape: true, trimBlocks: true, lstripBlocks: true });

  // "/assets/css/site.css" → "/assets/css/site.css?v=1a2b3c4d5e", so browsers
  // fetch a file again exactly when it has changed.
  eleventyConfig.addFilter('asset', (url) => {
    const file = `site${url}`;
    const stat = fs.statSync(file);
    const cached = hashes.get(file);
    if (cached?.mtime === stat.mtimeMs) return cached.url;
    const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 10);
    const versioned = `${url}?v=${hash}`;
    hashes.set(file, { mtime: stat.mtimeMs, url: versioned });
    return versioned;
  });

  eleventyConfig.addFilter('json', (value) => JSON.stringify(value));

  eleventyConfig.setServerOptions({ showVersion: false, domDiff: true });
  // The preview also copies fonts, styles and images into upload/, so the
  // folder is always complete, whichever command made it.
  eleventyConfig.setServerPassthroughCopyBehavior('copy');

  return {
    dir: { input: 'site', includes: '_includes', data: '_data', output: 'upload' },
    templateFormats: ['njk', '11ty.js'],
    htmlTemplateEngine: 'njk',
  };
}
