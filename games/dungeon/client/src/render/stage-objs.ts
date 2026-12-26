// Hình và chuyển động của từng món tương tác. Hình dựng bằng code được nhớ theo tên, dùng chung mọi tầng nên đổi tầng không tốn thêm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { damp, rng, wrap } from '@hub/core/math.ts';
import { CUES } from '../../../shared/tricks.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import type { ObjDef, ObjKind } from '../../../shared/types.ts';
import { modelMesh } from './assets.ts';
import { U } from './cutaway.ts';
import { glow, MAT } from './materials.ts';

/** vị trí món theo id, cho hiệu ứng chỉ biết id (gõ nắp, tắt nến, chỉ cổng) */
export const OBJ_AT = new Map<number, { x: number; z: number }>();
/** quan tài đang bị gõ: id → giây còn rung */
export const KNOCKS = new Map<number, number>();
const geos = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry[]): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = smoothByAngle(merge(make()), 42)));
  return g;
}
const rand = rng(11);
type V3 = [number, number, number];
/** khối hộp mép bo */
const slab = (w: number, h: number, d: number, hex: number, x = 0, y = 0, z = 0, ry = 0, r = 0.07) =>
  place(paint(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)), hex, 0.05, rand), x, y, z, ry);
const tube = (r0: number, r1: number, h: number, hex: number, x = 0, y = 0, z = 0, seg = 16, rx = 0, rz = 0) =>
  place(paint(new THREE.CylinderGeometry(r0, r1, h, seg), hex, 0.06, rand), x, y, z, 0, 1, rx, rz);
const ball = (r: number, hex: number, x: number, y: number, z: number, s: V3 = [1, 1, 1]) => place(paint(new THREE.SphereGeometry(r, 12, 8), hex, 0.05, rand), x, y, z, 0, s);
const ring = (r: number, t: number, hex: number, x = 0, y = 0, z = 0, rx = 0) => place(paint(new THREE.TorusGeometry(r, t, 6, 28), hex, 0.04, rand), x, y, z, 0, 1, rx);

const STONE = 0x6d6784, STONE2 = 0x8a84a0, DARK = 0x35314a, BRONZE = 0xc08a45, IRON = 0x55566e, WOOD = 0x8a5634, RED = 0xc8412f;

function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = !(m instanceof THREE.MeshBasicMaterial);
  parent.add(o);
  return o;
}

export interface ObjView {
  readonly def: ObjDef;
  readonly root: THREE.Group;
  st: number; v: number;
  /** đang khiêng hoặc đang bay: Stage giữ vị trí */ held: boolean;
  set(st: number, v: number, snap: boolean): void;
  update?(dt: number, t: number): void;
  /** vỡ thành mảnh màu này khi mất */ shards?: number;
  /** bán kính vòng sáng khi được trỏ tới */ mark: number;
}

const MARK: Partial<Record<ObjKind, number>> = { glass: 1.5, candle: 1.3, cloth: 1.1, door: 2.2, crack: 2.2, stairs: 2.1, camp: 1.4, chest: 1.3, altar: 1.3, plate: 1.4 };
type Build = (v: ObjView) => void;
/** hệ số bám 0..1 theo trạng thái, snap thì tới ngay */
function follow(v: ObjView, rate: number, target: () => number, apply: (k: number, t: number, dt: number) => void): void {
  let k = target(), snapNext = true;
  const set = v.set;
  v.set = (st, val, snap) => { set.call(v, st, val, snap); if (snap) snapNext = true; };
  const up = v.update;
  v.update = (dt, t) => {
    up?.(dt, t);
    k = snapNext ? target() : k + (target() - k) * damp(rate, dt);
    snapNext = false;
    apply(k, t, dt);
  };
}

