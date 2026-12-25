import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { expect, it } from 'vitest';
import { serveStatic } from '../server/index.ts';

it('phục vụ tĩnh: MIME, nén, cache, chặn thoát thư mục', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'ph-'));
  await mkdir(path.join(root, 'assets'));
  await writeFile(path.join(root, 'index.html'), '<p>hi</p>');
  await writeFile(path.join(root, 'assets', 'm.glb'), 'x'.repeat(4000));
  const s = http.createServer((q, r) => void serveStatic(q, r, root));
  await new Promise<void>((ok) => s.listen(0, ok));
  const port = (s.address() as { port: number }).port;
  const get = (p: string, enc = '') => new Promise<{ code: number; h: http.IncomingHttpHeaders; body: Buffer }>((ok) => {
    http.get({ port, path: p, headers: { 'accept-encoding': enc } }, (res) => {
      const c: Buffer[] = [];
      res.on('data', (d) => c.push(d)).on('end', () => ok({ code: res.statusCode!, h: res.headers, body: Buffer.concat(c) }));
    });
  });
  const a = await get('/assets/m.glb', 'br');
  expect(a.h).toMatchObject({ 'content-type': 'model/gltf-binary', 'content-encoding': 'br' });
  expect(a.h['cache-control']).toContain('immutable');
  expect(zlib.brotliDecompressSync(a.body).length).toBe(4000);
  expect((await get('/', 'gzip')).h['content-encoding']).toBe('gzip');
  expect((await get('/%2e%2e/x')).code).toBe(403);
  expect((await get('/no.js')).code).toBe(404);
  s.close();
  await rm(root, { recursive: true });
});
