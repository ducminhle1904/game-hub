import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { expect, it } from 'vitest';
import { serveStatic } from '../src/server/static.ts';

it('phục vụ tĩnh: MIME, nén, cache, chặn thoát thư mục', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'ph-'));
  await mkdir(path.join(root, 'assets'));
  await writeFile(path.join(root, 'index.html'), '<p>hi</p>');
  await writeFile(path.join(root, 'assets', 'm.glb'), 'x'.repeat(4000));
  await mkdir(path.join(root, 'prop-hunt'));
  await mkdir(path.join(root, 'sfx'));
  await writeFile(path.join(root, 'prop-hunt', 'index.html'), '<p>ph</p>');
  await writeFile(path.join(root, 'sfx', 'a.ogg'), 'x');
  await writeFile(path.join(root, 'app.webmanifest'), '{}');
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
  expect((await get('/')).body.toString()).toBe('<p>hi</p>');
  expect((await get('/prop-hunt/')).body.toString()).toBe('<p>ph</p>');
  expect((await get('/prop-hunt/?room=ABCD')).body.toString()).toBe('<p>ph</p>');
  const r = await get('/prop-hunt?room=ABCD');
  expect([r.code, r.h.location]).toEqual([302, '/prop-hunt/?room=ABCD']);
  expect((await get('//prop-hunt')).h.location).toBe('/prop-hunt/');
  expect((await get('/sfx/a.ogg')).h['cache-control']).toBe('no-cache');
  // sai kiểu thì trình duyệt có thể không nhận bản cài ra màn hình chính
  expect((await get('/app.webmanifest')).h['content-type']).toBe('application/manifest+json');
  s.close();
  await rm(root, { recursive: true });
});
