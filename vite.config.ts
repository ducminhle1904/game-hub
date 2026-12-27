// Một site cho mọi game: apps/hub ra "/", games/<id> ra "/<id>/". Thêm thư mục game có index.html là tự có trang.
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const games = readdirSync(`${root}games`).filter((g) => existsSync(`${root}games/${g}/index.html`));
const HUB = 'apps/hub/index.html';
/** địa chỉ /<id>/ -> thư mục; pad là tay cầm điện thoại, không phải game */
const dirs = new Map([...games.map((g) => [g, `games/${g}`] as const), ['pad', 'apps/pad'] as const]);

/** Địa chỉ đẹp ở cả bản dev lẫn bản build, trong khi HTML vẫn nằm trong thư mục của từng game. */
const pages: Plugin = {
  name: 'hub-pages',
  configureServer(s) {
    s.middlewares.use((req, res, next) => {
      const [path, query] = req.url!.split('?'), q = query === undefined ? '' : `?${query}`;
      const [, id, file] = /^\/([\w-]+)(\/[\w-]+\.html|\/)?$/.exec(path) ?? [];
      if (path === '/') req.url = `/${HUB}${q}`;
      else if (dirs.has(id)) {
        if (!file) { res.writeHead(302, { location: `/${id}/${q}` }); return void res.end(); }
        req.url = `/${dirs.get(id)}${file === '/' ? '/index.html' : file}${q}`;
      }
      next();
    });
  },
  // sảnh và mọi game là một ứng dụng khi cài ra màn hình chính; mở từ trang nào cũng cài ra sảnh
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'manifest', href: '/app.webmanifest' } },
    { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' } },
    // thanh trạng thái 'default': kiểu trong suốt làm iOS tính thiếu chiều cao trang, cầm dọc hở một dải ở đáy
    ...Object.entries({
      'theme-color': '#176073', 'mobile-web-app-capable': 'yes', 'apple-mobile-web-app-capable': 'yes',
      'apple-mobile-web-app-title': 'Vịnh Trò Chơi', 'apple-mobile-web-app-status-bar-style': 'default',
    }).map(([name, content]) => ({ tag: 'meta', attrs: { name, content } })),
  ].map((t) => ({ ...t, injectTo: 'head' as const })),
  generateBundle: { order: 'post', handler(_, bundle) {
    for (const f of Object.values(bundle)) if (f.fileName.endsWith('.html')) f.fileName = f.fileName === HUB ? 'index.html' : f.fileName.replace(/^(games|apps)\//, '');
  } },
};

const port = +(process.env.PORT ?? 5180), server = +(process.env.SERVER_PORT ?? 5181);
export default defineConfig({
  root, appType: 'mpa', publicDir: 'packages/assets/public', plugins: [pages],
  // NO_HMR=1 PORT=5182: bản chạy ổn định cho máy chơi thử, không tự tải lại khi file đổi
  cacheDir: process.env.NO_HMR ? 'node_modules/.vite-play' : undefined,
  server: { host: true, port, strictPort: true, proxy: { '/api': `http://localhost:${server}`, '/ws': { target: `ws://localhost:${server}`, ws: true } }, ...(process.env.NO_HMR ? { hmr: false } : {}) },
  build: {
    target: 'es2022', outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000,
    rollupOptions: { input: [HUB, ...[...dirs.values()].map((d) => `${d}/index.html`)].map((f) => root + f) },
  },
});
