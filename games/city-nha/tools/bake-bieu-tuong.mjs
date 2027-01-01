// heroes/*.py -> ../assets/bieu-tuong.glb. Mỗi prop một node: tên, tênGlow (tự sáng), tênPane (kính), tênMetal (thép bóng); mỗi mesh có tới ba primitive là ba bậc xa gần. Dựng hai lần phải trùng từng byte.
//   node bake-bieu-tuong.mjs [thư mục ra]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
import { index, io } from '../../../packages/assets/tools/dungeon/pack.mjs';
const here = import.meta.dirname, need = createRequire(path.resolve(here, '../../../packages/assets/package.json')), { Document, Logger } = need('@gltf-transform/core'), { quantize } = need('@gltf-transform/functions'), { EXTMeshoptCompression: X } = need('@gltf-transform/extensions'), { MeshoptEncoder, MeshoptSimplifier: S } = need('meshoptimizer'); await S.ready;
/** bậc xa: gộp đỉnh, chỉ nới sai số khi nhìn từ xa; `ti` là phần tam giác muốn giữ, `sai` là mét */
function thin(g, ti, sai) { const P = new Float32Array(g.pos), A = new Float32Array(P.length * 2); for (let i = 0; i < P.length / 3; i++) for (let k = 0; k < 3; k++) { A[i * 6 + k] = g.nrm[i * 3 + k]; A[i * 6 + 3 + k] = g.col[i * 3 + k]; } const [idx] = S.simplifyWithAttributes(new Uint32Array(g.idx), P, 3, A, 6, [0.15, 0.15, 0.15, 0.7, 0.7, 0.7], null, Math.max(24, Math.round(g.idx.length / 3 * ti)) * 3, sai, ['Prune', 'Permissive', 'ErrorAbsolute']); return idx; }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bieu-tuong-')); execFileSync(path.join(here, 'bpy.sh'), [path.resolve(here, '../../../packages/assets/tools/run-heroes.py'), tmp, path.join(here, 'heroes')], { stdio: ['ignore', 'ignore', 'inherit'] });
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(); doc.setLogger(new Logger(Logger.Verbosity.ERROR)); let sum = 0;
for (const name of JSON.parse(fs.readFileSync(path.join(tmp, 'heroes.json'), 'utf8'))) {
  const b = fs.readFileSync(path.join(tmp, `${name}.out`)), g = index(new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)), acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
  const at = [acc('VEC3', new Float32Array(g.pos)), acc('VEC3', new Float32Array(g.nrm)), acc('VEC3', new Float32Array(g.col))], L = /^(schooner|lobster|wheelCabin|millArm|ladderCar)/.test(name) ? [g.idx] : [g.idx, thin(g, 0.42, 0.12), thin(g, 0.13, 0.6)]; // các bậc dùng chung đỉnh, chỉ khác chỉ số
  const M = doc.createMesh(name); for (const idx of L) { M.addPrimitive(doc.createPrimitive().setAttribute('POSITION', at[0]).setAttribute('NORMAL', at[1]).setAttribute('COLOR_0', at[2]).setIndices(acc('SCALAR', new Uint32Array(idx)))); sum += idx.length / 3; } scene.addChild(doc.createNode(name).setMesh(M));
  console.log(name.padEnd(16), L.map((g) => g.length / 3).join(' / '), 'tam giác');
}
await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 })); doc.createExtension(X).setRequired(true).setEncoderOptions({ method: X.EncoderMethod.QUANTIZE }); void MeshoptEncoder; // hàm `meshopt()` có sẵn tách đỉnh dùng chung ra từng bậc nên nặng gấp đôi
const out = path.join(process.argv[2] ?? path.join(here, '../assets'), 'bieu-tuong.glb'); await io.write(out, doc); fs.rmSync(tmp, { recursive: true }); console.log('tổng', sum, 'tam giác', (fs.statSync(out).size / 1024).toFixed(0), 'KB', out);
