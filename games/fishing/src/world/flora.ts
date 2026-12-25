// Cây, bụi, cỏ, đá bằng model Quaternius: mỗi bản một vị trí, màu, bậc chi tiết riêng, ngoài tầm nhìn không vẽ.
// Dùng BatchedMesh thay vì một InstancedMesh cho mỗi model + bậc: cả đảo chỉ còn 2 draw, three tự cắt từng bản theo camera.
import * as THREE from 'three';
import type { Assets } from '../contracts.ts';
import { vegMaterial } from './veg.ts';

type Family = 'palm' | 'tree' | 'bush' | 'fern' | 'grass' | 'rock';
/** [xa hơn mốc này dùng ~mid, xa hơn mốc này dùng ~low] (mét) */
const RANGE: Record<Family, [number, number]> = { palm: [14, 32], tree: [14, 32], bush: [8, 22], fern: [7, 18], grass: [8, 20], rock: [9, 24] };
/** khoảng trễ để bậc không nhấp nháy khi đứng ngay mốc */
const HYST = 1.5;
const family = (name: string): Family => name.replace(/\d+$/, '') as Family;
/** màu model bị khử để instanceColor quyết định màu theo bảng màu đảo (cọ và cây giữ thân nâu) */
const NEUTRAL = new Set<Family>(['bush', 'fern', 'grass', 'rock']);
/** đá, cọ, cây đổ bóng bằng bản thưa; bóng lên chính chúng sẽ lem nên không nhận */
const TALL = new Set<Family>(['palm', 'tree', 'rock']);

interface Model { lods: THREE.BufferGeometry[]; /** cỡ bản đầy đủ */ w: number; h: number; d: number; /** hướng tán lệch khỏi gốc (rad), NaN = tán thẳng */ lean: number }
const cache = new WeakMap<Assets, Map<string, Model>>();

/** cỏ xa: vài lá tam giác, cao 1 m để co theo bản đầy đủ */
function blades(w: number, h: number): THREE.BufferGeometry {
  const P: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, r = w * 0.22 * (i ? 1 : 0), x = Math.cos(a) * r, z = Math.sin(a) * r, t = h * (i ? 0.62 + (i % 3) * 0.14 : 1), k = w * 0.13;
    P.push(x - Math.sin(a) * k, 0, z + Math.cos(a) * k, x + Math.sin(a) * k, 0, z - Math.cos(a) * k, x + Math.cos(a) * w * 0.3, t, z + Math.sin(a) * w * 0.3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  // pháp tuyến ngửa lên để lá không tối sầm khi quay lưng về nắng
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.3, 1, n.getZ(i) * 0.3);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.length).fill(1), 3));
  g.setIndex([...Array(P.length / 3).keys()]);
  return g;
}

function prepare(assets: Assets, name: string): Model {
  let map = cache.get(assets);
  if (!map) cache.set(assets, (map = new Map()));
  const hit = map.get(name);
  if (hit) return hit;
  const fam = family(name);
  const find = (...names: string[]) => {
    for (const n of names) try { return assets.prop(n); } catch { /* chưa có nút này */ }
    return assets.prop(name);
  };
  const full = assets.prop(name);
  full.computeBoundingBox();
  const bb = full.boundingBox!, size = bb.getSize(new THREE.Vector3()), h = bb.max.y;
  // tâm tán so với gốc: cọ nghiêng về một phía
  let cx = 0, cz = 0, cn = 0;
  const p = full.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.75) { cx += p.getX(i); cz += p.getZ(i); cn++; }
  cx /= cn || 1; cz /= cn || 1;

  let mean = 0;
  const c0 = full.attributes.color, lum = (c: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => 0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i);
  for (let i = 0; i < c0.count; i++) mean += lum(c0, i);
  mean = mean / c0.count || 1;

  const ready = (src: THREE.BufferGeometry, neutral: boolean) => {
    const g = src.clone(), q = g.attributes.position, c = g.attributes.color, w = new Float32Array(q.count);
    if (neutral) for (let i = 0; i < c.count; i++) { const k = 0.3 + 0.7 * Math.min(2.2, lum(c, i) / mean); c.setXYZ(i, k, k, k); }
    for (let i = 0; i < q.count; i++) { // trọng số đung đưa, gốc đứng yên
      const x = q.getX(i), y = Math.max(0, q.getY(i)), z = q.getZ(i);
      if (fam === 'palm' || fam === 'tree') { const t = y / h; w[i] = t * t * 0.55 + (t > 0.6 ? Math.hypot(x - cx, z - cz) * 0.16 : 0); }
      else if (fam === 'grass') w[i] = y * 0.4;
      else if (fam === 'bush') w[i] = y * 0.12;
      else if (fam === 'fern') w[i] = Math.hypot(x, z) * 0.14;
    }
    g.setAttribute('sway', new THREE.BufferAttribute(w, 1));
    return g;
  };
  const neutral = NEUTRAL.has(fam);
  // cỏ nhiều bản: gần dùng ~mid, vừa ~low, xa chỉ còn vài lá tam giác
  const grass = fam === 'grass';
  const model: Model = {
    lods: [
      ready(grass ? find(`${name}~mid`) : full, neutral),
      ready(grass ? find(`${name}~low`) : find(`${name}~mid`, `${name}~far`), neutral),
      grass ? ready(blades(Math.max(size.x, size.z), h), false) : ready(find(`${name}~low`, `${name}~far`), neutral),
    ],
    w: size.x, h, d: size.z,
    lean: Math.hypot(cx, cz) > 0.25 ? Math.atan2(cz, cx) : NaN,
  };
  map.set(name, model);
  return model;
}

