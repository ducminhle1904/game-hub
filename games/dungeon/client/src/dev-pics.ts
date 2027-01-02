// Trang chụp tấm ảnh giao diện từ model thật: ?only=<tiền tố tên>&cream. tools/pics.mjs mở trang này rồi ghi /icons/dungeon.webp.
import * as THREE from 'three';
import { CLASSES, CLASS_IDS } from '../../shared/config.ts';
import type { ClassId, Elem, Slot } from '../../shared/types.ts';
import { Actor } from './render/actors.ts';
import { loadSolids } from './render/assets.ts';
import { fitTall, spread } from './render/camp-lake.ts';
import { fangGeo, wood } from './render/forest-shapes.ts';
import { Keeper } from './render/keeper.ts';
import { FOES, HEROES, loadRigs, type Def } from './render/rigs.ts';
import { COLS, PICS, ROWS, type Mood } from './ui/pics.ts';

const q = new URLSearchParams(location.search);
if (q.has('cream')) document.body.classList.add('cream');

const CELL = 128, SS = 4, BIG = CELL * SS, INK = '#241630';
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(BIG, BIG, false);
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera();
const key = new THREE.DirectionalLight(0xfff0e0, 2.4), rim = new THREE.DirectionalLight(0xbfd0ff, 2);
key.position.set(-2, 3, 2.5); rim.position.set(2.5, 1, -2);
scene.add(key, rim, new THREE.HemisphereLight(0xdfe4ff, 0x6a4a5a, 1.5));

// ---------- khối dựng ----------
type V3 = [number, number, number];
const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const lit = new THREE.MeshBasicMaterial({ vertexColors: true }), bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
let treant: Map<string, THREE.BufferGeometry>, fang: THREE.BufferGeometry, pass: Map<string, THREE.BufferGeometry>, fair: Map<string, THREE.BufferGeometry>;
let relics: Map<string, THREE.BufferGeometry>, campSet: Map<string, THREE.BufferGeometry>, objSet: Map<string, THREE.BufferGeometry>;

