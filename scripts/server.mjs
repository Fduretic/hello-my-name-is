import { createServer } from 'node:http';
import { createReadStream, readdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { stickerApi } from './stickers.mjs';

const root = resolve('dist/hello/browser');
const files = new Set(readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)));
const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.svg':'image/svg+xml', '.png':'image/png', '.woff':'font/woff', '.woff2':'font/woff2',
  '.txt':'text/plain; charset=utf-8', '.json':'application/json',
};
const api = stickerApi('data');
createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'");
  const path = req.url.split('?')[0];
  if (path === '/api/stickers') return api(req, res);
  if (path === '/health') return res.end('ok\n');
  const file = root + (path === '/' ? '/index.html' : path);
  if (!files.has(file)) return res.writeHead(404).end();
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
  res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
  if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
}).listen(Number(process.env.PORT || 80), '0.0.0.0');
