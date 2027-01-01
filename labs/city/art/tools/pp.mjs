// Tải model từ poly.pizza, chỉ nhận trang có ghi CC0. Cách làm chép từ packages/assets/tools/fetch-polypizza.mjs.
import fs from 'node:fs';
const RAW = '/private/tmp/city/art/raw/pp', L = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const mf = `${RAW}/meta.json`, meta = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : {};
const jobs = Object.entries(L).filter(([n]) => !fs.existsSync(`${RAW}/${n}.glb`));
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${r.status}`); return r; };
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift()); ) { const [n, id] = j; try {
  const h = await (await get(`https://poly.pizza/m/${id}`)).text(); const cc0 = h.includes('CC0 1.0'); const by = h.match(/CC-BY[^<"]{0,8}/)?.[0];
  meta[n] = { id, cc0, title: h.match(/<title[^>]*>([^<]*)/)?.[1] };
  if (!cc0) { console.log('BỎ', n, by ?? 'không CC0'); continue; }
  fs.writeFileSync(`${RAW}/${n}.glb`, Buffer.from(await (await get(h.match(/https:\/\/static\.poly\.pizza\/[\w%-]+\.glb/)[0])).arrayBuffer())); console.log('ok', n);
  await new Promise((r) => setTimeout(r, 400)); } catch (e) { console.log('LỖI', n, e.message); } } }));
fs.writeFileSync(mf, JSON.stringify(meta, null, 1));