function add(g: THREE.BufferGeometry, mat: THREE.Material, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: number | V3 = 1): THREE.Mesh {
  const m = new THREE.Mesh(g, mat);
  m.position.set(...at); m.rotation.set(...rot);
  if (typeof scale === 'number') m.scale.setScalar(scale); else m.scale.set(...scale);
  return m;
}
const mats = new Map<string, THREE.Material>();
function mat(hex: number, glow = false): THREE.Material {
  const k = `${hex}${glow}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = glow ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, flatShading: true })));
  return m;
}
const ball = (r: number, hex: number, at: V3, glow = false, detail = 1) => add(new THREE.IcosahedronGeometry(r, detail), mat(hex, glow), at);
const cyl = (top: number, bottom: number, h: number, hex: number, at: V3, rot?: V3, glow = false, n = 12) => add(new THREE.CylinderGeometry(top, bottom, h, n), mat(hex, glow), at, rot);
const cube = (w: number, h: number, d: number, hex: number, at: V3, rot?: V3, glow = false) => add(new THREE.BoxGeometry(w, h, d), mat(hex, glow), at, rot);
const torus = (r: number, t: number, hex: number, at: V3, rot?: V3, glow = false, arc = Math.PI * 2) => add(new THREE.TorusGeometry(r, t, 8, 40, arc), mat(hex, glow), at, rot);
const gem = (r: number, len: number, hex: number, at: V3, rot?: V3, glow = false) => add(new THREE.OctahedronGeometry(r), mat(hex, glow), at, rot, [1, len, 1]);
/** đoạn thẳng từ a tới b, to dần từ r0 đến r1 */
function stick(a: V3, b: V3, r0: number, r1: number, hex: number, glow = false): THREE.Mesh {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), m = add(new THREE.CylinderGeometry(r1, r0, d.length(), 8), mat(hex, glow));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  m.position.copy(va.addScaledVector(d, 0.5));
  return m;
}
/** đa giác phẳng [x, y] đùn dày, mép vát */
function slab(pts: [number, number][], depth: number, hex: number, at: V3 = [0, 0, 0], glow = false, bevel = 0.04): THREE.Mesh {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return add(new THREE.ExtrudeGeometry(s, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }).translate(0, 0, -depth / 2), mat(hex, glow), at);
}
/** vệt cong hình lưỡi liềm (vệt chém, sóng âm) */
function crescent(r: number, w: number, from: number, to: number, hex: number, at: V3): THREE.Mesh {
  const out: [number, number][] = [], inn: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const k = i / 20, a = from + (to - from) * k, t = w * Math.sin(Math.PI * (0.08 + k * 0.84));
    out.push([Math.cos(a) * r, Math.sin(a) * r]); inn.push([Math.cos(a) * (r - t), Math.sin(a) * (r - t)]);
  }
  return slab([...out, ...inn.reverse()], 0.04, hex, at, true, 0.01);
}
const BOLT: [number, number][] = [[-0.05, 0.6], [0.33, 0.6], [0.1, 0.1], [0.32, 0.1], [-0.25, -0.65], [-0.06, -0.12], [-0.3, -0.12]];
const bolt = (at: V3, s = 1, roll = 0, hex = 0xffe23c) => { const m = slab(BOLT, 0.14, hex, at, true); m.scale.setScalar(s); m.rotation.z = roll; return m; };
const HEART: [number, number][] = (() => Array.from({ length: 36 }, (_, i) => {
  const t = (i / 36) * Math.PI * 2;
  return [(16 * Math.sin(t) ** 3) / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17] as [number, number];
}).reverse())();

const relic = (id: string): THREE.Object3D[] => [add(relics.get(`boon_${id}`)!, solidMat), add(relics.get(`boon_${id}Glow`)!, lit)];
const camp = (name: string, m: THREE.Material = solidMat, at: V3 = [0, 0, 0]) => add(campSet.get(name)!, m, at);
const obj = (name: string, m: THREE.Material = solidMat, at: V3 = [0, 0, 0]) => add(objSet.get(name)!, m, at);

/** đuôi lửa hay đuôi phép: chuỗi khối nhỏ dần theo hướng dir */
function tail(at: V3, dir: V3, r: number, colors: number[]): THREE.Object3D[] {
  return colors.flatMap((c, i) => {
    const k = (i + 1) * r * 0.95;
    return [ball(r * (0.8 - i * 0.18), c, [at[0] + dir[0] * k, at[1] + dir[1] * k, at[2] - 0.05 * i], true)];
  });
}
const orb: Record<Elem, (at: V3, r: number) => THREE.Object3D[]> = {
  fire: (at, r) => [
    ball(r * 0.72, 0xffd040, [at[0], at[1], at[2] + r * 0.45], true), ball(r, 0xff6a20, at, true),
    ...[[-0.6, 0.75, 1], [0.1, 1.05, 1.25], [0.75, 0.6, 0.85]].map(([x, y, s]) => stick([at[0] + x * r * 0.5, at[1] + y * r * 0.5, at[2]], [at[0] + x * r * s * 1.45, at[1] + y * r * s * 1.45, at[2]], r * 0.42 * s, 0.01, 0xff8a20, true)),
  ],
  ice: (at, r) => [
    gem(r * 0.62, 2, 0x8fdcff, at), gem(r * 0.4, 1.8, 0x5aaef0, [at[0] - r * 0.6, at[1] - r * 0.25, at[2]], [0, 0, 0.6]),
    gem(r * 0.4, 1.8, 0xc8f4ff, [at[0] + r * 0.6, at[1] - r * 0.2, at[2]], [0, 0, -0.65]), gem(r * 0.16, 1.6, 0xffffff, [at[0] + r * 0.55, at[1] + r * 0.7, at[2]], undefined, true),
  ],
  shock: (at, r) => [bolt(at, r * 1.6), ball(r * 0.17, 0xfff6a0, [at[0] - r * 0.85, at[1] + r * 0.5, at[2]], true, 0), ball(r * 0.13, 0xfff6a0, [at[0] + r * 0.8, at[1] - r * 0.45, at[2]], true, 0)],
};
const ELEM_TAIL: Record<Elem, number[]> = { fire: [0xff8a20, 0xff5a20, 0xd83a20], ice: [0xa8e8ff, 0x70c8ff, 0x4a90e0], shock: [0xfff080, 0xffd020, 0xe0a010] };

function staff(hex: number): THREE.Object3D[] {
  return [
    stick([-0.85, -0.85, 0], [-0.15, -0.15, 0], 0.075, 0.095, 0x8a5636), ball(0.11, 0xf2bc45, [-0.87, -0.87, 0]),
    torus(0.17, 0.06, 0xf2bc45, [-0.06, -0.06, 0], [0, 0, -Math.PI * 0.65], false, Math.PI * 1.4), ball(0.12, hex, [-0.06, -0.06, 0], true),
  ];
}
function arrow(a: V3, b: V3, head = 0x9ff6ff): THREE.Object3D[] {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va).normalize(), side = new THREE.Vector3(-d.y, d.x, 0).normalize();
  const p = (o: number[], k: number, s = 0): V3 => [o[0] + d.x * k + side.x * s, o[1] + d.y * k + side.y * s, o[2] + d.z * k];
  return [
    stick(a, b, 0.045, 0.045, 0xc08a52), stick(p(b, -0.05), p(b, 0.3), 0.14, 0.005, head, true),
    ...[-1, 1].flatMap((s) => [0, 0.13].map((k) => stick(p(a, k + 0.1), p(a, k - 0.06, s * 0.15), 0.035, 0.03, 0xe8404c))),
  ];
}
/** khiên đồng tròn của Achilles: vành vàng, vòng xanh, sao giữa */
function aspis(): THREE.Group {
  const g = new THREE.Group(), face: V3 = [Math.PI / 2, 0, 0];
  g.add(cyl(0.95, 0.95, 0.12, 0xd9982e, [0, 0, 0], face, false, 28), torus(0.95, 0.1, 0xf7cf6a, [0, 0, 0.04]), torus(0.68, 0.06, 0x2f6fe0, [0, 0, 0.08]),
    slab(Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, r = i % 2 ? 0.2 : 0.52; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.06, 0xfff0c0, [0, 0, 0.11], false, 0.02), ball(0.16, 0xf2bc45, [0, 0, 0.16]));
  return g;
}
/** cánh chim nhỏ: ba lông xoè về phía s */
function wing(x: number, y: number, s: number, k = 1, hex = 0xf4f8ff): THREE.Object3D[] {
  return [0, 1, 2].map((i) => slab(([[0, 0], [s * (0.62 - i * 0.1), 0.34 - i * 0.2], [s * (0.5 - i * 0.1), 0.06 - i * 0.17], [0, -0.13]] as [number, number][]).map(([a, b]) => [a * k, b * k] as [number, number]), 0.07, hex, [x, y - i * 0.05 * k, 0.1 - i * 0.04]));
}

/** chùy gỗ gai từ cán tới đầu */
function club(a: V3, b: V3): THREE.Object3D[] {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), side = new THREE.Vector3(-d.y, d.x, 0).normalize();
  const p = (k: number, s = 0): V3 => [a[0] + d.x * k + side.x * s, a[1] + d.y * k + side.y * s, a[2] + 0.02];
  return [stick(a, p(0.45), 0.11, 0.1, 0x7a4a2c), stick(p(0.45), b, 0.12, 0.38, 0xb0743f), ball(0.38, 0xb0743f, b), ball(0.14, 0x5a3420, a),
    ...[[0.72, 1], [0.72, -1], [0.95, 1], [0.95, -1]].map(([k, s]) => stick(p(k, s * 0.2), p(k + 0.05, s * 0.62), 0.11, 0.005, 0xf0dcb0)), stick(p(1.08), p(1.38), 0.13, 0.005, 0xf0dcb0)];
}
function lyre(): THREE.Object3D[] {
  const gold = 0xf2bc45;
  return [add(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 20), mat(0xc87838), [0, -0.52, 0], [Math.PI / 2, 0, 0]), torus(0.36, 0.06, gold, [0, -0.52, 0.1]),
    ...[-1, 1].flatMap((s) => [stick([s * 0.28, -0.36, 0], [s * 0.52, 0.12, 0], 0.08, 0.075, gold), stick([s * 0.52, 0.12, 0], [s * 0.34, 0.55, 0], 0.075, 0.065, gold), stick([s * 0.34, 0.55, 0], [s * 0.52, 0.82, 0], 0.065, 0.055, gold), ball(0.09, 0xffe68a, [s * 0.52, 0.82, 0])]),
    stick([-0.5, 0.56, 0], [0.5, 0.56, 0], 0.055, 0.055, gold), ...[-0.18, -0.06, 0.06, 0.18].map((x) => stick([x, -0.38, 0.16], [x, 0.56, 0.06], 0.018, 0.018, 0xfff6d8, true))];
}

// ---------- chiêu và đồ lặt vặt ----------
const ELEMS: Elem[] = ['fire', 'ice', 'shock'];
const ICONS: Record<string, () => THREE.Object3D[]> = {
  skill_warrior_a: () => [
    stick([-1.05, -1.05, 0], [0.5, 0.5, 0], 0.07, 0.07, 0xa56a3c), stick([0.45, 0.45, 0], [0.62, 0.62, 0], 0.12, 0.12, 0xf2bc45),
    stick([0.6, 0.6, 0], [1.12, 1.12, 0], 0.24, 0.01, 0xe8f0ff),
    ...[-0.34, 0.34].map((o) => stick([-0.55 + o, -0.55 - o, -0.1], [0.55 + o * 0.6, 0.55 - o * 0.6, -0.1], 0.005, 0.07, 0x9fe4ff, true)),
  ],
  skill_warrior_b: () => [aspis()],
  skill_warrior_q: () => {
    const sh = aspis();
    sh.scale.setScalar(0.68); sh.rotation.set(0, 0.5, -0.3); sh.position.set(0.25, 0, 0.3);
    return [sh, ...[0.45, 0, -0.45].map((y, i) => stick([-1.15 + (i % 2) * 0.2, y - 0.1, 0], [-0.1, y + 0.12, 0], 0.01, 0.09, i === 1 ? 0xffffff : 0x9fe4ff, true)),
      ...[0.75, 0.1, -0.55].map((a) => stick([0.72 + Math.cos(a) * 0.12, 0.02 + Math.sin(a) * 0.55, 0.35], [0.72 + Math.cos(a) * 0.5, 0.02 + Math.sin(a) * 0.95, 0.35], 0.09, 0.01, 0xffd040, true))];
  },
  skill_warrior_r: () => [],
  // Heracles: chùy gỗ gai, hai tay nhấc bộ xương, chùy nện đất nứt, đầu sư tử
  skill_heracles_a: () => club([-0.95, -0.95, 0], [0.75, 0.75, 0]),
  skill_heracles_b: () => {
    const bone = 0xf3ead6, skull: V3 = [0, 0.74, 0];
    return [ball(0.3, bone, skull, false, 2), ...[-1, 1].map((s) => ball(0.08, 0x2a1a30, [s * 0.11, 0.74, 0.28])),
      stick([0, 0.46, 0], [0, -0.06, 0], 0.07, 0.07, bone), ...[0.34, 0.18, 0.02].flatMap((y) => [-1, 1].map((s) => stick([0, y, 0], [s * 0.34, y - 0.08, 0.1], 0.055, 0.045, bone))),
      ...[-1, 1].flatMap((s) => [stick([0, -0.06, 0], [s * 0.42, -0.2, 0], 0.07, 0.07, bone), stick([s * 0.8, -1.0, 0.1], [s * 0.4, -0.12, 0.2], 0.17, 0.13, 0xf3b48c), ball(0.21, 0xf3b48c, [s * 0.36, -0.06, 0.24]), cyl(0.19, 0.19, 0.18, 0x7a4a30, [s * 0.62, -0.6, 0.15], [0, 0, s * 0.43])])];
  },
  // đất nứt chạy chéo lên, đá trồi dọc khe, to dần về phía xa
  skill_heracles_q: () => [
    slab([[-1.15, -0.95], [-0.5, -0.62], [-0.6, -0.4], [0.05, -0.12], [-0.05, 0.14], [0.62, 0.38], [0.5, 0.66], [1.15, 1.0], [0.85, 0.52], [0.98, 0.34], [0.3, 0.02], [0.42, -0.26], [-0.28, -0.5], [-0.16, -0.72]], 0.12, 0x5a3626),
    ...[[[-1.0, -0.85], [-0.45, -0.52]], [[-0.45, -0.52], [0.18, -0.16]], [[0.18, -0.16], [0.35, 0.24]], [[0.35, 0.24], [1.0, 0.82]]].map(([a, b]) => stick([a[0], a[1], 0.12], [b[0], b[1], 0.12], 0.07, 0.07, 0xffb030, true)),
    ...[[-0.62, -0.38, 0.2], [0.34, -0.26, 0.26], [-0.14, 0.14, 0.3], [0.8, 0.2, 0.32], [0.3, 0.62, 0.38]].flatMap(([x, y, r], i) => [
      add(new THREE.ConeGeometry(r, r * 2.6, 5), mat(i % 2 ? 0x9a8aa0 : 0xb8a494), [x, y + r, 0.15], [0, i, (i % 2 ? -1 : 1) * 0.22]),
    ]),
  ],
  // người khuỵu gối đội vòm trời sao
  skill_heracles_r: () => {
    const skin = 0xf3b48c, half = (r: number, y: number) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r * 0.78] as [number, number]; });
    return [
      slab(half(1.15, 0.12), 0.18, 0x3a48b8, [0, 0, -0.15]), ...half(1.15, 0.12).slice(1).map((p, i) => { const a = half(1.15, 0.12)[i]; return stick([a[0], a[1], 0], [p[0], p[1], 0], 0.065, 0.065, 0xffd860, true); }),
      ...[[-0.68, 0.46, 0.13], [-0.18, 0.8, 0.17], [0.44, 0.68, 0.12], [0.76, 0.36, 0.14], [0.12, 0.42, 0.08]].map(([x, y, r]) => slab(Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4 + Math.PI / 2, k = i % 2 ? r * 0.38 : r; return [Math.cos(a) * k, Math.sin(a) * k] as [number, number]; }), 0.05, 0xffffff, [x, y, 0.05], true, 0.01)),
      ball(0.24, skin, [0, -0.12, 0.25], false, 2), ball(0.27, 0xd8801c, [0, -0.04, 0.14], false, 2), stick([0, -0.68, 0.15], [0, -0.3, 0.2], 0.22, 0.34, 0xb0643c),
      ...[-1, 1].flatMap((s) => [stick([s * 0.26, -0.3, 0.2], [s * 0.66, -0.22, 0.25], 0.14, 0.12, skin), stick([s * 0.66, -0.22, 0.25], [s * 0.6, 0.16, 0.2], 0.12, 0.11, skin), ball(0.14, skin, [s * 0.6, 0.16, 0.2]),
        stick([s * 0.14, -0.68, 0.2], [s * 0.56, -0.82, 0.3], 0.15, 0.12, 0x7a4a30), stick([s * 0.56, -0.82, 0.3], [s * 0.5, -1.18, 0.2], 0.12, 0.1, skin)]),
    ];
  },
  // Orpheus: nốt nhạc, đàn lia có sóng, trăng và chữ z, bóng người xanh đi sau lưng
  skill_orpheus_a: () => [
    ...[[-0.5, -0.55], [0.48, -0.32]].flatMap(([x, y]) => [add(new THREE.SphereGeometry(0.3, 16, 12), mat(0xff86c8, true), [x, y, 0], [0, 0, 0.4], [1.15, 0.85, 0.7]), stick([x + 0.27, y, 0], [x + 0.27, y + 1.05, 0], 0.07, 0.07, 0xff86c8, true)]),
    stick([-0.25, 0.48, 0], [0.75, 0.72, 0], 0.12, 0.12, 0xffd0ec, true),
  ],
  skill_orpheus_b: () => [...lyre(), ...[-1, 1].flatMap((s) => [0.78, 1.05].map((r, i) => crescent(r, 0.12, s > 0 ? -0.55 : Math.PI - 0.55, s > 0 ? 0.55 : Math.PI + 0.55, i ? 0xff86c8 : 0xffc8e8, [0, 0, 0])))],
  // sông bạc uốn chéo, có dấu ngủ
  skill_orpheus_q: () => {
    const z = (x: number, y: number, s: number) => slab([[-1, 1], [1, 1], [1, 0.55], [-0.2, -0.55], [1, -0.55], [1, -1], [-1, -1], [-1, -0.55], [0.2, 0.55], [-1, 0.55]].map(([a, b]) => [a * s, b * s] as [number, number]), 0.06, 0xffffff, [x, y, 0.3], true, 0.01);
    const flow = (off: number, r: number, hex: number, at: number) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.15, -0.95], [-0.45, -0.35], [0.25, -0.75], [1.15, -0.1]].map(([x, y]) => new THREE.Vector3(x, y + off, at))), 40, r, 8), mat(hex, true));
    return [flow(0, 0.3, 0x8fa8d8, 0), flow(0.08, 0.13, 0xe8f2ff, 0.24), flow(-0.17, 0.05, 0xffffff, 0.3), z(-0.5, 0.28, 0.3), z(0.12, 0.72, 0.23), z(0.62, 1.0, 0.16)];
  },
  // cổng xanh ngọc, hồn bay ra
  skill_orpheus_r: () => {
    const jade = 0x2fd0a0, soul = (x: number, y: number, r: number) => [ball(r, 0xeafff6, [x, y, 0.35], true, 2), stick([x, y - r * 0.2, 0.35], [x - r * 1.5, y - r * 1.9, 0.3], r * 0.8, 0.01, 0xc0ffe4, true),
      ...[-1, 1].map((s) => ball(r * 0.17, 0x124a3a, [x + s * r * 0.34, y + r * 0.1, 0.35 + r], true))];
    return [
      slab([[-0.62, -0.9], [0.62, -0.9], [0.62, 0.15], [0.44, 0.55], [0, 0.74], [-0.44, 0.55], [-0.62, 0.15]], 0.06, 0x0f6a58, [0, 0, -0.15], true),
      ...[-1, 1].flatMap((s) => [stick([s * 0.7, -0.95, 0], [s * 0.7, 0.2, 0], 0.16, 0.14, jade), cube(0.42, 0.14, 0.34, 0x8affd0, [s * 0.7, -0.98, 0])]),
      torus(0.7, 0.15, jade, [0, 0.2, 0], undefined, false, Math.PI), ball(0.15, 0xffe68a, [0, 0.9, 0.1]),
      ...soul(0.2, 0.18, 0.25), ...soul(-0.18, -0.42, 0.2), ...soul(0.48, -0.5, 0.14),
    ];
  },
  // Medusa: đầu rắn há miệng, con mắt có tia nhìn, ổ rắn trong vũng xanh, băng bịt mắt bung ra
  skill_medusa_a: () => {
    const g = 0x62c84a;
    return [stick([-1.05, -0.95, 0], [-0.25, -0.1, 0], 0.16, 0.3, g), ball(0.42, g, [-0.15, 0.05, 0], false, 2),
      slab([[-0.3, 0.1], [0.25, 0.62], [0.95, 0.78], [1.05, 0.52], [0.1, 0.02]], 0.4, g), slab([[-0.2, -0.22], [0.2, -0.08], [0.98, -0.18], [0.88, -0.44], [0.15, -0.52]], 0.36, 0x4a9a38),
      ...[[0.8, 0.52, 0.8, 0.18], [0.62, -0.17, 0.66, 0.14]].map(([x0, y0, x1, y1]) => stick([x0, y0, 0.22], [x1, y1, 0.22], 0.075, 0.005, 0xffffff)),
      ball(0.12, 0xffe03a, [0.1, 0.4, 0.34], true), stick([0.1, -0.02, 0.1], [0.75, 0.1, 0.1], 0.06, 0.04, 0xff4a60, true),
      ...[-0.18, 0.18].map((y) => stick([0.72, 0.1, 0.1], [1.05, 0.1 + y, 0.1], 0.04, 0.005, 0xff4a60, true))];
  },
  skill_medusa_b: () => {
    const lens = (w: number, h: number, hex: number, z: number) => slab(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * w, Math.sin(a) ** 3 * h * 0.4 + Math.sin(a) * h * 0.6] as [number, number]; }), 0.06, hex, [0, -0.05, z], true, 0.01);
    return [lens(0.92, 0.56, 0x62c84a, 0), lens(0.75, 0.42, 0xf4ffd8, 0.1), ball(0.3, 0xffd020, [0, -0.05, 0.16], true, 2), cube(0.1, 0.46, 0.06, 0x241630, [0, -0.05, 0.48]),
      ...[-0.9, -0.45, 0, 0.45, 0.9].map((a) => stick([Math.sin(a) * 0.7, Math.cos(a) * 0.62, 0], [Math.sin(a) * 1.15, Math.cos(a) * 1.05, 0], 0.09, 0.01, 0xd8ff70, true))];
  },
  // rắn trồi khỏi đất nứt, vươn ra hai phía mà cắn
  skill_medusa_q: () => [
    add(new THREE.SphereGeometry(1, 18, 8), mat(0x6a4630), [0, -0.78, 0], undefined, [1.15, 0.22, 0.6]),
    ...[[-0.8, -0.62], [-0.36, -0.9], [0.42, -0.9], [0.86, -0.66], [0.04, -0.62]].map(([x, y], i) => gem(0.15 + (i % 2) * 0.05, 1.1, 0xa89078, [x, y, 0.45], [0, 0, i])),
    ...[-1, 1].flatMap((s) => {
      const path = [[0.08, -0.75], [0.16, -0.05], [0.4, 0.45], [0.72, 0.4]].map(([x, y]) => new THREE.Vector3(s * x, y + (s > 0 ? 0 : 0.18), 0.15)), h = path[3];
      return [add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 28, 0.16, 8), mat(0x3f9a34)),
        ball(0.24, 0x62c84a, [h.x, h.y + 0.02, h.z], false, 2),
        stick([h.x, h.y + 0.06, 0.15], [h.x + s * 0.5, h.y + 0.14, 0.15], 0.19, 0.06, 0x62c84a), stick([h.x, h.y - 0.1, 0.15], [h.x + s * 0.36, h.y - 0.36, 0.15], 0.13, 0.04, 0x4a9a38),
        stick([h.x + s * 0.36, h.y + 0.04, 0.3], [h.x + s * 0.38, h.y - 0.2, 0.3], 0.05, 0.004, 0xffffff), ball(0.075, 0xffe03a, [h.x + s * 0.06, h.y + 0.14, 0.4], true)];
    }),
  ],
  skill_medusa_r: () => [
    ...[-1, 1].flatMap((s) => [
      slab([[0.18, 0.2], [1.05, 0.46], [1.0, 0.06], [0.22, -0.18], [0.34, 0.0]].map(([x, y]) => [x * s, y] as [number, number]), 0.14, 0xa8345c),
      stick([s * 0.95, 0.26, 0], [s * 1.08, -0.5, 0], 0.1, 0.02, 0x8a2c50),
      add(new THREE.SphereGeometry(0.22, 16, 10), mat(0xeaff60, true), [s * 0.38, -0.48, 0.2], undefined, [1.25, 0.75, 0.6]), cube(0.07, 0.22, 0.05, 0x241630, [s * 0.38, -0.48, 0.36]),
    ]),
    ...[-0.5, 0, 0.5].map((a) => stick([Math.sin(a) * 0.3, 0.38, 0], [Math.sin(a) * 0.9, 0.98, 0], 0.07, 0.01, 0xfff070, true)),
  ],
  skill_mage_b: () => [
    ...orb.fire([0, 0.58, 0], 0.27), ...orb.ice([-0.55, -0.34, 0], 0.3), ...orb.shock([0.55, -0.34, 0], 0.32),
    ...[0, 1, 2].map((i) => torus(0.64, 0.075, 0xb080ff, [0, -0.03, -0.2], [0, 0, i * ((Math.PI * 2) / 3) + 2.05], true, 1.15)),
  ],
  skill_mage_r: () => [
    // mặt trời, thân xe vàng, hai bánh và vệt lửa
    ball(0.34, 0xfff2a0, [0.35, 0.5, -0.2], true, 2),
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return stick([0.35 + c * 0.42, 0.5 + s * 0.42, -0.2], [0.35 + c * 0.68, 0.5 + s * 0.68, -0.2], 0.08, 0.01, 0xffb428, true); }),
    cube(0.85, 0.5, 0.35, 0xf2bc45, [0.25, -0.25, 0.1]), cube(0.95, 0.12, 0.4, 0xffe68a, [0.25, 0.05, 0.1]),
    torus(0.33, 0.085, 0xffd040, [0.2, -0.62, 0.35]), ball(0.09, 0xfff2a0, [0.2, -0.62, 0.35], true),
    ...[-0.15, -0.45, -0.72].map((y, i) => stick([-1.15 + i * 0.15, y - 0.08, 0.1], [-0.3, y, 0.1], 0.01, 0.13, i === 1 ? 0xffb030 : 0xff6a20, true)),
  ],
  skill_healer_a: () => {
    const star = (r: number, hex: number, z: number) => slab(Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, k = i % 2 ? r * 0.3 : r; return [Math.cos(a) * k, Math.sin(a) * k]; }), 0.06, hex, [0.45, 0.45, z], true, 0.01);
    return [stick([-0.9, -0.9, 0], [0.4, 0.4, 0], 0.03, 0.22, 0xffd860, true), stick([-0.55, -0.55, 0.15], [0.42, 0.42, 0.15], 0.01, 0.09, 0xfffbe0, true), star(0.62, 0xffe680, 0.2), ball(0.2, 0xffffff, [0.45, 0.45, 0.3], true)];
  },
  skill_healer_b: () => {
    const at = (k: number) => { const off = Math.sin(k * Math.PI * 2.5) * 0.3; return new THREE.Vector3(-0.85 + 1.5 * k - off * 0.7, -0.85 + 1.5 * k + off * 0.7, 0); };
    const body = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => at(i / 20))), 60, 0.12, 6), mat(0x2fbe62));
    const h = at(1).add(new THREE.Vector3(0.16, 0.16, 0));
    return [body, ball(0.24, 0x4fd878, [h.x, h.y, 0]), ball(0.055, 0xfff070, [h.x - 0.1, h.y + 0.08, 0.22], true), ball(0.055, 0xfff070, [h.x + 0.1, h.y - 0.08, 0.22], true),
      ...[-0.05, 0.07].map((o) => stick([h.x + 0.15, h.y + 0.15, 0.05], [h.x + 0.4 + o, h.y + 0.4 - o, 0.05], 0.025, 0.008, 0xff4050, true)),
      ...[[-0.5, 0.4], [0.5, -0.45]].flatMap(([x, y]) => [cube(0.3, 0.1, 0.08, 0x70ff90, [x, y, 0], undefined, true), cube(0.1, 0.3, 0.08, 0x70ff90, [x, y, 0], undefined, true)])];
  },
  skill_healer_q: () => [
    cyl(0.95, 0.8, 0.24, 0x8d8a9e, [0, -0.62, 0]), cyl(0.78, 0.78, 0.06, 0x50d8f0, [0, -0.49, 0], undefined, true),
    stick([0, -0.5, 0], [0, 0.35, 0], 0.2, 0.08, 0x9fecff, true), ball(0.21, 0xe0fcff, [0, 0.42, 0], true),
    ...[-1, 1].flatMap((s) => [ball(0.14, 0x9fecff, [s * 0.34, 0.25, 0], true), ball(0.11, 0x70d8ff, [s * 0.56, -0.02, 0], true), ball(0.085, 0x70d8ff, [s * 0.68, -0.3, 0], true)]),
    ...[[-0.46, 0.6], [0.5, 0.56]].flatMap(([x, y]) => [cube(0.3, 0.1, 0.08, 0x70ff90, [x, y, 0], undefined, true), cube(0.1, 0.3, 0.08, 0x70ff90, [x, y, 0], undefined, true)]),
  ],
  skill_healer_r: () => [
    bolt([0, 0.18, 0.1], 1.9),
    torus(0.75, 0.07, 0x9a6cff, [0, -0.72, 0], [1.25, 0, 0], true),
    ...[[-0.6, 0.35], [0.62, 0.1]].flatMap(([x, y]) => [cube(0.34, 0.11, 0.08, 0x70ff90, [x, y, 0], undefined, true), cube(0.11, 0.34, 0.08, 0x70ff90, [x, y, 0], undefined, true)]),
  ],
  skill_archer_a: () => {
    // cung cong của Atalanta: hai cánh, bọc tay cầm màu kem, dây kéo về đuôi tên
    const g = new THREE.Group(); g.rotation.z = -Math.PI / 4;
    const limb = (s: number) => [stick([0, 0.42, 0], [s * 0.5, 0.3, 0], 0.11, 0.1, 0xa5562e), stick([s * 0.5, 0.3, 0], [s * 0.86, -0.08, 0], 0.1, 0.07, 0xa5562e), stick([s * 0.86, -0.08, 0], [s * 1.02, -0.02, 0], 0.07, 0.05, 0xf2bc45)];
    g.add(...limb(-1), ...limb(1), stick([-0.16, 0.42, 0.01], [0.16, 0.42, 0.01], 0.14, 0.14, 0xf4ead8),
      ...[-1, 1].map((s) => stick([s * 0.9, -0.07, 0.05], [0, -0.55, 0.14], 0.024, 0.024, 0xf7f4ff, true)),
      ...arrow([0, -0.55, 0.16], [0, 0.8, 0.16]));
    return [g];
  },
  // quả táo vàng có ánh
  skill_archer_b: () => [
    ball(0.6, 0xffc62a, [0, -0.12, 0], false, 2), ball(0.16, 0xfff4b0, [-0.24, 0.12, 0.52], true), stick([0, 0.4, 0], [0.12, 0.75, 0], 0.06, 0.045, 0x7a4a2c),
    slab([[0.1, 0.6], [0.4, 0.88], [0.75, 0.82], [0.48, 0.56]], 0.08, 0x58c048, [0, 0, 0.05]),
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + 0.3, c = Math.cos(a), n = Math.sin(a); return stick([c * 0.78, n * 0.78 - 0.12, -0.2], [c * 1.1, n * 1.1 - 0.12, -0.2], 0.07, 0.008, 0xffe680, true); }),
  ],
  skill_archer_q: () => [
    torus(0.68, 0.09, 0xff4050, [0, 0, 0], undefined, true), torus(0.32, 0.065, 0xff8090, [0, 0, 0], undefined, true), ball(0.12, 0xffe060, [0, 0, 0], true),
    ...[0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); return stick([c * 1.05, s * 1.05, 0.05], [c * 0.45, s * 0.45, 0.05], 0.13, 0.01, 0xff4050, true); }),
  ],
  skill_archer_r: () => [[-0.62, 0.3], [-0.1, 0.62], [0.55, 0.45], [-0.32, -0.3], [0.25, -0.12], [0.75, -0.3]].flatMap(([x, y]) => arrow([x + 0.25, y + 0.38, 0], [x - 0.1, y - 0.2, 0])),
  // Perseus: liềm harpe vung, mũ có cánh tan thành khói, khiên gương bật tên, người có cánh cắm xuống
  skill_perseus_a: () => [
    stick([-0.95, -0.95, 0], [-0.25, -0.25, 0], 0.1, 0.1, 0x7a4a2c), stick([-0.34, -0.34, 0], [-0.16, -0.16, 0], 0.17, 0.17, 0xf2bc45),
    stick([-0.2, -0.2, 0], [0.3, 0.3, 0], 0.09, 0.09, 0xe8f0ff),
    crescent(0.62, 0.34, -0.25, Math.PI * 1.25, 0xe8f0ff, [0.16, 0.44, 0]), crescent(1.12, 0.17, -0.9, 0.75, 0x6cc9e6, [-0.05, -0.05, -0.2]),
  ],
  skill_perseus_b: () => [
    add(new THREE.SphereGeometry(0.62, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc8d4e8), [-0.12, 0.05, 0]), cyl(0.76, 0.76, 0.13, 0xf2bc45, [-0.12, 0.05, 0], [0.18, 0, 0], false, 24),
    ...wing(0.4, 0.34, 1), ...wing(-0.64, 0.34, -1),
    ...[[-0.6, -0.38, 0.3], [-0.05, -0.5, 0.38], [0.5, -0.4, 0.28], [0.2, -0.82, 0.2], [-0.35, -0.86, 0.14]].map(([x, y, r]) => ball(r, 0x8a7ab0, [x, y, 0.1])),
  ],
  skill_perseus_q: () => [
    cyl(0.72, 0.72, 0.12, 0xd9982e, [-0.28, -0.12, 0], [Math.PI / 2, 0, 0], false, 28), cyl(0.56, 0.56, 0.06, 0xcdefff, [-0.28, -0.12, 0.09], [Math.PI / 2, 0, 0], true, 28), torus(0.72, 0.09, 0xf7cf6a, [-0.28, -0.12, 0.08]),
    stick([-0.62, -0.2, 0.15], [-0.2, 0.22, 0.15], 0.04, 0.07, 0xffffff, true),
    ...arrow([0.24, 0.05, 0.3], [1.05, 0.88, 0.3], 0xffd040),
    ...[0.2, 1.25, -0.6].map((a) => stick([0.26 + Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.35], [0.26 + Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.35], 0.07, 0.008, 0xffffff, true)),
  ],
  skill_perseus_r: () => [
    // đầu chúc xuống, cánh xoè hai bên, vòng chấn động dưới đất
    ball(0.25, 0xf3b48c, [0, -0.34, 0.1], false, 2), stick([0, -0.15, 0], [0, 0.45, 0], 0.24, 0.15, 0x6cc9e6),
    ...[-1, 1].flatMap((s) => [...wing(s * 0.14, 0.25, s, 1.35), stick([s * 0.1, 0.45, 0], [s * 0.22, 0.98, 0], 0.11, 0.07, 0xf3b48c)]),
    torus(0.8, 0.09, 0xffd850, [0, -0.72, 0], [1.25, 0, 0], true), torus(0.48, 0.06, 0xfff4c0, [0, -0.72, 0], [1.25, 0, 0], true),
    ...[-0.45, 0.45].map((x) => stick([x, 0.95, -0.1], [x * 0.8, -0.1, -0.1], 0.005, 0.06, 0xbfefff, true)),
  ],
  // Odysseus: tên xuyên ba lưỡi rìu, vò dầu đổ, bẫy dây có cọc, ngựa gỗ bụng lửa
  skill_odysseus_a: () => [
    ...[-0.62, 0, 0.62].flatMap((x) => [stick([x, -0.85, 0], [x, 0.02, 0], 0.07, 0.07, 0x9a6a42),
      torus(0.25, 0.1, 0xd8e4f4, [x, 0.26, 0], [0, 0, Math.PI * 0.72], false, Math.PI * 1.56)]),
    ...arrow([-1.12, 0.26, 0.12], [0.92, 0.26, 0.12], 0xffd040),
  ],
  skill_odysseus_b: () => {
    const jar = new THREE.Group(); jar.position.set(0.16, 0.3, 0); jar.rotation.z = 2.05;
    jar.add(add(new THREE.SphereGeometry(0.46, 18, 12), mat(0xc87040), [0, 0, 0], undefined, [1, 1.15, 1]), cyl(0.18, 0.24, 0.34, 0xc87040, [0, 0.6, 0]), torus(0.2, 0.065, 0x8a4a28, [0, 0.76, 0], [Math.PI / 2, 0, 0]), torus(0.45, 0.04, 0xffe0a0, [0, 0, 0], [Math.PI / 2, 0, 0]));
    return [jar, stick([-0.52, 0.02, 0.2], [-0.62, -0.66, 0.2], 0.08, 0.16, 0x8a6a10),
      ...[[-0.6, -0.72, 0.5], [0.0, -0.8, 0.46], [0.5, -0.74, 0.28]].map(([x, y, r]) => add(new THREE.SphereGeometry(r, 16, 8), mat(0x8a6a10), [x, y, 0], undefined, [1, 0.32, 1])),
      ball(0.09, 0xffe680, [-0.7, -0.62, 0.45], true)];
  },
  skill_odysseus_q: () => [
    torus(0.78, 0.09, 0xf0cc86, [0, -0.22, 0], [1.0, 0, 0]), torus(0.28, 0.065, 0xf0cc86, [0, -0.22, 0], [1.0, 0, 0]),
    ...[-1, 1].flatMap((s) => [stick([s * 0.9, -0.55, 0], [s * 0.98, 0.35, 0], 0.14, 0.14, 0x8a5a36), ball(0.15, 0xd8a870, [s * 0.98, 0.36, 0]),
      stick([s * 0.93, 0.0, 0.1], [s * 0.26, -0.2, 0.2], 0.045, 0.045, 0xf0cc86), torus(0.16, 0.045, 0xf0cc86, [s * 0.93, -0.03, 0], [Math.PI / 2, 0, 0])]),
    ...[0, 1, 2].map((i) => stick([-0.3 + i * 0.3, 0.3, 0], [-0.4 + i * 0.4, 0.72, 0], 0.06, 0.008, 0x60f0e0, true)),
  ],
  skill_odysseus_r: () => {
    const W = 0xc8904e, D = 0x7a4e2c;
    return [cube(1.15, 0.62, 0.5, W, [-0.1, -0.12, 0]), cube(0.34, 0.8, 0.4, W, [0.5, 0.35, 0], [0, 0, -0.45]), cube(0.62, 0.32, 0.4, W, [0.8, 0.72, 0], [0, 0, -0.25]),
      ...[0.62, 0.8].map((x, i) => stick([x - 0.06 * i, 0.86, 0], [x - 0.1, 1.16, 0], 0.09, 0.005, D)),
      ...[-0.55, 0.32].map((x) => cube(0.18, 0.44, 0.4, D, [x, -0.6, 0])), cube(1.36, 0.12, 0.55, D, [-0.1, -0.82, 0]),
      ...[-0.62, 0.42].map((x) => cyl(0.17, 0.17, 0.12, D, [x, -0.94, 0.25], [Math.PI / 2, 0, 0])),
      cube(0.56, 0.4, 0.08, 0x3c2618, [-0.16, -0.12, 0.27]), ...[[-0.32, 0.2], [-0.15, 0.34], [0.02, 0.22]].map(([x, h]) => stick([x, -0.3, 0.34], [x, -0.3 + h, 0.34], 0.13, 0.005, 0xff8a20, true)),
      ball(0.06, 0xfff070, [0.86, 0.76, 0.22], true), stick([-0.68, 0.1, 0], [-1.0, -0.4, 0], 0.12, 0.03, D)];
  },
  // Circe: đũa ngọc hồng, chén rượu tím tràn, lợn trong khói hồng, đầu sói và đầu sư tử
  skill_circe_a: () => [
    stick([-0.95, -0.95, 0], [0.25, 0.25, 0], 0.08, 0.1, 0x8a5636), torus(0.16, 0.07, 0xf2bc45, [0.3, 0.3, 0], [0, 0, -Math.PI / 4], false, Math.PI * 2),
    gem(0.34, 1.4, 0xff5a9c, [0.58, 0.58, 0.05], [0, 0, -Math.PI / 4], true),
    ...[[0.05, 0.85, 0.12], [0.95, 0.12, 0.1], [1.0, 0.95, 0.15]].map(([x, y, r]) => gem(r, 1.6, 0xffc0dc, [x, y, 0.1], [0, 0, 0], true)),
  ],
  skill_circe_b: () => [
    cyl(0.62, 0.3, 0.6, 0xf2bc45, [0, 0.08, 0], undefined, false, 24), cyl(0.1, 0.1, 0.5, 0xf2bc45, [0, -0.45, 0]), cyl(0.18, 0.46, 0.14, 0xd9982e, [0, -0.76, 0], undefined, false, 24),
    torus(0.62, 0.07, 0xffe68a, [0, 0.39, 0], [Math.PI / 2 - 0.25, 0, 0]), add(new THREE.SphereGeometry(0.56, 20, 10), mat(0xa050e0, true), [0, 0.4, 0], [-0.25, 0, 0], [1, 0.25, 1]),
    ...[-1, 1].flatMap((s) => [stick([s * 0.56, 0.4, 0.3], [s * 0.72, -0.1 - (s > 0 ? 0.25 : 0), 0.3], 0.13, 0.04, 0xb060f0, true), ball(0.1, 0xc880ff, [s * 0.78, -0.48, 0.3], true)]),
    ...[[-0.25, 0.75, 0.16], [0.2, 0.95, 0.11], [0.4, 0.68, 0.08]].map(([x, y, r]) => ball(r, 0xd8a0ff, [x, y, 0], true)),
  ],
  skill_circe_q: () => {
    const P = 0xffaab4;
    return [ball(0.55, P, [0, 0.05, 0], false, 2), cyl(0.26, 0.28, 0.2, 0xf08894, [0, -0.05, 0.55], [Math.PI / 2, 0, 0], false, 20),
      ...[-1, 1].flatMap((s) => [ball(0.055, 0x6b2b36, [s * 0.09, -0.05, 0.68]), ball(0.085, 0x1c1a22, [s * 0.23, 0.22, 0.48]),
        slab([[-0.2, 0], [0.2, 0], [s * 0.1, 0.38]], 0.1, 0xf08894, [s * 0.36, 0.45, 0.1])]),
      ...[[-0.72, -0.4, 0.34], [-0.3, -0.72, 0.3], [0.35, -0.7, 0.36], [0.78, -0.3, 0.28], [-0.85, 0.15, 0.2], [0.82, 0.3, 0.17]].map(([x, y, r]) => ball(r, 0xff70b0, [x, y, -0.1], true))];
  },
  skill_circe_r: () => {
    const wolf = new THREE.Group(), lion = new THREE.Group();
    wolf.position.set(-0.55, 0.28, -0.1);
    wolf.add(ball(0.42, 0xa8aec0, [0, 0, 0]), ball(0.2, 0xe4e8f0, [0, -0.2, 0.32]), ball(0.08, 0x1c1a22, [0, -0.14, 0.52]),
      ...[-1, 1].flatMap((s) => [slab([[-0.16, 0], [0.16, 0], [s * 0.06, 0.42]], 0.1, 0x6e7488, [s * 0.24, 0.3, 0]), ball(0.065, 0xffe060, [s * 0.16, 0.06, 0.38], true)]));
    lion.position.set(0.48, -0.3, 0.25);
    lion.add(...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return stick([Math.cos(a) * 0.3, Math.sin(a) * 0.3, -0.1], [Math.cos(a) * 0.72, Math.sin(a) * 0.72, -0.15], 0.17, 0.01, i % 2 ? 0xd8701c : 0xf29a2a); }),
      ball(0.42, 0xf2b854, [0, 0, 0], false, 2), ball(0.19, 0xffdc9c, [0, -0.16, 0.34]), ball(0.075, 0x3a1f1a, [0, -0.08, 0.53]),
      ...[-1, 1].map((s) => ball(0.065, 0x2a1a10, [s * 0.16, 0.09, 0.39])));
    return [wolf, lion];
  },
  elem_fire: () => orb.fire([0, 0, 0], 0.6),
  elem_ice: () => orb.ice([0, 0, 0], 0.6),
  elem_shock: () => [bolt([0, 0, 0], 1.3)],
  soul_on: () => [camp('soulLamp'), camp('soulLampGlow', new THREE.MeshBasicMaterial({ color: 0x70ffd8 }), [0, 0.14, 0])],
  soul_off: () => {
    const l = camp('soulLamp', new THREE.MeshStandardMaterial({ color: 0x6a6878, vertexColors: true }));
    l.geometry.computeBoundingBox();
    const top = l.geometry.boundingBox!.max.y;
    return [l, camp('soulLampGlow', mat(0x33303e), [0, 0.14, 0]), ...[[0.05, 0.08, 0.09], [0.18, 0.22, 0.12], [0.06, 0.42, 0.15]].map(([x, y, r]) => ball(r * top, 0xb8b4c8, [x * top, top * (1 + y), 0]))];
  },
  dash: () => {
    const boot = relic('swift');
    for (const m of boot) { m.position.set(0.15, -0.48, 0); m.scale.set(-1.1, 1.1, 1.1); }
    // lật gương đảo chiều mặt tam giác: vẽ hai mặt
    for (const m of boot as THREE.Mesh[]) { const c = (m.material as THREE.Material).clone(); c.side = THREE.DoubleSide; m.material = c; }
    return [...boot, ...[0.3, 0, -0.3].map((y, i) => stick([-1.2 + (i % 2) * 0.22, y, 0.3], [-0.42, y, 0.3], 0.01, 0.075, 0xbfefff, true))];
  },
  heart: () => [slab(HEART, 0.3, 0xf0405a, [0, 0, 0], false, 0.14), ball(0.14, 0xffb0bc, [-0.42, 0.36, 0.34], true)],
  // đúng món đang cầm trong trận (objs.glb); ngòi nổ và dấu trên thùng tự sáng như stage-objs.ts
  carry_crate: () => [obj('crate')],
  carry_oil: () => [obj('oil')],
  carry_barrel: () => [obj('barrel'), obj('barrel_mark', mat(0xffa024, true)), obj('spark', mat(0xffb030, true), [0.2, 1.5, 0])],
};
for (const e of ELEMS) {
  ICONS[`skill_mage_a_${e}`] = () => [...staff(ELEM_TAIL[e][0]), ...orb[e]([0.52, 0.52, 0.1], 0.34), ...tail([0.52, 0.52, 0.1], [-0.707, -0.707, 0], 0.22, ELEM_TAIL[e].slice(0, 1))];
  ICONS[`skill_mage_q_${e}`] = () => {
    const spikes = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + 0.35, x = Math.cos(a) * 0.82, z = Math.sin(a) * 0.82, h = 0.42 + (i % 3) * 0.12;
      if (e === 'fire') return stick([x, -0.35, z], [x * 1.08, -0.35 + h, z * 1.08], 0.19, 0.01, i % 2 ? 0xff6a20 : 0xffb030, true);
      if (e === 'ice') return add(new THREE.ConeGeometry(0.17, h * 1.3, 5), mat(i % 2 ? 0x5aaef0 : 0xb8ecff), [x * 1.05, -0.35 + h * 0.6, z * 1.05], [z * 0.3, 0, -x * 0.3]);
      return bolt([x, -0.05, z], 0.45 + (i % 3) * 0.1, -x * 0.5);
    });
    const c = ELEM_TAIL[e];
    return [torus(0.82, 0.11, c[1], [0, -0.35, 0], [Math.PI / 2, 0, 0], true), torus(0.48, 0.06, c[0], [0, -0.35, 0], [Math.PI / 2, 0, 0], true), ...spikes, ...orb[e]([0, 0.28, 0], 0.27)];
  };
}


// ---------- chụp ----------
interface Shot {
  objs: THREE.Object3D[];
  /** hướng từ vật tới máy */ dir?: V3;
  /** bỏ phần dưới độ cao này */ cut?: number;
  /** khung cố định: tâm và cạnh; thiếu thì ôm sát vật */ frame?: { at: V3; size: number };
  /** vẽ 2D lên ảnh, toạ độ trong ô 128; `at` đổi điểm 3D sang toạ độ ô */ paint?: (x: CanvasRenderingContext2D, at: (p: THREE.Vector3) => [number, number]) => void;
}

const big = document.createElement('canvas'), bx = big.getContext('2d')!;
big.width = big.height = BIG;
const ink = document.createElement('canvas'), ix = ink.getContext('2d')!;
ink.width = ink.height = CELL;
const small = document.createElement('canvas'), sx = small.getContext('2d')!;
small.width = small.height = CELL;

function shoot(s: Shot, out: CanvasRenderingContext2D, x: number, y: number): void {
  const group = new THREE.Group();
  group.add(...s.objs);
  scene.add(group);
  scene.updateMatrixWorld(true);
  const d = new THREE.Vector3(...(s.dir ?? [0.18, 0.22, 1])).normalize();
  cam.position.copy(d).multiplyScalar(30); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const inv = cam.matrixWorldInverse, box = new THREE.Box2(), v = new THREE.Vector3();
  if (s.frame) {
    v.set(...s.frame.at).applyMatrix4(inv);
    box.setFromCenterAndSize(new THREE.Vector2(v.x, v.y), new THREE.Vector2(s.frame.size, s.frame.size));
  } else {
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.visible) return;
      const index = o.geometry.index, n = index ? index.count : o.geometry.attributes.position.count;
      for (let i = 0; i < n; i++) {
        o.getVertexPosition(index ? index.getX(i) : i, v).applyMatrix4(o.matrixWorld);
        if (s.cut !== undefined && v.y < s.cut) continue;
        v.applyMatrix4(inv);
        box.expandByPoint(new THREE.Vector2(v.x, v.y));
      }
    });
  }
  const c = box.getCenter(new THREE.Vector2()), size = box.getSize(new THREE.Vector2());
  // vật chiếm 84% ô, thêm viền tối là khoảng 88%
  const half = Math.max(size.x, size.y) / 2 / (s.frame ? 1 : 0.845);
  cam.left = c.x - half; cam.right = c.x + half; cam.bottom = c.y - half; cam.top = c.y + half; cam.near = 1; cam.far = 80; cam.updateProjectionMatrix();
  renderer.clippingPlanes = s.cut === undefined ? [] : [new THREE.Plane(new THREE.Vector3(0, 1, 0), -s.cut)];
  renderer.render(scene, cam);
  scene.remove(group);
  bx.clearRect(0, 0, BIG, BIG);
  bx.drawImage(renderer.domElement, 0, 0);
  if (s.paint) {
    bx.save(); bx.scale(SS, SS);
    s.paint(bx, (p) => { const n = p.clone().project(cam); return [((n.x + 1) / 2) * CELL, ((1 - n.y) / 2) * CELL]; });
    bx.restore();
  }
  sx.clearRect(0, 0, CELL, CELL);
  sx.imageSmoothingQuality = 'high';
  sx.drawImage(big, 0, 0, CELL, CELL);
  ix.globalCompositeOperation = 'source-over';
  ix.clearRect(0, 0, CELL, CELL);
  ix.drawImage(small, 0, 0);
  ix.globalCompositeOperation = 'source-in';
  ix.fillStyle = INK; ix.fillRect(0, 0, CELL, CELL);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; out.drawImage(ink, x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4); }
  out.drawImage(small, x, y);
}

// ---------- người ----------
function actor(def: Def, clip: string, at: number): Actor {
  const a = new Actor(def, false);
  a.reset(0, 0, 0); a.root.position.set(0, 0, 0);
  a.both(clip, 0.01, 1, false, true, at); a.animate(0.001);
  return a;
}
const hero = (c: ClassId, clip: string, at: number): Actor => {
  const a = actor(HEROES[c], clip, at);
  a.u.uRim.value.set(CLASSES[c].color);
  return a;
};
const bonePos = (a: Actor, name: string) => { a.root.updateMatrixWorld(true); return a.root.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()); };

/** phủ màu lên phần đã vẽ */
function tint(x: CanvasRenderingContext2D, color: string, op: GlobalCompositeOperation = 'source-atop'): void {
  x.globalCompositeOperation = op; x.fillStyle = color; x.fillRect(0, 0, CELL, CELL); x.globalCompositeOperation = 'source-over';
}
function star(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, points = 5, inner = 0.45): void {
  x.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = (i / points) * Math.PI - Math.PI / 2, k = i % 2 ? r * inner : r; x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); }
  x.closePath(); x.fillStyle = color; x.fill(); x.strokeStyle = INK; x.lineWidth = 2; x.stroke();
}
function drop(x: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  x.beginPath(); x.moveTo(cx, cy - r * 2); x.quadraticCurveTo(cx + r * 1.3, cy, cx, cy + r); x.quadraticCurveTo(cx - r * 1.3, cy, cx, cy - r * 2);
  x.fillStyle = '#7fd8ff'; x.fill(); x.strokeStyle = INK; x.lineWidth = 2.5; x.stroke();
}

function face(c: ClassId, mood: Mood): Shot {
  const a = hero(c, mood === 'hurt' ? 'Hit_A' : 'Idle', mood === 'hurt' ? 0.25 : 0.01);
  const head = a.root.getObjectByName('head')!;
  if (mood === 'hurt') { a.body.rotation.set(-0.12, 0, 0.2); head.rotateX(-0.3); }
  if (mood === 'weak') { head.rotateZ(-0.17); a.body.rotation.z = -0.08; }
  // vầng trăng của Medea và chùm lông mũ Achilles cao hơn đầu nên lùi khung
  const size = c === 'heracles' || c === 'medusa' ? (mood === 'weak' ? 2.55 : 2.4) : c === 'mage' || c === 'warrior' || c === 'orpheus' ? (mood === 'weak' ? 2.35 : 2.2) : 1.95;
  a.stow(true);
  /** điểm trên mặt, theo xương đầu (mắt ở khoảng y 0.3, trước 0.45) */
  const on = (x: number, y: number, z = 0.5) => { scene.updateMatrixWorld(true); return head.localToWorld(new THREE.Vector3(x, y, z)); };
  if (mood === 'down') {
    const g = new THREE.Group(), mid = bonePos(a, 'head').setY(bonePos(a, 'head').y + 0.3);
    a.root.position.copy(mid).negate(); g.add(a.root); g.rotation.z = 1.3;
    return { objs: [g], dir: [0.3, 0.15, 1], frame: { at: [0.22, 0.12, 0], size: size + 0.75 }, paint: (x, at) => {
      tint(x, 'rgba(70,70,110,0.3)');
      for (const [sx0, sy0, r] of [[30, 22, 13], [66, 13, 10], [100, 24, 12]]) star(x, sx0, sy0, r, '#ffd83c');
      x.lineCap = 'round';
      for (const [w, col] of [[8, INK], [4, '#ffffff']] as const) {
        x.strokeStyle = col; x.lineWidth = w;
        for (const s of [-1, 1]) { const [ex, ey] = at(on(s * 0.2, 0.28)); x.beginPath(); x.moveTo(ex - 6, ey - 6); x.lineTo(ex + 6, ey + 6); x.moveTo(ex + 6, ey - 6); x.lineTo(ex - 6, ey + 6); x.stroke(); }
      }
    } };
  }
  return {
    objs: [a.root], dir: [0.42, 0.1, 0.9], cut: 0.9, frame: { at: [0, mood === 'ghost' ? 1.72 : mood === 'weak' ? 1.68 : 1.8, 0], size },
    paint: mood === 'hurt' ? (x) => { tint(x, 'rgba(255,30,40,0.45)'); star(x, 106, 26, 19, '#ff4a3c', 8, 0.4); star(x, 106, 26, 9, '#ffe060', 8, 0.4); }
      : mood === 'weak' ? (x, at) => {
        tint(x, 'rgba(205,215,235,0.36)');
        // miếng băng chéo nhỏ ở má, chừa mắt
        const [px, py] = at(on(0.34, 0.15));
        x.save(); x.translate(px, py); x.lineCap = 'round';
        for (const turn of [0.78, -0.78]) {
          x.save(); x.rotate(turn);
          for (const [w, col] of [[9, INK], [5, '#f4ead8']] as const) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(-6.5, 0); x.lineTo(6.5, 0); x.stroke(); }
          x.restore();
        }
        x.restore();
        drop(x, 106, 52, 13);
      }
      : mood === 'ghost' ? (x) => {
        tint(x, 'rgba(110,240,230,0.62)');
        // thân dưới tan thành vạt lượn
        x.globalCompositeOperation = 'destination-out';
        const fade = x.createLinearGradient(0, 60, 0, 128);
        fade.addColorStop(0, 'rgba(0,0,0,0.2)'); fade.addColorStop(1, 'rgba(0,0,0,0.8)');
        x.fillStyle = fade; x.fillRect(0, 0, 128, 128);
        x.fillStyle = '#000'; x.beginPath(); x.moveTo(0, 128);
        for (let i = 0; i <= 128; i += 4) x.lineTo(i, 108 + Math.sin(i / 7) * 8);
        x.lineTo(128, 128); x.fill();
        x.globalCompositeOperation = 'source-over';
      }
      : undefined,
  };
}

/** sáu biểu cảm theo thứ tự EMOTES: clip và giây trong clip */
const EMOTE: [string, number][] = [['Spellcast_Raise', 1.4], ['PickUp', 0.6], ['Spellcast_Long', 1.2], ['Death_A', 0.3], ['Cheer', 0.55], ['Sit_Floor_Idle', 0.5]];
/** dấu nhỏ ở góc cho sáu dáng khác hẳn nhau ở cỡ bé: vẫy, tim, mũi tên, chấm than, sao, ba chấm */
const MARKS: ((x: CanvasRenderingContext2D) => void)[] = [
  (x) => { x.lineCap = 'round'; for (const [w, col] of [[9, INK], [5, '#ffffff']] as const) { x.strokeStyle = col; x.lineWidth = w; for (const r of [9, 19]) { x.beginPath(); x.arc(96, 36, r, -1.2, 0.2); x.stroke(); } } },
  // tim liền: khe trên chỉ lõm nông, không thì đọc ra tim vỡ
  (x) => { x.beginPath(); x.moveTo(104, 14); x.bezierCurveTo(110, 1, 125, 6, 124, 19); x.bezierCurveTo(123, 29, 112, 36, 104, 43); x.bezierCurveTo(96, 36, 85, 29, 84, 19); x.bezierCurveTo(83, 6, 98, 1, 104, 14); x.closePath(); x.fillStyle = '#ff5070'; x.strokeStyle = INK; x.lineWidth = 5; x.lineJoin = 'round'; x.stroke(); x.fill(); },
  (x) => { x.beginPath(); for (const [px, py] of [[84, 22], [104, 6], [104, 15], [122, 15], [122, 29], [104, 29], [104, 38]]) x.lineTo(px, py); x.closePath(); x.fillStyle = '#70e070'; x.fill(); x.strokeStyle = INK; x.lineWidth = 3; x.stroke(); },
  (x) => { x.fillStyle = '#ff4a3c'; x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.roundRect(100, 5, 13, 30, 6); x.stroke(); x.fill(); x.beginPath(); x.arc(106.5, 46, 7, 0, 7); x.stroke(); x.fill(); },
  (x) => { star(x, 105, 24, 18, '#ffd83c'); star(x, 22, 30, 11, '#ffd83c'); },
  (x) => { x.fillStyle = '#ffffff'; x.strokeStyle = INK; x.lineWidth = 3; for (const i of [0, 1, 2]) { x.beginPath(); x.arc(82 + i * 18, 22, 7, 0, 7); x.stroke(); x.fill(); } },
];

/** bốn góc của đầu: Achilles thét, Vua Xương */
function headShot(a: Actor, cut: number): Shot { return { objs: [a.root], cut, dir: [0.12, 0.08, 1] }; }

function shot(name: string): Shot {
  const [kind, c, extra] = name.split('_') as [string, ClassId, string];
  if (kind === 'boon') return { objs: relic(c), dir: [0.22, 0.28, 1] };
  if (kind === 'face') return face(c, extra as Mood);
  if (kind === 'emote') {
    const [clip, t] = EMOTE[+extra], a = hero(c, clip, t);
    // cất vũ khí cho dáng tay đọc rõ
    a.stow(true);
    return { objs: [a.root], dir: [0.3, 0.18, 1], paint: MARKS[+extra] };
  }
  if (name === 'king') {
    const a = actor(FOES.king, 'Idle', 0.01);
    a.u.uGlow.value.set(0x8a20ff);
    a.stow(true);
    return headShot(a, 3.4);
  }
  if (name === 'turtle') return { objs: [actor(FOES.turtle, 'Idle', 0.01).root], dir: [0.5, 0.3, 0.8] };
  if (name === 'tiger') return { objs: [actor(FOES.tiger, 'tiger/idle', 0.01).root], cut: 1.2, dir: [0.14, 0.05, 1] };
  if (name === 'treant') {
    // mặt trên thân, lắp như trận đánh: mày và hàm là khớp rời
    const part = (n: string, m: THREE.Material, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], side = 1) => add(treant.get(`treant_${n}`)!, m, at, rot, [side, 1, 1]), eyes = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe27a) });
    return { objs: [part('trunk', bark), part('face', bark), part('jaw', bark, [0, 2.6, 0.75], [0.2, 0, 0]), part('eyes_glow', eyes), ...[1, -1].map((s) => part('brow', bark, [s * 0.2, 3.56, 1.1], [0, 0, s * 0.35], s))],
      dir: [0.12, 0.02, 1], cut: 2.05 };
  }
  if (name === 'tiger_back') {
    // đi khuất vào bụi, ngoái đầu lại nhìn
    const a = actor(FOES.tiger, 'tiger/walk', 0.2), turn = (n: string, y: number, x = 0) => { const b = a.root.getObjectByName(n)!; b.rotateY(y); b.rotateX(x); };
    turn('chest', 0.25); turn('neck', 0.85); turn('head', 0.95, -0.1);
    const green = (c: number) => new THREE.MeshStandardMaterial({ vertexColors: true, color: c, roughness: 0.9, side: THREE.DoubleSide });
    return { objs: [a.root, add(wood('bush'), green(0x3f8a62), [-0.2, 0, 2.1], undefined, 1.15), add(wood('bush'), green(0x35785a), [-1.5, 0, 0.9], [0, 1, 0], 0.9), add(wood('fern'), green(0x58a070), [0.9, 0, 1.1], undefined, 1.3)], dir: [0.55, 0.28, -0.9] };
  }
  if (name === 'fang') { const m = new THREE.Mesh(fang, solidMat); m.rotation.z = -0.35; return { objs: [m], dir: [0.3, 0.1, 1] }; }
  if (name === 'fox') {
    // chín đuôi dựng thành quạt sau đầu; quạt rộng gấp năm lần đầu nên phóng đầu lên cho còn đọc được mặt ở cỡ nhỏ
    const a = actor(FOES.fox, 'fox/idle', 0.01);
    a.tails!.reset(); a.tails!.update(0.001, 'fox/toss', 0, a.root); a.root.getObjectByName('head')!.scale.setScalar(1.75);
    return { objs: [a.root], cut: 1.3, dir: [0.1, 0, 1] };
  }
  if (name === 'tiger_bow') return { objs: [actor(FOES.tiger, 'tiger/bow', 2.4).root], dir: [0.75, 0.22, 0.8] };
  if (name === 'hide') return { objs: [add(spread(fair.get('hide')!), bark, [0, 0, 0], [0.95, 0, 0])], dir: [0.12, 0.2, 1] };
  if (name === 'lake') {
    // cổng giữa mặt nước, mặt trời mới nhô sau lưng
    const gate = fitTall(pass.get('torii'), 3)!, water = cyl(2.5, 2.5, 0.12, 0x4f9ab8, [0, -0.1, 0], undefined, false, 40), sun = cyl(1.15, 1.15, 0.05, 0xffb04a, [0, 1.35, -1.6], [Math.PI / 2, 0, 0], true, 40);
    return { objs: [water, sun, add(gate, bark), ...[[-1.5, 1.2, 0.7], [1.1, 1.6, 0.5], [0.2, 0.9, 0.45]].map(([x, z, w]) => cube(w, 0.03, 0.07, 0xd8f0f4, [x, -0.03, z], undefined, true))], dir: [0.28, 0.3, 1] };
  }
  if (name === 'keeper') {
    // đúng hình trong game: thân, hai tay, mắt, đèn; không lấy bàn tay trồi quanh nạn nhân
    const body = new Keeper().root.children[0];
    return { objs: [body], cut: 1.02, dir: [0.2, 0.1, 1] };
  }
  if (name === 'skill_warrior_r' satisfies `skill_${ClassId}_${Slot}`) {
    const a = hero('warrior', 'Idle', 0.01);
    const y = 1.85;
    return { ...headShot(a, 1.22), objs: [a.root,
      ...[0, 1].flatMap((i) => [crescent(0.9 + i * 0.26, 0.17, -0.65, 0.65, i ? 0xffa030 : 0xffd850, [0, y, 0.2]), crescent(0.9 + i * 0.26, 0.17, Math.PI - 0.65, Math.PI + 0.65, i ? 0xffa030 : 0xffd850, [0, y, 0.2])])] };
  }
  const make = ICONS[name];
  if (!make) throw new Error(`Chưa vẽ ô ${name}`);
  return { objs: make() };
}

/** chân dung mọi tướng xếp ngang, 200×160 một ô, từ cổ trở lên, thứ tự CLASS_IDS: /icons/dungeon-faces.webp */
async function portraits(): Promise<HTMLCanvasElement> {
  const W = 200, H = 160, sheet = document.createElement('canvas'), x = sheet.getContext('2d')!;
  sheet.width = W * CLASS_IDS.length; sheet.height = H;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(W, H, false); r.setClearColor(0x000000, 0);
  const s = new THREE.Scene(), pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 40);
  const pkey = new THREE.DirectionalLight(0xfff0e0, 2.2), prim = new THREE.DirectionalLight(0xffffff, 4);
  pkey.position.set(1.5, 2, 3); prim.position.set(-2.5, 1.5, -2);
  s.add(pkey, prim, new THREE.HemisphereLight(0xaab8ff, 0x403050, 1.3));
  // hơi nhìn từ dưới lên: đồ đội cao (trăng, rắn) bớt chiếm khung so với mặt
  pcam.position.set(3.7, -0.9, 9.3); pcam.lookAt(0, 0, 0); pcam.updateMatrixWorld();
  const v = new THREE.Vector3(), seen = (p: THREE.Vector3) => p.applyMatrix4(pcam.matrixWorldInverse);
  /** mép dưới tính từ cằm: râu thì chừa thêm, còn lại chỉ ló chút cổ áo */
  const BELOW: Partial<Record<ClassId, number>> = { healer: 0.3, heracles: 0.14 };
  const busts = CLASS_IDS.map((c) => {
    const a = new Actor(HEROES[c], false);
    a.reset(0, 0, 0); a.both('Idle', 0.01); a.animate(0.02); a.u.uRim.value.set(CLASSES[c].color);
    a.root.updateMatrixWorld(true);
    const m = a.mesh as THREE.SkinnedMesh, bone = a.root.getObjectByName('head')!;
    // trên xương đầu: cằm ở y 0, mặt trước 0.45
    const chin = seen(bone.localToWorld(new THREE.Vector3(0, 0, 0.45)));
    const head = m.skeleton.bones.findIndex((b) => b.name === 'head'), { position, skinIndex } = m.geometry.attributes;
    let top = -Infinity;
    for (let k = 0; k < position.count; k++) if (skinIndex.getX(k) === head) top = Math.max(top, seen(m.getVertexPosition(k, v).applyMatrix4(m.matrixWorld)).y);
    const bottom = chin.y - (BELOW[c] ?? 0.04);
    return { c, a, x: chin.x, bottom, tall: (top - bottom) / 0.97 };
  });
  /** mỗi người phóng cho đầy khung theo đồ đội của mình, nhưng đầu to nhất không quá 1,4 lần đầu nhỏ nhất */
  const least = Math.max(...busts.map((b) => b.tall)) / 1.4;
  for (const [i, { c, a, x: mid, bottom, tall: own }] of busts.entries()) {
    const tall = Math.max(own, least), half = (tall * W) / H / 2;
    pcam.left = mid - half; pcam.right = mid + half; pcam.bottom = bottom; pcam.top = bottom + tall; pcam.updateProjectionMatrix();
    prim.color.set(CLASSES[c].color); s.add(a.root);
    r.render(s, pcam);
    x.drawImage(r.domElement, i * W, 0);
    s.remove(a.root);
  }
  r.dispose();
  return sheet;
}

async function run(): Promise<void> {
  [relics, campSet, objSet, treant, fang, pass, fair] = await Promise.all([loadSolids('relics'), loadSolids('camp'), loadSolids('objs'), loadSolids('treant'), fangGeo(), loadSolids('pass'), loadSolids('fair'), loadRigs([...Object.values(HEROES), FOES.king, FOES.turtle, FOES.tiger, FOES.fox])]).then((r) => [r[0], r[1], r[2], r[3], r[4], r[5], r[6]] as const);
  const only = q.get('only'), list = only ? PICS.filter((n) => n.startsWith(only)) : PICS;
  const sheet = document.createElement('canvas');
  sheet.width = COLS * CELL; sheet.height = (only ? Math.ceil(list.length / COLS) : ROWS) * CELL;
  const out = sheet.getContext('2d')!;
  list.forEach((name, i) => {
    const x = (i % COLS) * CELL, y = Math.floor(i / COLS) * CELL;
    out.save(); out.beginPath(); out.rect(x, y, CELL, CELL); out.clip();
    shoot(shot(name), out, x, y);
    out.restore();
  });
  document.body.append(sheet);
  Object.assign(window, { __faces: await portraits(), __pics: sheet });
}
void run();
