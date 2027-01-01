// Mục thí nghiệm: lõi chạy trong Web Worker thật trên Chrome (bản cài trên máy) và WebKit, so mã băm với Node.
// node check/worker.mjs [--days 24]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const repo = '__REPO__', need = createRequire(`${repo}/package.json`), { chromium, webkit } = need('playwright-core');
const esbuild = need(`${repo}/node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild`), root = new URL('..', import.meta.url).pathname;
const i = process.argv.indexOf('--days'), days = i > 0 ? +process.argv[i + 1] : 24, asks = [[1, 'modern'], [2, 'modern'], [3, 'modern'], [1, 'medieval']].map(([seed, era], id) => ({ id, seed, era, people: era === 'modern' ? 1000 : 600, days }));
const js = (await esbuild.build({ entryPoints: [`${root}web/worker.ts`], bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, write: false, define: { 'process.env': '{}' } })).outputFiles[0].text;
const page = `<!doctype html><meta charset=utf-8><script type=module>window.go=(asks)=>Promise.all(asks.map((q)=>new Promise((ok,no)=>{const w=new Worker('/worker.js',{type:'module'});w.onerror=(e)=>no(new Error(e.message));w.onmessage=(e)=>{w.terminate();ok(e.data)};w.postMessage(q)})))</script>`;
const srv = createServer((q, r) => { const w = q.url === '/worker.js'; r.writeHead(200, { 'content-type': w ? 'text/javascript' : 'text/html' }); r.end(w ? js : page); }).listen(0, '127.0.0.1'); await new Promise((ok) => srv.once('listening', ok));
const url = `http://127.0.0.1:${srv.address().port}/`, { gzipSync } = await import('node:zlib'), { work } = await import('../web/worker.ts');
const n = (x, d = 1) => x.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
console.log(`lõi + bản đồ + hai thời kỳ gói lại: ${n(js.length / 1024, 0)} KB, gzip ${n(gzipSync(js).length / 1024, 0)} KB\n`);
const run = async (name, type, opt) => { const b = await type.launch({ headless: true, ...opt }); try { const p = await b.newPage(); await p.goto(url); return [name + ' ' + b.version(), await p.evaluate((a) => window.go(a), asks)]; } finally { await b.close(); } };
// Node và hai trình duyệt không chạy chồng nhau, để thời gian đo so được
const all = [['Node ' + process.version, asks.map(work)]];
for (const [name, type, opt] of [['Chrome', chromium, { channel: 'chrome' }], ['WebKit', webkit, {}]]) try { all.push(await run(name, type, opt)); } catch (e) { console.log(`${name}: không chạy được, ${String(e.message).split('\n')[0]}`); }
let ok = all.length > 1; const base = all[0][1];
console.log('nơi chạy | ván | mã băm | nạp lại từ ảnh chụp | tạo ván ms | ms mỗi giờ mô phỏng'); for (const [name, got] of all) for (const g of got) { const q = asks[g.id], same = g.hash === base[g.id].hash && g.back === g.hash; ok &&= same; console.log(`${name} | seed ${q.seed} ${q.era} ${q.people} người ${q.days} ngày | ${g.hash} ${same ? 'ĐẠT' : 'HỎNG'} | ${g.back === g.hash ? 'trùng' : 'LỆCH ' + g.back}, ${n(g.revive, 0)} ms | ${n(g.make, 0)} | ${n(g.perHour, 2)}`); }
console.log(`\nFirefox: máy không có, chưa thử`); console.log(ok ? 'ĐẠT' : 'HỎNG'); srv.close(); process.exit(ok ? 0 : 1);
