// npm run images: renders the sharing preview (preview.png, 1200 × 630), the
// apple-touch-icon (180 px) and favicon.ico from the board "Vorschaukarte"
// and favicon.svg, with the site's own EB Garamond. The results are committed;
// run this again only when the design of the card or the icon changes.

import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';

const FONTS = 'site/assets/fonts';
const OUT_IMG = 'site/assets/img';
const OUT_ICONS = 'site/assets/icons';

const font = (file) => `data:font/woff2;base64,${fs.readFileSync(path.join(FONTS, file)).toString('base64')}`;
const fontFaces = `
@font-face { font-family: "EB Garamond"; font-weight: 400 800; font-style: normal; src: url(${font('eb-garamond-latin.woff2')}) format("woff2"); }
@font-face { font-family: "EB Garamond"; font-weight: 400 800; font-style: italic; src: url(${font('eb-garamond-latin-italic.woff2')}) format("woff2"); }`;

const sc = "font-variant-caps: all-small-caps; font-feature-settings: 'locl' 0; letter-spacing: 0.06em;";
const card = `<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><style>
${fontFaces}
body { margin: 0; }
p { margin: 0; }
</style></head><body>
<div style="width: 1200px; height: 630px; box-sizing: border-box; display: flex; align-items: center; gap: 56px; padding: 60px 76px; background: #ede6d8; color: #2b231c; font-family: 'EB Garamond', serif">
  <div style="flex: none; font-size: 420px; line-height: 0.74; color: #9b1c30; padding-top: 28px">D</div>
  <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 18px">
    <p style="font-size: 24px; color: #675c50; ${sc}">dialectic-of-definitions.com</p>
    <p style="font-size: 94px; line-height: 0.98; font-weight: 500">Dialektik der Definitionen</p>
    <p lang="en-US" style="font-size: 40px; font-style: italic; color: #675c50">Dialectic of Definitions</p>
    <p style="margin-top: 10px; padding-top: 18px; border-top: 1px solid #cfc4b1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 24px; font-size: 26px">
      <span style="${sc}"><span style="color: #675c50">These</span> · Antithese · <span style="color: #9b1c30">Synthese</span></span>
      <span>Mike Dätwyler</span>
    </p>
  </div>
</div></body></html>`;

const icon = (size) => `<!DOCTYPE html><html><head><style>body { margin: 0; } img { display: block; width: ${size}px; height: ${size}px; }</style></head>
<body><img src="data:image/svg+xml;base64,${fs.readFileSync(path.join(OUT_ICONS, 'favicon.svg')).toString('base64')}" alt=""></body></html>`;

// An .ico file is a small directory followed by PNG images.
function ico(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const entries = pngs.map(({ size, data }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

const browser = await puppeteer.launch();
try {
  const page = await browser.newPage();

  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  await page.setContent(card, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const preview = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
  fs.mkdirSync(OUT_IMG, { recursive: true });
  fs.writeFileSync(path.join(OUT_IMG, 'preview.png'), preview);
  console.log(`preview.png ${Math.round(preview.length / 1024)} KB${preview.length > 100 * 1024 ? ' – over the 100 KB target' : ''}`);

  const render = async (size) => {
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.setContent(icon(size), { waitUntil: 'load' });
    return Buffer.from(await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size, height: size } }));
  };
  fs.writeFileSync(path.join(OUT_ICONS, 'apple-touch-icon.png'), await render(180));
  fs.writeFileSync(path.join(OUT_ICONS, 'favicon.ico'), ico([{ size: 16, data: await render(16) }, { size: 32, data: await render(32) }, { size: 48, data: await render(48) }]));
  console.log('apple-touch-icon.png, favicon.ico');
} finally {
  await browser.close();
}
