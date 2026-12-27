// Đồ trại người chơi đứng sát, dựng ở camp/*.py (gốc ở tâm đáy, mặt trước +Z trong game). nearby() trả [tên, khối] cho build-homebound.mjs.
// Dựng thử một món: OUT_DIR=<chỗ tạm> node tools/homebound/camp.mjs <món> ...: chép camp.glb (món n_*: nodes.glb) đang dùng rồi thay riêng các node của món đó.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer';
import { accessor, colors, tris, write } from './lib.mjs';
import { built, io, root } from '../dungeon/pack.mjs';

const from = path.join(import.meta.dirname, 'camp');

export function nearby(only = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'homebound-'));
  for (const f of fs.readdirSync(from)) if (f.endsWith('.py') && (!only.length || only.includes(f.slice(0, -3)))) fs.symlinkSync(path.join(from, f), path.join(dir, f));
  const list = built(path.relative(path.join(root, 'tools/dungeon'), dir));
  fs.rmSync(dir, { recursive: true });
  // vị trí chẵn 1/4096 m: mắt không thấy, file nén nhỏ hẳn
  for (const [, g] of list) g.pos = g.pos.map((v) => Math.round(v * 4096) / 4096);
  return list;
}

if (process.argv[1] === import.meta.filename) {
  const only = process.argv.slice(2), bad = only.find((n) => !fs.existsSync(path.join(from, `${n}.py`)));
  if (bad || !only.length) throw new Error(`Cần tên món có trong camp/: ${fs.readdirSync(from).filter((f) => f.endsWith('.py')).map((f) => f.slice(0, -3)).join(', ')}`);
  if (!process.env.OUT_DIR) throw new Error('Đặt OUT_DIR ra chỗ tạm: lệnh này chỉ để dựng thử, dựng thật thì chạy build-homebound.mjs');
  await MeshoptEncoder.ready;
  const list = nearby(only);
  for (const [file, mine] of [['camp.glb', (n) => !n.startsWith('n_')], ['nodes.glb', (n) => n.startsWith('n_')]]) {
    if (!only.some(mine)) continue;
    const doc = await io.read(path.join(root, 'public/models/homebound', file)), nodes = doc.getRoot().listNodes(), acc = accessor(doc), mat = doc.getRoot().listMaterials()[0];
    for (const name of only.filter(mine)) for (const n of nodes) if (n.getName().startsWith(`${name}Glow`)) n.dispose();
    for (const [name, g] of list.filter(([n]) => mine(n))) {
      const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint16Array(g.idx)))
        .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nrm))).setAttribute('COLOR_0', acc('VEC3', colors(g.col), true));
      const mesh = doc.createMesh(name).addPrimitive(prim), old = nodes.find((n) => !n.isDisposed() && n.getName() === name);
      if (old) old.setMesh(mesh); else doc.getRoot().listScenes()[0].addChild(doc.createNode(name).setMesh(mesh));
      console.log(' ', name.padEnd(22), tris(g), 'tam giác');
    }
    await write(doc, file, true);
  }
}