const BUILD: Record<ObjKind, Build> = {
  gate: (v) => {
    mesh(geo('gate', () => {
      const out: THREE.BufferGeometry[] = [];
      for (const s of [-1, 1]) out.push(slab(0.55, 0.35, 0.8, DARK, s * 1.35, 0.17), slab(0.42, 2.3, 0.6, STONE, s * 1.35, 1.45), slab(0.56, 0.22, 0.74, STONE2, s * 1.35, 2.68));
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; out.push(place(paint(new RoundedBoxGeometry(0.58, 0.42, 0.62, 2, 0.07), i % 2 ? STONE : STONE2, 0.05, rand), Math.cos(a) * 1.35, 2.75 + Math.sin(a) * 1.15, 0, 0, 1, 0, a - Math.PI / 2)); }
      return out;
    }), MAT.solid, v.root);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { color: { value: new THREE.Color() }, k: { value: 0 }, t: U.time },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 color; uniform float k, t; varying vec2 p;
void main(){ float r = length(vec2(p.x, p.y - 2.75)), side = p.y > 2.75 ? r : abs(p.x); if (side > 1.2) discard;
  float w = .5 + .5*sin(p.y*4. - t*2.2 + sin(p.x*3. + t)*1.7), edge = smoothstep(.55, 1.18, side);
  float a = mix(.95, .5 + .3*w + .2*edge, min(k, 1.));
  vec3 c = mix(vec3(.02,.018,.04), color*(.45 + .5*w + .9*edge), min(k,1.)) + color*max(0., k - 1.)*(1.1 + .5*w);
  gl_FragColor = vec4(c, a); }`,
    });
    const veil = new THREE.Mesh(GATE_VEIL, mat);
    veil.frustumCulled = false; v.root.add(veil);
    let warm = 3;
    follow(v, 6, () => v.st, (k, t) => {
      if (warm && !--warm) veil.frustumCulled = true;
      mat.uniforms.color.value.setHex(CUES[v.v % CUES.length].color);
      mat.uniforms.k.value = k <= 1 ? k * (0.82 + 0.18 * Math.sin(t * 2.4)) : k;
    });
  },
  coffin: (v) => {
    const shape = (s: number, y = 0) => new THREE.Shape([[-0.45, 0], [0.45, 0], [0.72, 1.85], [0.4, 2.5], [-0.4, 2.5], [-0.72, 1.85]].map(([x, h]) => new THREE.Vector2(x * s, y + h * s)));
    const prism = (s: number, d: number, hex: number, z: number, y = 0) => place(paint(new THREE.ExtrudeGeometry(shape(s, y), { depth: d, bevelEnabled: false }), hex, 0.07, rand), 0, 0.12, z);
    const body = new THREE.Group(); v.root.add(body);
    mesh(geo('coffin.box', () => [prism(1, 0.5, 0x4a2f22, -0.4), prism(0.84, 0.03, 0x120c14, 0.1, 0.2), slab(1.3, 0.14, 0.9, DARK, 0, 0.07, -0.12)]), MAT.solid, body);
    const lid = new THREE.Group(); lid.position.set(0, 0, 0.14); body.add(lid);
    mesh(geo('coffin.lid', () => [prism(1.02, 0.16, WOOD, 0), prism(0.82, 0.05, 0x6e4228, 0.16, 0.22), slab(0.12, 0.95, 0.06, BRONZE, 0, 1.62, 0.23), slab(0.56, 0.12, 0.06, BRONZE, 0, 1.82, 0.23), slab(1.0, 0.09, 0.06, IRON, 0, 0.6, 0.23)]), MAT.solid, lid);
    follow(v, 7, () => (v.st === 1 ? 1 : 0), (k, t, dt) => {
      // nắp bật tung ra trước rồi nằm xuống
      lid.rotation.x = k * 1.5; lid.rotation.z = k * 0.45; lid.position.z = 0.14 + k * 0.75; lid.position.y = Math.sin(k * Math.PI) * 0.6 + k * 0.06;
      const left = KNOCKS.get(v.def.id) ?? 0;
      if (left > 0) KNOCKS.set(v.def.id, left - dt);
      const a = v.st === 0 && left > 0 ? left : 0;
      body.rotation.z = Math.sin(t * 46) * a * 0.14; lid.position.x = Math.sin(t * 61) * a * 0.12;
    });
    v.shards = WOOD;
  },
  candle: (v) => {
    const spots: V3[] = [[0, 0, 1.25], [-0.42, 0.18, 0.85], [0.4, 0.22, 0.95], [-0.22, -0.34, 0.7], [0.28, -0.3, 0.55], [0.62, -0.08, 0.45], [-0.62, -0.1, 0.6]];
    mesh(geo('candle', () => [tube(0.85, 0.95, 0.14, DARK, 0, 0.07, 0, 10), ...spots.flatMap(([x, z, h]) => [tube(0.12, 0.14, h, 0xe6d8b8, x, 0.14 + h / 2, z, 8), tube(0.17, 0.2, 0.07, 0xc9b890, x, 0.17, z, 8), tube(0.012, 0.012, 0.09, 0x241a14, x, 0.18 + h, z, 5)])]), MAT.solid, v.root);
    const flames = mesh(geo('candle.fire', () => spots.map(([x, z, h]) => ball(0.075, 0xffffff, x, 0.3 + h, z, [1, 1.9, 1]))), glow(0xffa030, 2.4), v.root);
    const heartG = geo('candle.heart', () => [ball(0.26, 0xffffff, -0.18, 0.1, 0), ball(0.26, 0xffffff, 0.18, 0.1, 0), place(paint(new THREE.ConeGeometry(0.4, 0.54, 16), 0xffffff), 0, -0.22, 0, 0, [1.05, 1, 0.66], Math.PI)]);
    const lit = mesh(heartG, glow(0xff2a48, 1.9), v.root, 0, 2.15), dead = mesh(heartG, glow(0x3a1620, 1), v.root, 0, 2.15);
    const puffG = geo('candle.smoke', () => [ball(0.1, 0xffffff, 0, 0, 0)]);
    const smoke = spots.flatMap(([x, z, h]) => [0, 0.5].map((off) => ({ m: mesh(puffG, glow(0x565064, 1), v.root), x, z, h, off })));
    follow(v, 8, () => v.st, (k, t) => {
      const on = k > 0.5, beat = 1 + 0.2 * Math.max(0, Math.sin(t * 6)) ** 6 + 0.12 * Math.max(0, Math.sin(t * 6 - 1)) ** 6;
      flames.visible = lit.visible = on; dead.visible = !on;
      flames.position.y = Math.sin(t * 17 + v.def.id) * 0.012;
      lit.scale.setScalar(beat); dead.scale.setScalar(0.85);
      for (const s of smoke) {
        const ph = (t * 0.6 + s.off + s.x) % 1;
        s.m.visible = !on;
        s.m.position.set(s.x + Math.sin(ph * 6 + s.h) * 0.08, 0.3 + s.h + ph * 0.8, s.z);
        s.m.scale.setScalar((0.35 + ph) * (1 - ph) * 1.6);
      }
    });
  },
  glass: (v) => {
    // mặt gương lùi ra sau tâm một chút để hình người (actors.ts vẽ dẹt ngay tâm) nằm trước mặt kính
    mesh(geo('glass.frame', () => {
      const out = [slab(2.0, 0.22, 0.8, DARK, 0, 0.11), slab(0.16, 2.3, 0.3, BRONZE, -0.82, 1.35, -0.14), slab(0.16, 2.3, 0.3, BRONZE, 0.82, 1.35, -0.14), slab(1.8, 0.16, 0.3, BRONZE, 0, 0.3, -0.14), ball(0.14, 0xf0c860, 0, 3.4, -0.14)];
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; out.push(ball(0.11, i % 2 ? BRONZE : 0xf0c860, Math.cos(a) * 0.82, 2.48 + Math.sin(a) * 0.82, -0.14, [1, 1, 1.2])); }
      for (const s of [-1, 1]) out.push(tube(0.1, 0.13, 0.5, BRONZE, s * 0.82, 0.45, -0.14, 8), ball(0.15, 0xf0c860, s * 0.82, 2.5, -0.14));
      return out;
    }), MAT.metal, v.root);
    const face = () => { const a = new THREE.Shape(); a.moveTo(-0.76, 0.36); a.lineTo(0.76, 0.36); a.lineTo(0.76, 2.48); a.absarc(0, 2.48, 0.76, 0, Math.PI, false); return paint(new THREE.ShapeGeometry(a, 16), 0xffffff); };
    const idle = mesh(geo('glass.face', () => [place(face(), 0, 0, -0.14)]), glow(0x1c3358, 1), v.root);
    const held = mesh(idle.geometry, glow(0x2f66a8, 1), v.root);
    mesh(geo('glass.shine', () => [slab(0.09, 1.3, 0.01, 0xffffff, -0.45, 1.9, -0.13, 0, 0.004), slab(0.05, 0.7, 0.01, 0xffffff, -0.25, 1.75, -0.13, 0, 0.004)]), glow(0x8fc4f0, 1), v.root);
    v.update = () => { held.visible = v.st === 1; idle.visible = !held.visible; };
  },
  cloth: (v) => {
    mesh(geo('cloth.stand', () => [slab(1.3, 0.2, 0.9, DARK, 0, 0.1), slab(0.85, 0.4, 0.55, STONE, 0, 0.4), slab(1.15, 0.14, 0.75, STONE2, 0, 0.66)]), MAT.solid, v.root);
    const band = new THREE.Group(); v.root.add(band);
    mesh(geo('cloth.band', () => [slab(1.0, 0.05, 0.34, 0x0e0b14, 0, 0.76), slab(0.16, 0.05, 0.5, 0x0e0b14, -0.55, 0.62, 0.22, 0.5), slab(0.16, 0.05, 0.5, 0x0e0b14, 0.55, 0.62, 0.22, -0.5)]), MAT.solid, band);
    mesh(geo('cloth.eye', () => [ring(0.12, 0.022, 0xffffff, 0, 0.8, 0, Math.PI / 2), ball(0.05, 0xffffff, 0, 0.8, 0), slab(0.14, 0.012, 0.025, 0xffffff, -0.22, 0.8), slab(0.14, 0.012, 0.025, 0xffffff, 0.22, 0.8)]), glow(0xffc640, 1.8), band);
    v.update = () => { band.visible = v.st === 0; };
  },
  grate: (v) => {
    const g = new THREE.Group(); v.root.add(g);
    mesh(geo('grate', () => {
      const out: THREE.BufferGeometry[] = [];
      for (let i = -5; i <= 5; i++) out.push(tube(0.075, 0.075, 2.3, IRON, i * 0.385, 1.15, 0, 8), place(paint(new THREE.ConeGeometry(0.13, 0.3, 8), BRONZE), i * 0.385, 2.45, 0));
      for (const y of [0.35, 1.25, 2.1]) out.push(slab(4, 0.13, 0.19, DARK, 0, y));
      return out;
    }), MAT.metal, g);
    mesh(geo('grate.slot', () => [slab(4.2, 0.06, 0.34, DARK, 0, 0.03)]), MAT.solid, v.root);
    follow(v, 6, () => (v.st === 1 ? 1 : 0), (k) => { g.position.y = -2.62 * (1 - k); });
  },
  door: (v) => {
    const bars = () => geo('door.bars', () => {
      const out: THREE.BufferGeometry[] = [];
      for (let i = -4; i <= 4; i++) out.push(tube(0.08, 0.08, 3.2, IRON, i * 0.39, -1.6, 0, 8), place(paint(new THREE.ConeGeometry(0.14, 0.34, 8), BRONZE), i * 0.39, -3.35, 0, 0, 1, Math.PI));
      for (const y of [-0.5, -1.7, -2.8]) out.push(slab(3.3, 0.15, 0.2, DARK, 0, y));
      // gốc ở mặt đất: cửa đang đóng thì hạ thấp theo tường chứ không biến mất
      return out.map((g) => g.translate(0, 3.5, 0));
    });
    const m = mesh(bars(), MAT.wallMetal, v.root);
    mesh(geo('door.lintel', () => [slab(3.5, 0.55, 0.9, STONE, 0, 0, 0, 0, 0.12), slab(0.7, 0.75, 1.02, STONE2), ring(0.2, 0.06, BRONZE, 0, 0, 0.54), ring(0.2, 0.06, BRONZE, 0, 0, -0.54)]), MAT.wall, v.root, 0, 3.75);
    follow(v, 7, () => (v.st === 1 ? 1 : 0), (k) => { m.scale.y = 0.06 + 0.94 * k; m.position.y = 3.5 * (1 - m.scale.y); });
  },
  plate: (v) => {
    mesh(geo('plate.rim', () => [slab(2.3, 0.1, 0.25, DARK, 0, 0.05, 1.05), slab(2.3, 0.1, 0.25, DARK, 0, 0.05, -1.05), slab(0.25, 0.1, 1.85, DARK, 1.05, 0.05), slab(0.25, 0.1, 1.85, DARK, -1.05, 0.05)]), MAT.solid, v.root);
    const top = new THREE.Group(); v.root.add(top);
    mesh(geo('plate.top', () => [slab(1.75, 0.22, 1.75, STONE2, 0, 0.11), slab(1.35, 0.04, 1.35, STONE, 0, 0.23)]), MAT.solid, top);
    const rune = geo('plate.rune', () => [ring(0.5, 0.045, 0xffffff, 0, 0, 0, Math.PI / 2), ring(0.26, 0.03, 0xffffff, 0, 0, 0, Math.PI / 2), slab(0.08, 0.02, 0.9, 0xffffff), slab(0.9, 0.02, 0.08, 0xffffff)]);
    const off = mesh(rune, glow(0x3d78c8, 0.7), top, 0, 0.26), on = mesh(rune, glow(0x58e8ff, 2.4), top, 0, 0.26);
    follow(v, 12, () => (v.st === 1 ? 1 : 0), (k) => { top.position.y = -0.14 * k; on.visible = k > 0.5; off.visible = !on.visible; });
  },
  crate: (v) => { v.root.add(modelMesh('dun/box_small')); v.shards = WOOD; },
  oil: (v) => {
    mesh(geo('oil', () => {
      const prof = [[0, 0], [0.3, 0], [0.46, 0.2], [0.5, 0.45], [0.4, 0.75], [0.2, 0.9], [0.22, 1.02], [0.3, 1.08], [0, 1.08]].map(([x, y]) => new THREE.Vector2(x, y));
      return [paint(new THREE.LatheGeometry(prof, 18), 0x5a4468, 0.05, rand), ring(0.485, 0.05, BRONZE, 0, 0.47, 0, Math.PI / 2), ring(0.25, 0.04, BRONZE, 0, 0.92, 0, Math.PI / 2), ball(0.16, 0xe0a030, 0, 1.07, 0, [1, 0.5, 1])];
    }), MAT.solid, v.root);
    v.shards = 0x5a4468;
  },
  barrel: (v) => {
    mesh(geo('barrel', () => {
      const prof = [[0, 0], [0.42, 0], [0.54, 0.35], [0.56, 0.62], [0.52, 0.95], [0.42, 1.2], [0, 1.2]].map(([x, y]) => new THREE.Vector2(x, y));
      const out = [paint(new THREE.LatheGeometry(prof, 18), RED, 0.12, rand)];
      for (const [y, r] of [[0.18, 0.49], [0.62, 0.57], [1.05, 0.49]]) out.push(ring(r, 0.045, DARK, 0, y, 0, Math.PI / 2));
      out.push(tube(0.035, 0.035, 0.34, 0xe9d9a8, 0.1, 1.33, 0, 6, 0, -0.5));
      return out;
    }), MAT.solid, v.root);
    const spark = mesh(geo('spark', () => [ball(0.07, 0xffffff, 0, 0, 0)]), glow(0xffb030, 3), v.root, 0.2, 1.5);
    mesh(geo('barrel.mark', () => [ring(0.15, 0.028, 0xffffff, 0, 0.68, 0.575), ring(0.15, 0.028, 0xffffff, 0, 0.68, -0.575)]), glow(0xffa024, 1.5), v.root);
    v.update = (_dt, t) => spark.scale.setScalar(0.8 + 0.4 * Math.abs(Math.sin(t * 13 + v.def.id)));
    v.shards = RED;
  },
  mirror: (v) => {
    mesh(geo('mirror.base', () => [tube(0.55, 0.68, 0.24, DARK, 0, 0.12), tube(0.34, 0.45, 0.2, STONE2, 0, 0.33), tube(0.1, 0.14, 0.5, BRONZE, 0, 0.65)]), MAT.solid, v.root);
    const head = new THREE.Group(); v.root.add(head);
    mesh(geo('mirror.frame', () => [ring(0.6, 0.1, BRONZE, 0, 1.45), tube(0.6, 0.6, 0.09, 0x6a4a28, 0, 1.45, 0, 24, Math.PI / 2), ball(0.12, BRONZE, 0, 2.16, 0), slab(0.22, 0.18, 0.2, BRONZE, 0, 0.9)]), MAT.metal, head);
    mesh(geo('mirror.face', () => [place(paint(new THREE.CircleGeometry(0.52, 24), 0xffffff), 0, 1.45, 0.06), place(paint(new THREE.CircleGeometry(0.52, 24), 0xffffff), 0, 1.45, -0.06, Math.PI)]), glow(0xa8e4ff, 1.15), head);
    mesh(geo('mirror.shine', () => [slab(0.08, 0.6, 0.02, 0xffffff, -0.12, 1.5, 0.075, 0, 0.01), slab(0.04, 0.34, 0.02, 0xffffff, 0.1, 1.38, 0.075, 0, 0.01)].map((g) => g)), glow(0xffffff, 1.7), head);
    let yaw = v.v * (Math.PI / 4), snapNext = false;
    head.rotation.y = yaw;
    const set = v.set;
    v.set = (st, val, snap) => { set.call(v, st, val, snap); if (snap) snapNext = true; };
    v.update = (dt) => {
      const to = v.v * (Math.PI / 4);
      yaw = snapNext ? to : yaw + wrap(to - yaw) * damp(11, dt);
      snapNext = false;
      head.rotation.y = yaw;
    };
  },
  beam: (v) => {
    mesh(geo('beam.base', () => [slab(1, 0.3, 1, DARK, 0, 0.15), tube(0.28, 0.4, 0.8, STONE, 0, 0.7, 0, 8), slab(0.7, 0.16, 0.7, STONE2, 0, 1.12)]), MAT.solid, v.root);
    const head = new THREE.Group(); head.position.y = 1.45; v.root.add(head);
    mesh(geo('beam.lens', () => [ring(0.34, 0.09, BRONZE, 0, 0, 0.2), tube(0.3, 0.22, 0.45, BRONZE, 0, 0, -0.04, 16, Math.PI / 2), ball(0.2, BRONZE, 0, 0, -0.26)]), MAT.metal, head);
    const core = mesh(geo('beam.core', () => [ball(0.24, 0xffffff, 0, 0, 0.18, [1, 1, 0.6])]), glow(0xfff0a0, 2.6), head);
    const dim = mesh(core.geometry, glow(0x8a7a50, 0.7), head);
    v.update = () => { head.rotation.y = (v.v * Math.PI) / 4; core.visible = v.st === 1; dim.visible = !core.visible; };
  },
  crystal: (v) => {
    mesh(geo('crystal.base', () => [slab(1.1, 0.28, 1.1, DARK, 0, 0.14), tube(0.3, 0.45, 0.6, STONE, 0, 0.58, 0, 8), ring(0.34, 0.07, BRONZE, 0, 0.92, 0, Math.PI / 2)]), MAT.solid, v.root);
    const g = geo('crystal', () => [place(paint(new THREE.OctahedronGeometry(0.42), 0xffffff, 0.3, rand), 0, 0, 0, 0, [0.9, 1.5, 0.9]), place(paint(new THREE.OctahedronGeometry(0.16), 0xffffff, 0.3, rand), 0.38, -0.3, 0.1, 0, [1, 1.6, 1])]);
    const off = mesh(g, glow(0x4a5aa8, 0.9), v.root, 0, 1.65), on = mesh(g, glow(0x66f0ff, 2.6), v.root, 0, 1.65);
    const halo = mesh(geo('crystal.halo', () => [ring(0.85, 0.035, 0xffffff, 0, 0, 0, Math.PI / 2)]), glow(0x66f0ff, 2), v.root, 0, 1.65);
    follow(v, 5, () => (v.st === 1 ? 1 : 0), (k, t) => {
      on.visible = k > 0.4; off.visible = !on.visible; halo.visible = on.visible;
      for (const m of [on, off]) { m.rotation.y = t * (0.5 + k); m.position.y = 1.65 + Math.sin(t * 2) * 0.07; }
      halo.scale.setScalar(k * (1 + 0.06 * Math.sin(t * 5))); halo.position.y = on.position.y;
    });
  },
  altar: (v) => {
    mesh(geo('altar', () => [slab(1.9, 0.25, 1.3, DARK, 0, 0.12), slab(1.2, 0.55, 0.75, STONE, 0, 0.5), slab(1.65, 0.22, 1.1, STONE2, 0, 0.88), slab(0.6, 0.03, 1.14, 0x6a3f9a, 0, 1.0), tube(0.08, 0.1, 0.3, BRONZE, -0.65, 1.13, 0.3, 8), tube(0.08, 0.1, 0.3, BRONZE, 0.65, 1.13, 0.3, 8)]), MAT.solid, v.root);
    const g = geo('altar.orb', () => [ball(0.24, 0xffffff, 0, 0, 0)]);
    const off = mesh(g, glow(0x6050a0, 0.9), v.root, 0, 1.35), on = mesh(g, glow(0xb49cff, 2.8), v.root, 0, 1.35);
    const rune = mesh(geo('altar.rune', () => [ring(1.25, 0.03, 0xffffff, 0, 0.03, 0, Math.PI / 2), ring(1.5, 0.02, 0xffffff, 0, 0.03, 0, Math.PI / 2)]), glow(0x9a80ff, 1.8), v.root);
    follow(v, 6, () => (v.st === 1 ? 1 : 0), (k, t) => { on.visible = k > 0.4; off.visible = !on.visible; rune.visible = on.visible; rune.scale.setScalar(0.6 + 0.4 * k); on.position.y = off.position.y = 1.35 + Math.sin(t * 2.4) * 0.05; });
  },
  lever: (v) => {
    mesh(geo('lever.base', () => [slab(0.9, 0.35, 0.7, STONE, 0, 0.17), slab(0.2, 0.3, 0.45, DARK, 0.2, 0.45), slab(0.2, 0.3, 0.45, DARK, -0.2, 0.45)]), MAT.solid, v.root);
    const arm = new THREE.Group(); arm.position.y = 0.5; v.root.add(arm);
    mesh(geo('lever.arm', () => [tube(0.06, 0.07, 1.1, IRON, 0, 0.55, 0, 8), tube(0.09, 0.09, 0.3, BRONZE, 0, 0, 0, 10, 0, Math.PI / 2)]), MAT.metal, arm);
    const red = mesh(geo('lever.knob', () => [ball(0.17, 0xffffff, 0, 1.15, 0)]), glow(0xff6a3a, 1.4), arm), green = mesh(red.geometry, glow(0x6cff9a, 2), arm);
    follow(v, 9, () => (v.st === 1 ? 1 : 0), (k) => { arm.rotation.x = -0.6 + 1.2 * k; green.visible = k > 0.5; red.visible = !green.visible; });
  },
  brazier: (v) => {
    mesh(geo('brazier', () => {
      const out = [tube(0.72, 0.4, 0.45, IRON, 0, 1.15, 0, 12), ring(0.72, 0.08, BRONZE, 0, 1.38, 0, Math.PI / 2), tube(0.14, 0.2, 0.7, DARK, 0, 0.6, 0, 8), tube(0.5, 0.6, 0.22, STONE, 0, 0.11, 0, 8)];
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.78; out.push(tube(0.06, 0.06, 0.85, DARK, Math.sin(a) * 0.36, 0.62, Math.cos(a) * 0.36, 6, Math.cos(a) * -0.4, Math.sin(a) * 0.4)); }
      return out;
    }), MAT.metal, v.root);
    const g = geo('coals', () => Array.from({ length: 9 }, (_, i) => ball(0.14 + rand() * 0.08, 0xffffff, Math.sin(i * 2.4) * 0.42 * rand(), 1.37 + rand() * 0.07, Math.cos(i * 2.4) * 0.42 * rand())));
    const cold = mesh(g, glow(0x3a2a38, 0.7), v.root), hot = mesh(g, glow(0xff6a18, 2.2), v.root);
    follow(v, 4, () => (v.st === 1 ? 1 : 0), (k) => { hot.visible = k > 0.3; cold.visible = !hot.visible; });
  },
  chest: (v) => {
    mesh(geo('chest.box', () => [slab(1.6, 0.72, 1.05, WOOD, 0, 0.36), slab(1.66, 0.12, 1.11, BRONZE, 0, 0.68), slab(0.16, 0.74, 1.1, BRONZE, 0.55, 0.36), slab(0.16, 0.74, 1.1, BRONZE, -0.55, 0.36)]), MAT.solid, v.root);
    const lid = new THREE.Group(); lid.position.set(0, 0.74, -0.52); v.root.add(lid);
    mesh(geo('chest.lid', () => {
      const barrel = (r: number, w: number, hex: number, x: number) => place(paint(new THREE.CylinderGeometry(r, r, w, 16, 1, false, 0, Math.PI), hex, 0.05, rand), x, 0, 0.52, 0, [1, 1, 1], 0, Math.PI / 2);
      return [barrel(0.52, 1.6, 0x9c653c, 0), barrel(0.55, 0.16, BRONZE, 0.55), barrel(0.55, 0.16, BRONZE, -0.55), slab(0.24, 0.3, 0.1, 0xe8c060, 0, 0.02, 1.06)];
    }), MAT.solid, lid);
    const gold = mesh(geo('chest.gold', () => Array.from({ length: 16 }, () => ball(0.13, 0xffffff, (rand() - 0.5) * 1.2, 0.68 + rand() * 0.1, (rand() - 0.5) * 0.7, [1, 0.5, 1]))), glow(0xffc640, 1.5), v.root);
    follow(v, 8, () => (v.st === 1 ? 1 : 0), (k) => { lid.rotation.x = -1.9 * k; gold.visible = k > 0.15; });
  },
  camp: (v) => {
    mesh(geo('camp', () => {
      const out: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; out.push(ball(0.22 + rand() * 0.07, i % 2 ? STONE : STONE2, Math.sin(a) * 0.85, 0.1, Math.cos(a) * 0.85, [1, 0.7, 1])); }
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; out.push(tube(0.11, 0.13, 1.15, WOOD, Math.sin(a) * 0.3, 0.38, Math.cos(a) * 0.3, 8, -Math.cos(a) * 0.95, Math.sin(a) * 0.95)); }
      out.push(tube(0.6, 0.65, 0.06, DARK, 0, 0.03));
      return out;
    }), MAT.solid, v.root);
    mesh(geo('camp.ember', () => Array.from({ length: 10 }, () => ball(0.1, 0xffffff, (rand() - 0.5) * 0.8, 0.12, (rand() - 0.5) * 0.8))), glow(0xff7a20, 2), v.root);
  },
  stairs: (v) => {
    mesh(geo('stairs', () => {
      const out: THREE.BufferGeometry[] = [];
      // viền đá quanh miệng hầm, bậc đi xuống dần
      for (const s of [-1, 1]) out.push(slab(4, 0.5, 0.45, STONE, 0, 0, s * 1.78), slab(0.45, 0.5, 3.15, STONE, s * 1.78, 0, 0), slab(0.15, 3, 3.2, DARK, s * 1.58, -1.6), slab(3.2, 3, 0.15, DARK, 0, -1.6, s * 1.58));
      for (let i = 0; i < 8; i++) out.push(slab(3.05, 0.22, 0.42, i % 2 ? STONE2 : STONE, 0, -0.16 - i * 0.3, 1.36 - i * 0.39));
      out.push(slab(3.2, 0.1, 3.2, 0x100e1c, 0, -3.05));
      for (const x of [-1.78, 1.78]) for (const z of [-1.78, 1.78]) out.push(slab(0.6, 0.9, 0.6, STONE2, x, 0.3, z, 0, 0.14));
      return out;
    }), MAT.solid, v.root);
    const lidG = geo('stairs.lid', () => [...[-2, -1, 0, 1, 2].map((i) => slab(0.17, 0.14, 3.15, IRON, i * 0.62, 0.12)), slab(3.15, 0.1, 0.17, DARK, 0, 0.2, 0.9), slab(3.15, 0.1, 0.17, DARK, 0, 0.2, -0.9)]);
    const lidA = mesh(lidG, MAT.metal, v.root);
    const lamp = mesh(geo('stairs.glow', () => [place(paint(new THREE.PlaneGeometry(2.8, 2.8), 0xffffff), 0, -2.9, -0.2, 0, 1, -Math.PI / 2)]), glow(0x70d8ff, 1.6), v.root);
    const light = new THREE.Mesh(geo('stairs.light', () => [paint(new THREE.CylinderGeometry(1.5, 1.2, 5, 24, 1, true), 0xffffff)]), RAY);
    light.position.y = 0.2; v.root.add(light);
    follow(v, 4, () => (v.st === 1 ? 1 : 0), (k, t) => {
      lidA.position.x = 3.2 * k; lidA.scale.x = Math.max(0.02, 1 - k); lidA.visible = k < 0.97;
      lamp.visible = light.visible = k > 0.2; light.scale.set(1, k * (1 + 0.04 * Math.sin(t * 3)), 1);
    });
  },
  crack: (v) => { v.root.add(modelMesh('dun/wall_cracked', true)); mesh(geo('crack.glow', () => [-0.66, 0.66].flatMap((z) => [[0, 2.5, 0.5], [0.18, 1.95, -0.6], [-0.05, 1.35, 0.55], [0.2, 0.8, -0.5], [-0.3, 1.75, 1.2]].map(([x, y, tilt]) => place(paint(new THREE.BoxGeometry(0.08, 0.72, 0.04), 0xffffff), x, y, z, 0, 1, 0, tilt)))), glow(0xffa050, 1.5), v.root); v.shards = STONE2; },
  heart: (v) => {
    const g = geo('heart', () => [ball(0.2, 0xffffff, -0.14, 0.08, 0), ball(0.2, 0xffffff, 0.14, 0.08, 0), place(paint(new THREE.ConeGeometry(0.31, 0.42, 16), 0xffffff), 0, -0.17, 0, 0, [1.05, 1, 0.66], Math.PI)]);
    const m = mesh(g, glow(0xff3a5c, 1.8), v.root, 0, 0.8);
    v.update = (_dt, t) => {
      const beat = 1 + 0.18 * Math.max(0, Math.sin(t * 7)) ** 6 + 0.1 * Math.max(0, Math.sin(t * 7 - 1)) ** 6;
      m.scale.setScalar(beat); m.position.y = 0.8 + Math.sin(t * 2.2) * 0.1; m.rotation.y = t * 1.4;
    };
  },
};
const GATE_VEIL = new THREE.PlaneGeometry(2.4, 3.95).translate(0, 1.975, 0);
/** cột sáng dưới hầm bốc lên, mờ dần theo độ cao */
const RAY = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying float vY; void main(){ vY = position.y / 5. + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vec3(.25, .6, .9) * pow(1. - vY, 2.) * .5, 1.); }',
});

/** Món mất hẳn ở trạng thái này. */
const GONE: Partial<Record<ObjKind, number>> = { crate: 2, oil: 2, barrel: 2, heart: 2, crack: 1, coffin: 2, glass: 2, cloth: 2 };
export const gone = (kind: ObjKind, st: number): boolean => GONE[kind] === st;

export function createObj(def: ObjDef): ObjView {
  const root = new THREE.Group();
  root.position.set(def.x, 0, def.z);
  root.rotation.y = def.kind === 'mirror' || def.kind === 'beam' ? 0 : (def.r * Math.PI) / 180;
  const v: ObjView = {
    def, root, st: def.st, v: def.v, held: false, mark: MARK[def.kind] ?? 0.9,
    set(st, val) { this.st = st; this.v = val; root.visible = !gone(def.kind, st); },
  };
  OBJ_AT.set(def.id, root.position);
  BUILD[def.kind](v);
  root.visible = !gone(def.kind, def.st);
  return v;
}
