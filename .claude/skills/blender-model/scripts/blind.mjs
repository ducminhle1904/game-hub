// Trộn ảnh cho người chấm mù: node blind.mjs <thư mục ra> <món>=<tiền tố ảnh bản 1>,<tiền tố ảnh bản 2> ...
//   node blind.mjs /tmp/cham/v2 radio=/tmp/anh/radio-moi,/tmp/anh/radio-cu
// Mỗi bản gồm các ảnh <tiền tố>-1.png, -2.png...: 1 là góc người chơi, còn lại là góc chéo. Ra <món>-A1.png, <món>-B1.png..., A và B tráo ngẫu nhiên.
// Đáp án ghi ra <thư mục ra>.key.json, nằm ngoài thư mục đưa cho người chấm.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';

const [out, ...items] = process.argv.slice(2), key = {};
if (!items.length) { console.error('cách dùng: blind.mjs <thư mục ra> <món>=<tiền tố 1>,<tiền tố 2> ...'); process.exit(2); }
const shots = (prefix) => {
  const dir = path.dirname(prefix), name = `${path.basename(prefix)}-`;
  return fs.readdirSync(dir).filter((f) => f.startsWith(name) && /^\d+\.png$/.test(f.slice(name.length))).sort((a, b) => parseInt(a.slice(name.length)) - parseInt(b.slice(name.length))).map((f) => path.join(dir, f));
};
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const item of items) {
  const [name, pair] = item.split('='), sets = pair.split(',');
  if (randomInt(2)) sets.reverse();
  const [a, b] = sets.map(shots);
  // lệch số ảnh là lộ bản nào mới
  if (!a.length || a.length !== b.length) { console.error(`${name}: ${sets[0]} có ${a.length} ảnh, ${sets[1]} có ${b.length} ảnh, phải bằng nhau`); process.exit(1); }
  [a, b].forEach((list, k) => list.forEach((f, i) => fs.copyFileSync(f, path.join(out, `${name}-${'AB'[k]}${i + 1}.png`))));
  key[name] = { A: sets[0], B: sets[1] };
}
fs.writeFileSync(`${out.replace(/\/+$/, '')}.key.json`, JSON.stringify(key, null, 1));
console.log(`${fs.readdirSync(out).length} ảnh ở ${out}`);
