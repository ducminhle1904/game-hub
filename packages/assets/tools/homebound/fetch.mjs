// Tải model CC0 Quaternius từ poly.pizza vào ~/git/game-assets-raw/homebound (bỏ qua file đã có).
// Một luồng, nghỉ 1,5 giây giữa hai lần gọi: nhanh hơn là trang trả 429.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const RAW = process.env.RAW_DIR ?? path.join(os.homedir(), 'git/game-assets-raw/homebound');
export const MODELS = {
  k07: ['ejdkcNgMpr', 'Round Rover'], k14: ['zbtPq4dOJL', 'Astronaut (hồng hạc)'], k15: ['OgeSH89Nmx', 'Astronaut (ong)'], k16: ['0D54W8yfrA', 'Astronaut (ếch)'],
  k26: ['s0joFFrQoy', 'Plant'], k27: ['HtpdTh3Ld6', 'Rock'], k29: ['b7gRkv0cEa', 'Rock'], k31: ['d2VWOdthtR', 'Rock Large'], k33: ['R2UjZAX3By', 'Rock'],
  k39: ['ah89Y79JdT', 'Solar Panel'], k42: ['Db4UVcNWnF', 'Grass'], k44: ['1dh0EFL5gl', 'Pickup Crate'], k45: ['jhvntkgHU3', 'Pickup Jar'],
  k48: ['0bVHWZZnNg', 'Tree Light'], k56: ['om4BJAL82T', 'Tree Light'], k57: ['5UyIxT1CkJ', 'House Open'], k59: ['czV0Ck0h2G', 'Tree Swirl'],
  k60: ['w8v6HfZzpE', 'House Single'], k61: ['V7XQDxF8JC', 'Roof Radar'], k62: ['iLxXSXIx2t', 'Tree Swirl'], k67: ['VwXvoIpCHP', 'Plant'],
  k70: ['T7Ge6maWq4', 'Geodesic Dome'], k75: ['18Uxrb2dIc', 'Planet'], k76: ['pHZz4EMvVM', 'Planet'], k77: ['UyH95ZAeJ2', 'Base Large'], k78: ['9g1aIbfR9Y', 'Planet'],
  thief: ['LWKmS30Xxl', 'Mushnub'], robot: ['QCm7qe9uNJ', 'Animated Robot'],
  spiky: ['IoWG5F9WUc', 'Green Spiky Blob'],
};

const get = async (u) => {
  await new Promise((r) => setTimeout(r, 1500));
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return r;
};

export async function fetchMissing() {
  fs.mkdirSync(RAW, { recursive: true });
  for (const [name, [id]] of Object.entries(MODELS)) {
    const file = path.join(RAW, `${name}.glb`);
    if (fs.existsSync(file)) continue;
    const html = await (await get(`https://poly.pizza/m/${id}`)).text();
    if (!html.includes('CC0 1.0')) throw new Error(`${name}: không phải CC0`);
    const url = html.match(/https:\/\/static\.poly\.pizza\/[\w%-]+\.glb/)?.[0];
    fs.writeFileSync(file, Buffer.from(await (await get(url)).arrayBuffer()));
    console.log('đã tải', name);
  }
}
