// SVG -> PNG đúng cỡ gốc: node svgpng.mjs <file.svg...>
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] }), p = await b.newPage();
for (const f of process.argv.slice(2)) { const s = fs.readFileSync(f, 'utf8'), [, w, h] = s.match(/width="(\d+)" height="(\d+)">/); await p.setViewportSize({ width: +w, height: +h }); await p.setContent(`<style>body{margin:0}svg{display:block}</style>${s}`); await p.screenshot({ path: f.replace('.svg', '.png') }); }
await b.close();
