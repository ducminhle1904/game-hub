// heroes/*.py -> ../assets/bieu-tuong.glb. Mỗi prop một node: tên, tênGlow (tự sáng), tênPane (kính). Dựng hai lần phải trùng từng byte.
//   node bake-bieu-tuong.mjs [thư mục ra]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
import { index, io } from '../../../packages/assets/tools/dungeon/pack.mjs';
const here = import.meta.dirname, need = createRequire(path.resolve(here, '../../../packages/assets/package.json')), { Document, Logger } = need('@gltf-transform/core'), { meshopt } = need('@gltf-transform/functions'), { MeshoptEncoder } = need('meshoptimizer');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bieu-tuong-')); execFileSync(path.join(here, 'bpy.sh'), [path.resolve(here, '../../../packages/assets/tools/run-heroes.py'), tmp, path.join(here, 'heroes')], { stdio: ['ignore', 'ignore', 'inherit'] });
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(); doc.setLogger(new Logger(Logger.Verbosity.ERROR)); let sum = 0;
for (const name of JSON.parse(fs.readFileSync(path.join(tmp, 'heroes.json'), 'utf8'))) {
  const b = fs.readFileSync(path.join(tmp, `${name}.out`)), g = index(new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)), acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
  const p = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nrm))).setAttribute('COLOR_0', acc('VEC3', new Float32Array(g.col))).setIndices(acc('SCALAR', new Uint32Array(g.idx)));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p))); sum += g.idx.length / 3; console.log(name.padEnd(16), g.idx.length / 3, 'tam giác', g.pos.length / 3, 'đỉnh');
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 })); const out = path.join(process.argv[2] ?? path.join(here, '../assets'), 'bieu-tuong.glb'); await io.write(out, doc); fs.rmSync(tmp, { recursive: true }); console.log('tổng', sum, 'tam giác', (fs.statSync(out).size / 1024).toFixed(0), 'KB', out);