interface Item { name: string; x: number; y: number; z: number; ry: number; sx: number; sy: number; sz: number; color: THREE.Color }

/** material dùng chung giữa các lần đổi đảo */
let leaf: THREE.MeshStandardMaterial | null = null;
export const floraMaterial = (time: { value: number }) => (leaf ??= vegMaterial(time));

export interface Flora { group: THREE.Group; update(eye: THREE.Vector3): void }

export function createFlora(assets: Assets, time: { value: number }) {
  const items: Item[] = [];
  const put = (name: string, x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number, hex: number, k = 1) => {
    items.push({ name, x, y, z, ry, sx, sy, sz, color: new THREE.Color(hex).multiplyScalar(k) });
  };

  function finish(): Flora {
    const group = new THREE.Group(), mat = floraMaterial(time);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const compose = (it: Item) => M.compose(P.set(it.x, it.y, it.z), Q.setFromAxisAngle(UP, it.ry), S.set(it.sx, it.sy, it.sz));
    const batches = [true, false].map((tall) => {
      const list = items.filter((it) => TALL.has(family(it.name)) === tall);
      if (!list.length) return null;
      const names = [...new Set(list.map((it) => it.name))], geos = names.flatMap((n) => prepare(assets, n).lods);
      const mesh = new THREE.BatchedMesh(list.length, geos.reduce((s, g) => s + g.attributes.position.count, 0), geos.reduce((s, g) => s + g.index!.count, 0), mat);
      mesh.sortObjects = false; mesh.frustumCulled = false; mesh.receiveShadow = !tall;
      const ids = new Map(names.map((n) => [n, prepare(assets, n).lods.map((g) => mesh.addGeometry(g))]));
      const state = list.map((it) => {
        const geo = ids.get(it.name)!, id = mesh.addInstance(geo[2]);
        mesh.setMatrixAt(id, compose(it)); mesh.setColorAt(id, it.color);
        return { it, id, geo, level: 2, range: RANGE[family(it.name)] };
      });
      group.add(mesh);
      return { mesh, state };
    }).filter((b) => !!b);

    // bóng đổ: bản thưa nhất, chỉ vẽ ở lượt bóng (count = 0 ở lượt chính), kể cả bản đang nằm sau lưng
    for (const name of new Set(items.map((it) => it.name))) {
      if (!TALL.has(family(name))) continue;
      const list = items.filter((it) => it.name === name);
      const proxy = new THREE.InstancedMesh(prepare(assets, name).lods[2].clone(), mat, list.length);
      list.forEach((it, i) => proxy.setMatrixAt(i, compose(it)));
      proxy.castShadow = true; proxy.frustumCulled = false; proxy.count = 0;
      proxy.onBeforeShadow = () => { proxy.count = list.length; };
      proxy.onAfterShadow = () => { proxy.count = 0; };
      group.add(proxy);
    }

    const last = new THREE.Vector3(1e9, 0, 0);
    return {
      group,
      update(eye) {
        if (last.distanceToSquared(eye) < 1) return;
        last.copy(eye);
        for (const { mesh, state } of batches) for (let i = 0; i < state.length; i++) {
          const s = state[i], d = Math.hypot(s.it.x - eye.x, s.it.y - eye.y, s.it.z - eye.z), [near, far] = s.range;
          // lên bậc thưa phải vượt mốc thêm HYST, về bậc mịn phải lùi qua mốc HYST
          const level = d > far + (s.level < 2 ? HYST : -HYST) ? 2 : d > near + (s.level < 1 ? HYST : -HYST) ? 1 : 0;
          if (level !== s.level) mesh.setGeometryIdAt(s.id, s.geo[(s.level = level)]);
        }
      },
    };
  }

  return { put, finish, model: (name: string) => prepare(assets, name) };
}
