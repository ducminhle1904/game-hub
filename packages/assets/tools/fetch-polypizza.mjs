// Tải model CC0 từ poly.pizza vào .assets-raw/ (hoặc RAW_DIR) (bỏ qua file đã có) và ghi CREDITS.md.
import fs from 'node:fs';
import { PROPS, ACTORS } from './polypizza-list.mjs';

const RAW = process.env.RAW_DIR ?? '.assets-raw';
fs.mkdirSync(RAW, { recursive: true });
const metaFile = `${RAW}/meta.json`;
const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
const jobs = Object.entries({ ...PROPS, ...ACTORS }).map(([name, [id]]) => ({ name, id })).filter((j) => meta[j.name]?.id !== j.id || !fs.existsSync(`${RAW}/${j.name}.glb`));
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
let failed = 0;
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let j; (j = jobs.shift()); ) {
    try {
      const html = await (await get(`https://poly.pizza/m/${j.id}`)).text();
      if (!html.includes('CC0 1.0')) throw new Error('không phải CC0');
      const url = html.match(/https:\/\/static\.poly\.pizza\/[\w%-]+\.glb/)?.[0];
      const title = html.match(/<title[^>]*>([^<]*)/)?.[1] ?? j.name;
      fs.writeFileSync(`${RAW}/${j.name}.glb`, Buffer.from(await (await get(url)).arrayBuffer()));
      meta[j.name] = { id: j.id, title };
      await new Promise((r) => setTimeout(r, 700));
    } catch (e) { failed++; console.error('LỖI', j.name, e.message); }
  }
}));
fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1));
fs.writeFileSync('CREDITS.md', `# Model 3D\n\nTất cả đều CC0 1.0, tải từ poly.pizza.\n\n${Object.entries(meta).filter(([n]) => PROPS[n] || ACTORS[n]).sort().map(([n, m]) => `- \`${n}\`: [${m.title.trim()}](https://poly.pizza/m/${m.id})`).join('\n')}\n`);
console.log(Object.keys(meta).length, 'model,', failed, 'lỗi');
if (failed) process.exitCode = 1;
