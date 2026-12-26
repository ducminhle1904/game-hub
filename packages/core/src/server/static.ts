// Phục vụ file tĩnh của bản build: MIME, nén, cache, chặn thoát thư mục.
import type http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
};
const COMPRESS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.wasm', '.glb', '.gltf']);
const br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip);
const cache = new Map<string, { mtime: number; body: Buffer }>();

export async function serveStatic(req: http.IncomingMessage, res: http.ServerResponse, root: string): Promise<void> {
  const end = (code: number, text: string) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); res.end(text); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, 'Method not allowed');
  let url: string;
  try { url = decodeURIComponent((req.url ?? '/').split('?')[0]); } catch { return end(400, 'Bad request'); }
  if (url.includes('\0') || url.split(/[\\/]/).includes('..')) return end(403, 'Forbidden');
  let file = path.join(root, url);
  if (file !== root && !file.startsWith(root + path.sep)) return end(403, 'Forbidden');
  let st = await stat(file).catch(() => null);
  // Trang của từng game: /<id>/ ra <id>/index.html, thiếu "/" thì chuyển hướng để đường dẫn tương đối trong trang còn đúng
  const page = st?.isDirectory() && file !== root ? await stat(path.join(file, 'index.html')).catch(() => null) : null;
  if (page?.isFile()) {
    if (!url.endsWith('/')) {
      const [raw, ...query] = req.url!.split('?');
      // bỏ "/" thừa ở đầu: "//x" sẽ bị hiểu là sang máy chủ khác
      res.writeHead(302, { location: `/${raw.replace(/^\/+/, '')}/${query.length ? `?${query.join('?')}` : ''}` });
      return void res.end();
    }
    file = path.join(file, 'index.html'); st = page;
  } else if (st?.isDirectory() || (!st && !path.extname(url))) { file = path.join(root, 'index.html'); st = await stat(file).catch(() => null); }
  if (!st?.isFile()) return end(404, 'Not found');
  const ext = path.extname(file).toLowerCase();
  const headers: Record<string, string> = {
    'content-type': MIME[ext] ?? 'application/octet-stream',
    'cache-control': url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  const accept = String(req.headers['accept-encoding'] ?? '');
  const enc = !COMPRESS.has(ext) ? '' : /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : '';
  let body: Buffer;
  const key = enc + ':' + file, hit = cache.get(key);
  if (hit && hit.mtime === st.mtimeMs) body = hit.body;
  else {
    body = await readFile(file);
    if (enc === 'br') body = await br(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });
    else if (enc === 'gzip') body = await gz(body);
    if (enc) cache.set(key, { mtime: st.mtimeMs, body });
  }
  if (enc) { headers['content-encoding'] = enc; headers.vary = 'accept-encoding'; }
  headers['content-length'] = String(body.length);
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}
