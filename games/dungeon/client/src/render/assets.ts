// Nạp model KayKit: cả gói gọn kit.glb (mỗi model 1 node "<pack>__<model>"), mỗi vật liệu thường có thêm một bản cho tường.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { soften } from '@hub/core/render/geometry.ts';
import { round } from '@hub/core/render/round.ts';
import { grit, shiny, surface, type Wall } from './materials.ts';
import { masonry, protruding } from './masonry.ts';
import { stone } from './stone.ts';

export interface Part { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; wall: THREE.MeshStandardMaterial; /** hình khác nhau theo chỗ đặt */ alt?: THREE.BufferGeometry[]; /** không đổ bóng */ flat?: boolean }
const parts = new Map<string, Part[]>();
let kit: Promise<void> | null = null;

/** độ tươi của bộ KayKit: màu gốc đã gắt, dưới đuốc cam mà còn kéo tươi thêm thì đồ gỗ thành nhựa đỏ */ const TONE = 0.92;
export function loadModels(onProgress?: (p: number) => void): Promise<void> {
  return (kit ??= loadGltf('/models/dungeon/kit.glb', (n, total) => onProgress?.(total ? n / total : 0)).then((g) => {
    const mats = new Map<THREE.Material, Pick<Part, 'mat' | 'wall'> & { brick: THREE.MeshStandardMaterial }>(), geos = new Map<string, THREE.BufferGeometry>();
    g.scene.updateMatrixWorld(true);
    for (const root of g.scene.children) {
      const list: Part[] = [], id = root.name.replace('__', '/'), built = /^dun\/(wall|pillar|column)/.test(id);
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const src = o.material as THREE.MeshStandardMaterial;
        let m = mats.get(src);
        if (!m) {
          const map = src.map;
          if (map) { map.anisotropy = 8; map.colorSpace = THREE.SRGBColorSpace; }
          const wall = (kind: Wall) => stone(surface({ map, color: src.color }, kind, TONE), { crack: 0, bump: 0.25, amount: 0.6 });
          mats.set(src, (m = { mat: grit(surface({ map, color: src.color }, false, TONE)), wall: wall(true), brick: wall('brick') }));
        }
        const key = `${o.geometry.uuid}:${o.matrixWorld.elements.join()}`;
        let geo = geos.get(key);
        if (!geo) geos.set(key, (geo = plain(o.geometry, o.matrixWorld, KIT_ATTRS)));
        list.push({ geo, mat: m.mat, wall: built ? m.brick : m.wall });
      });
      if (id.startsWith('dun/wall')) lay(id, list);
      parts.set(id, list);
    }
    onProgress?.(1);
  }));
}
/** đá xếp tường và sàn lát phiến, dựng một lần dùng suốt trang */
let blocks: { mat: THREE.MeshStandardMaterial; wall: THREE.MeshStandardMaterial } | null = null;
let paving: THREE.Material | null = null;
/** thay vữa phẳng của model tường bằng đá xếp; `dun/wall` có 4 biến thể */
function lay(id: string, list: Part[]): void {
  const n = id === 'dun/wall' ? 4 : 1, found: THREE.BufferGeometry[][] = [];
  for (const p of list) {
    const { bare, stones } = masonry(p.geo, n);
    p.geo = bare;
    if (stones.length) found.push(stones);
  }
  const grainy = { crack: 1, bump: 0.5, amount: 1 };
  blocks ??= { mat: stone(surface({ vertexColors: true }), grainy), wall: stone(surface({ vertexColors: true }, 'brick'), grainy) };
  for (const stones of found) list.push({ geo: stones[0], alt: stones, flat: true, ...blocks });
}
/** sàn lát phiến: đá ẩm, vũng nước soi được tường, đuốc và nhân vật */
export function pavingMat(): THREE.Material {
  return (paving ??= shiny(stone(surface({ vertexColors: true }), { crack: 1, bump: 0.55, amount: 1 }), { amount: 1, rim: 1.4, blur: 0.5, far: 7, wet: 0.75, calm: 0.8, steps: 8 }));
}
/** cỏ, đá vụn nhô trên ô sàn của model */
const decos = new Map<string, Part[]>();
export function decoOf(id: string): Part[] {
  let d = decos.get(id);
  if (!d) decos.set(id, (d = /weeds|rocks/.test(id) ? partsOf(id).flatMap((p) => { const geo = protruding(p.geo); return geo ? [{ ...p, geo, flat: true }] : []; }) : []));
  return d;
}
/** đồ tròn của KayKit ít cạnh quá nên viền gãy: thêm chừng này tam giác vào chỗ cong nhất */
const ROUND: Record<string, number> = {
  'dun/barrel_large': 900, 'dun/barrel_small_stack': 1100, 'dun/keg': 700, 'dun/plate_stack': 300, 'dun/bottle_A_green': 260, 'dun/torch_mounted': 220, 'dun/column': 120, 'dun/stool': 160, 'dun/plate_food_A': 300,
  'dun/candle_thin': 160, 'dun/candle_triple': 360, 'dun/shelf_small_candles': 240, 'hall/candle_thin': 160, 'hall/candle_triple': 360, 'hall/candle_melted': 160, 'hall/shrine_candles': 300,
  'hall/skull': 500, 'hall/skull_candle': 600, 'hall/bone_A': 260, 'hall/bone_B': 260, 'hall/bone_C': 260, 'gear/mug_empty': 260, 'gear/mug_full': 260, 'bone/Skeleton_Shield_Large_A': 300,
};
/** làm mềm khi món được dùng lần đầu: làm cả kho lúc nạp thì đứng trang */
const soft = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>(), softened = new Set<string>();
export function partsOf(id: string): Part[] {
  const p = parts.get(id);
  if (!p) throw new Error(`Chưa nạp model ${id}`);
  if (!softened.has(id)) {
    softened.add(id);
    for (const q of p) {
      if (q.alt) continue; // đá xếp đã có pháp tuyến riêng
      let g = soft.get(q.geo);
      if (!g) soft.set(q.geo, (g = soften(ROUND[id] ? round(q.geo, { budget: ROUND[id], crease: 50 }) : q.geo)));
      q.geo = g;
    }
  }
  return p;
}
/** Làm mềm trước các món sắp bày, nghỉ giữa chừng cho màn tải chạy tiếp: dồn vào lúc dựng tầng thì trang đứng 0,1 giây, máy yếu gấp mấy lần. */
export async function warmParts(ids: Iterable<string>): Promise<void> {
  let t = performance.now();
  for (const id of new Set(ids)) { partsOf(id); if (performance.now() - t > 12 && !document.hidden) { await new Promise((ok) => setTimeout(ok)); t = performance.now(); } }
}
/** Mesh rời của một model, cho món đồ cử động. */
export function modelMesh(id: string, wall = false): THREE.Group {
  const g = new THREE.Group();
  for (const p of partsOf(id)) {
    const m = new THREE.Mesh(p.geo, wall ? p.wall : p.mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

/** GLB màu đỉnh trong /models/dungeon (camp, objs, relics): tên node → một hình có chỉ số, số thực, đã nhân biến đổi trong node. Thiếu file thì trả bảng rỗng. */
const solids = new Map<string, Promise<Map<string, THREE.BufferGeometry>>>();
export function loadSolids(file: string): Promise<Map<string, THREE.BufferGeometry>> {
  let p = solids.get(file);
  if (!p) solids.set(file, (p = loadGltf(`/models/dungeon/${file}.glb`).then((g) => {
    const out = new Map<string, THREE.BufferGeometry>();
    g.scene.updateMatrixWorld(true);
    for (const node of g.scene.children) {
      const list: THREE.BufferGeometry[] = [];
      node.traverse((o) => { if (o instanceof THREE.Mesh) list.push(plain(o.geometry, o.matrixWorld, SOLID_ATTRS)); });
      const m = list.length > 1 ? mergeGeometries(list) : list[0];
      // extras của node (khớp hông thú) đi kèm hình
      if (m) { m.userData = node.userData; out.set(node.name, m); }
    }
    return out;
  }, (e) => { console.warn(e); return new Map(); })));
  return p;
}
/** viên ngọc đứng tạm chỗ di vật đang tải, cùng định dạng với loadSolids */
export function waitGem(r = 0.22): THREE.BufferGeometry {
  const src = new THREE.OctahedronGeometry(r);
  return plain(src, new THREE.Matrix4(), SOLID_ATTRS);
}
/** meshopt lượng tử hoá toạ độ: đổi về Float32 thì vật liệu cảnh dùng được và gộp chung được với hình dựng bằng code. Thiếu màu thì tô trắng. */
function plain(src: THREE.BufferGeometry, m: THREE.Matrix4, attrs: readonly (readonly [string, number])[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = src.attributes.position.count;
  for (const [name, size] of attrs) {
    const a = src.attributes[name], f = new Float32Array(n * size);
    for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) f[i * size + c] = a ? a.getComponent(i, c) : 1;
    g.setAttribute(name, new THREE.BufferAttribute(f, size));
  }
  g.setIndex(src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i));
  return g.applyMatrix4(m);
}
const KIT_ATTRS = [['position', 3], ['normal', 3], ['uv', 2]] as const, SOLID_ATTRS = [['position', 3], ['normal', 3], ['color', 3]] as const;
