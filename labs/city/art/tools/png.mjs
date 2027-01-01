// SVG -> PNG bằng Chromium không đầu, tắt GPU: node png.mjs <cỡ> <file.svg...>
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const [size, ...files] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] }), p = await b.newPage({ viewport: { width: +size, height: +size } });
for (const f of files) { await p.setContent(`<style>body{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${fs.readFileSync(f, 'utf8')}`); await p.screenshot({ path: f.replace('.svg', '.png') }); }
await b.close(); console.log(files.length, 'ảnh');
