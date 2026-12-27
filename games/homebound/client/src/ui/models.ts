// Món đồ (items.glb) và vật giao diện (hud.glb). Chưa có file thì giữ khối thay thế cùng tên, có model thì đổ vào đúng chỗ đó.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { ITEMS } from '../../../shared/data.ts';

const MODELS = '/models/homebound';
export const mat = (color: THREE.ColorRepresentation, rough = 0.5, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...o });
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const r = new THREE.Mesh(g, m); r.position.set(x, y, z); return r; };
export const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, n = 16) => mesh(new THREE.CylinderGeometry(r0, r1, h, n), m, x, y, z);

/** hình khác nhau cho từng món, để không chỉ phân biệt bằng màu */
const SHAPES: (() => THREE.BufferGeometry)[] = [
  () => new THREE.BoxGeometry(0.28, 0.06, 0.2), () => new THREE.DodecahedronGeometry(0.14), () => new THREE.TorusKnotGeometry(0.09, 0.03, 40, 6),
  () => new THREE.OctahedronGeometry(0.16), () => new THREE.SphereGeometry(0.13, 10, 8).scale(1, 0.75, 1), () => new THREE.ConeGeometry(0.16, 0.18, 12),
  () => new THREE.CapsuleGeometry(0.09, 0.12, 4, 10), () => new THREE.IcosahedronGeometry(0.14), () => new THREE.TorusGeometry(0.09, 0.055, 8, 12),
];
const protos = new Map<string, THREE.Group>();
/** nguyên mẫu gốc ở TÂM, vừa hộp 0,34 */
function proto(id: string): THREE.Group {
  let p = protos.get(id);
  if (!p) {
    const i = ITEMS.findIndex((x) => x.id === id);
    p = new THREE.Group();
    if (i >= 0) p.add(mesh(SHAPES[i](), mat(ITEMS[i].color, 0.45, { flatShading: true })));
    protos.set(id, p);
  }
  return p;
}
/** gộp cả cụm thành một lưới, màu nướng vào đỉnh: mỗi cụm một draw call */
export function bake(root: THREE.Object3D): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], v = new THREE.Vector3(), c = new THREE.Color(), n3 = new THREE.Matrix3();
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry, mt = m.material as THREE.MeshStandardMaterial, p = g.getAttribute('position'), nn = g.getAttribute('normal'), cc = mt.vertexColors ? g.getAttribute('color') : undefined;
    n3.getNormalMatrix(m.matrixWorld);
    for (let j = 0; j < (g.index ? g.index.count : p.count); j++) {
      const i = g.index ? g.index.getX(j) : j;
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nn, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z);
      c.copy(mt.color);
      if (cc) { c.r *= cc.getX(i); c.g *= cc.getY(i); c.b *= cc.getZ(i); }
      // phần tự sáng: nướng sáng hơn thay cho emissive
      if (mt.emissive && mt.emissive.getHex()) c.multiplyScalar(1 + (mt.emissiveIntensity ?? 1) * 0.5);
      col.push(c.r, c.g, c.b);
    }
  });
  const out = new THREE.BufferGeometry();
  for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]] as const) out.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  return out;
}
export const painted = mat(0xffffff, 0.5, { vertexColors: true });
/** cụm đứng yên: thay bằng một lưới */
export const merged = (...parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); return new THREE.Mesh(bake(g), painted); };

/** hình một lưới của món k; gọi lại `use` khi model thật về */
const users: (() => void)[] = [];
export function itemGeometry(k: number, use: (g: THREE.BufferGeometry) => void): void {
  const run = () => use(bake(proto(ITEMS[k].id)));
  run(); users.push(run);
}

/** mọi bản đã phát ra, để đổ model thật vào khi nạp xong */
const live: { id: string; g: THREE.Group }[] = [];
export function item(k: number): THREE.Group {
  const id = ITEMS[k].id, g = proto(id).clone(true);
  live.push({ id, g });
  return g;
}

const hudProtos = new Map<string, THREE.Object3D>(), waiting: { name: string; into: THREE.Group }[] = [];
/** vật của hud.glb, canh giữa; `fallback` hiện tới khi model có mặt */
export function prop(name: string, fallback: THREE.Object3D): THREE.Group {
  const g = new THREE.Group(); g.add(fallback);
  const p = hudProtos.get(name);
  if (p) fill(g, p); else waiting.push({ name, into: g });
  return g;
}
function fill(into: THREE.Group, p: THREE.Object3D) { into.clear(); into.add(p.clone(true)); }

let started = false;
export function loadModels(): void {
  if (started) return;
  started = true;
  loadGltf(`${MODELS}/items.glb`).then((g) => {
    for (const it of ITEMS) {
      const node = g.scene.getObjectByName(it.id);
      if (!node) continue;
      const wrap = new THREE.Group(), body = node.clone(true), glow = g.scene.getObjectByName(`${it.id}Glow`)?.clone(true);
      body.position.set(0, 0, 0); wrap.add(body);
      if (glow) { glow.position.set(0, 0, 0); glow.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat(it.color, 0.4, { emissive: it.color, emissiveIntensity: 0.7, vertexColors: true }); }); wrap.add(glow); }
      const c = new THREE.Box3().setFromObject(wrap).getCenter(new THREE.Vector3());
      for (const o of wrap.children) o.position.sub(c);
      const p = proto(it.id); p.clear(); p.add(...wrap.children);
    }
    for (const l of live) { l.g.clear(); for (const o of proto(l.id).children) l.g.add(o.clone(true)); }
    for (const u of users) u();
  }).catch(() => { /* chưa có: giữ khối */ });
  loadGltf(`${MODELS}/hud.glb`).then((g) => {
    for (const node of g.scene.children) {
      const n = node.clone(true); n.position.set(0, 0, 0);
      // kim quay quanh gốc của nó, còn lại canh giữa
      if (node.name !== 'dialHand') n.position.sub(new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3()));
      hudProtos.set(node.name, n);
    }
    for (const w of waiting.splice(0)) { const p = hudProtos.get(w.name); if (p) fill(w.into, p); }
  }).catch(() => { /* chưa có: giữ khối */ });
}
