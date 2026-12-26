#!/usr/bin/env node
// Tiny zero-dependency loopback preview server (127.0.0.1 only) for testing the real plugin runtime.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ASSETS } from '../src/shared/assets.ts';
import { ROOT_DIR } from '../src/node-runtime.ts';

const MIME: Record<string, string> = {
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const ALLOWED_FILES = new Map<string, string>([
  ['/', path.join(ROOT_DIR, 'preview', 'index.html')],
  ['/index.html', path.join(ROOT_DIR, 'preview', 'index.html')],
  ['/preview.js', path.join(ROOT_DIR, 'preview', 'preview.js')],
]);
for (const file of [...ASSETS, 'lantern-composer.js', 'composer-skin.css']) {
  ALLOWED_FILES.set('/src/runtime/' + file, path.join(ROOT_DIR, 'src', 'runtime', file));
}

export function createPreviewServer() {
  return http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    const filePath = ALLOWED_FILES.get(urlPath);
    if (!filePath || !fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
}

if (import.meta.main) {
  const server = createPreviewServer();
  server.listen(Number(process.env.PORT || 4277), '127.0.0.1', () => {
    const address = server.address();
    if (address && typeof address === 'object') {
      console.log(`[lantern-fair] Preview server running at http://127.0.0.1:${address.port}/`);
    }
  });
}
