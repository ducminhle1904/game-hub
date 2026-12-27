// Năm GLB tự dựng của đợt 1: haiau, cockpit, jumpship, turtle, hud (models/{tên}*.py; cockpit ở cockpit/*.py). Gọi ở cuối build-homebound.mjs, hoặc
// chạy riêng bằng node, thêm tên GLB để chỉ dựng cái đó, `cockpit/<món>` để dựng thử một món ra OUT_DIR. Toạ độ trong models/*.py là toạ độ thật trong game, AT dời gốc từng node về chỗ của nó;
// cockpit/*.py dựng quanh gốc từng món (mặt trước +Z), AT là chỗ đặt, YAW là góc xoay (độ).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer';
import { save, tris } from './lib.mjs';
import { built, root } from '../dungeon/pack.mjs';

const HEAD = [0, 1.4, 6], CARRY = [0, 0, 0];
const AT = {
  haiau: {
    podIn: [0, 0, 17.4],
  },
  cockpit: {
    helm: [0, 0, -18.4], lever: [2.1, 0.9, -19.72], radio: [-2.2, 0.91, -19.66], locker: [4.12, 0, -19.3], panel: [-4.2, 0, -19.37],
  },
  jumpship: { nose: CARRY, engine: CARRY, cell: CARRY, cellGlow: CARRY },
  turtle: { turtleHead: HEAD, turtleEye: HEAD },
  hud: { dialHand: [0, 0.15, 0.036] },
};

const YAW = { locker: -28, panel: 28 };

/** đặt một món cockpit: xoay quanh trục đứng, làm tròn vị trí về bội 1/4096 m (file nén nhỏ hẳn) */
function turn(g, deg) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  for (const k of ['pos', 'nrm']) for (let i = 0; i < g[k].length; i += 3) { const x = g[k][i], z = g[k][i + 2]; g[k][i] = x * c + z * s; g[k][i + 2] = -x * s + z * c; }
  g.pos = g.pos.map((v) => Math.round(v * 4096) / 4096);
}

async function heroes(names) {
  // món đang sửa: dựng mình nó, file viết dở của món khác không làm hỏng; trong game chỗ các món kia để trống
  const only = names.filter((n) => n.startsWith('cockpit/')).map((n) => n.slice(8)), files = names.map((n) => (n.startsWith('cockpit/') ? 'cockpit' : n));
  const bad = files.find((n) => !Object.hasOwn(AT, n)) ?? only.find((n) => !Object.hasOwn(AT.cockpit, n));
  if (bad !== undefined) throw new Error(`Không có "${bad}": chọn trong ${Object.keys(AT).join(', ')}, hoặc cockpit/<${Object.keys(AT.cockpit).join('|')}>`);
  if (only.length && !process.env.OUT_DIR) throw new Error('Dựng một món thì cockpit.glb thiếu các món kia: đặt OUT_DIR ra chỗ tạm, đừng ghi đè model đang dùng');
  await MeshoptEncoder.ready;
  for (const [file, at] of Object.entries(AT)) {
    if (names.length && !files.includes(file)) continue;
    // chỉ dựng file .py của GLB này: liên kết sang thư mục tạm
    const desk = file === 'cockpit', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'homebound-')), from = path.join(import.meta.dirname, desk ? 'cockpit' : 'models');
    const mine = (f) => (desk ? !only.length || only.includes(f.slice(0, -3)) : f.startsWith(file));
    for (const f of fs.readdirSync(from)) if (f.endsWith('.py') && mine(f)) fs.symlinkSync(path.join(from, f), path.join(dir, f));
    if (!desk && file !== 'haiau') fs.symlinkSync(path.join(from, 'haiau_lib.py'), path.join(dir, 'haiau_lib.py'));
    const list = built(path.relative(path.join(root, 'tools/dungeon'), dir));
    fs.rmSync(dir, { recursive: true });
    await save(list.map(([name, g]) => {
      let o = at[name];
      if (desk) {
        const item = name.replace(/(Edge|Base)$/, '');
        o = at[item];
        turn(g, YAW[item] ?? 0);
      } else if (o) g.pos = g.pos.map((v, i) => v - o[i % 3]);
      return { name, g, at: o };
    }), `${file}.glb`);
    console.log(file, list.reduce((s, [, g]) => s + tris(g), 0), 'tam giác');
  }
}

// nạp file là dựng luôn: build-homebound.mjs chỉ cần import, chạy riêng bằng node cũng vậy
await heroes(process.argv[1] === import.meta.filename ? process.argv.slice(2) : []);
