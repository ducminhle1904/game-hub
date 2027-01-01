// Nạp model KayKit: cả gói gọn kit.glb (mỗi model 1 node "<pack>__<model>"), mỗi vật liệu thường có thêm một bản cho tường.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { surface } from './materials.ts';

export interface Part { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; wall: THREE.MeshStandardMaterial }
const parts = new Map<string, Part[]>();
let kit: Promise<void> | null = null;

export function loadModels(onProgress?: (p: number) => void): Promise<void> {
  return (kit ??= loadGltf('/models/dungeon/kit.glb', (n, total) => onProgress?.(total ? n / total : 0)).then((g) => {
    const mats = new Map<THREE.Material, Omit<Part, 'geo'>>(), geos = new Map<string, THREE.BufferGeometry>();
    g.scene.updateMatrixWorld(true);
    for (const root of g.scene.children) {
      const list: Part[] = [];
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const src = o.material as THREE.MeshStandardMaterial;
        let m = mats.get(src);
        if (!m) {
          const map = src.map;
          if (map) { map.anisotropy = 8; map.colorSpace = THREE.SRGBColorSpace; }
          mats.set(src, (m = { mat: surface({ map, color: src.color }), wall: surface({ map, color: src.color }, true) }));
        }
        const key = `${o.geometry.uuid}:${o.matrixWorld.elements.join()}`;
        let geo = geos.get(key);
        if (!geo) geos.set(key, (geo = plain(o.geometry, o.matrixWorld, KIT_ATTRS)));
        list.push({ geo, ...m });
      });
      parts.set(root.name.replace('__', '/'), list);
    }
    onProgress?.(1);
  }));
}
export function partsOf(id: string): Part[] {
  const p = parts.get(id);
  if (!p) throw new Error(`Chưa nạp model ${id}`);
  return p;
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
