// A small static server for the tests and the image script. It serves the upload folder
// the way the .htaccess does on Infomaniak: /de/aufklaerung → de/aufklaerung.html,
// /de → /de/, unknown addresses → 404.html, with the same security headers.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { SECURITY_HEADERS } from '../../lib/config.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const isFile = (file) => fs.existsSync(file) && fs.statSync(file).isFile();
const isDir = (file) => fs.existsSync(file) && fs.statSync(file).isDirectory();

export function serve(dir, { port = 0 } = {}) {
  const base = path.resolve(dir);
  const headers = { ...SECURITY_HEADERS };
  delete headers['Strict-Transport-Security'];

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const wanted = path.join(base, decodeURIComponent(url.pathname));
    if (!wanted.startsWith(base)) {
      res.writeHead(403).end();
      return;
    }
    if (!url.pathname.endsWith('/') && isDir(wanted)) {
      res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end();
      return;
    }
    const candidates = url.pathname.endsWith('/') ? [path.join(wanted, 'index.html')] : [wanted, `${wanted}.html`];
    let file = candidates.find(isFile);
    let status = 200;
    if (!file) {
      status = 404;
      file = path.join(base, '404.html');
    }
    res.writeHead(status, {
      'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      ...headers,
    });
    if (req.method === 'HEAD') res.end();
    else fs.createReadStream(file).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      resolve({ server, origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() });
    });
  });
}
