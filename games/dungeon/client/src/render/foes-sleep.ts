// Điện Ngủ phía nhân vật: đồ đeo trên xương cho Mõ Canh, Bà Ru, Tướng Ngủ; vùng nhìn, vòng tiếng ồn, vòng ru, chữ "z ? !" trên đầu.
import * as THREE from 'three';
import { SLEEP } from '../../../shared/config.ts';
import { coneRay } from '../../../shared/sleep.ts';
import { EF, ENEMY_KINDS } from '../../../shared/types.ts';
import type { FloorData, GameEvent, SnapEnemy } from '../../../shared/types.ts';
import type { World } from '../../../shared/world.ts';
import { MATTER } from './actor-material.ts';
import { ball, blend, capsule, hoop, lathe, limb, mold, piece, rag, ss, surf, tint, type V } from './mold.ts';

// ── Đồ đeo ──
const WOOD = 0xa83a22, WOOD2 = 0x4a1a12, GOLD = 0xe0ac44, IRON = 0x34386a, RED = 0xa8203c, BONE = 0xd8cbaa;
const VIOLET = 0x6c2c86, VIOLET2 = 0x431c66, TAU = Math.PI * 2;
const gold = (g: THREE.BufferGeometry, o: Parameters<typeof piece>[3] = {}) => piece(g, GOLD, MATTER.metal, o);

type Bone = (name: string) => THREE.Object3D | undefined;
type Piece = [bone: string, list: THREE.BufferGeometry[]];
const cache = new Map<string, [string, THREE.BufferGeometry][]>();
function dress(key: string, bone: Bone, make: () => Piece[]): void {
  let list = cache.get(key);
  if (!list) cache.set(key, (list = make().map(([b, l]) => [b, mold(l, { belly: 0.28, foot: 0.82 })])));
  for (const [name, g] of list) {
    const at = bone(name);
    if (!at) continue;
    const mesh = new THREE.Mesh(g);
    // `skin`: Actor gán vật liệu nhân vật
    mesh.name = 'dress'; mesh.castShadow = false; mesh.userData.skin = true;
    at.add(mesh);
  }
}

/** Mõ cá: gốc ở tâm, khe quay ra +Z */
function drum(at: V): THREE.BufferGeometry[] {
  const [x, y, z] = at, grain = (p: THREE.Vector3) => tint(WOOD, 0.86 + 0.22 * Math.sin((p.y - y) * 46 + Math.sin(p.x * 13) * 2.4));
  return [
    piece(ball(0.36, 2), grain, MATTER.leather, { at, size: [1.16, 0.94, 0.96] }),
    // khe miệng mõ và hai môi khe
    piece(capsule([[x - 0.34, y - 0.05, z + 0.25], [x, y - 0.1, z + 0.355], [x + 0.34, y - 0.05, z + 0.25]], 0.046, { n: 5, k: 5 }), 0x140604),
    gold(limb([[x - 0.35, y + 0.02, z + 0.25], [x, y - 0.025, z + 0.365], [x + 0.35, y + 0.02, z + 0.25]], 0.017, { n: 5, k: 3 })),
    ...[-0.27, 0.27].map((d) => gold(hoop(0.3, 0.028, 'x', 10, 3), { at: [x + d, y, z], size: [1, 0.95, 0.97] })),
    // mắt cá chạm nổi và núm treo
    ...[-1, 1].map((s) => gold(ball(0.05, 1), { at: [x + s * 0.15, y + 0.1, z + 0.31] })),
    piece(hoop(0.09, 0.032, 'z', 8, 4), WOOD2, MATTER.leather, { at: [x, y + 0.35, z] }),
  ];
}
/** Đèn lồng giấy: gốc ở tâm */
function paperLamp(x: number, y: number, z: number): THREE.BufferGeometry[] {
  const belly: [number, number][] = [[0.1, -0.2], [0.21, -0.13], [0.25, 0], [0.21, 0.13], [0.1, 0.2]];
  return [
    piece(lathe(belly, 10, 180), (p) => blend(0xffd060, 0xe8561c, Math.min(1, Math.abs(p.y - y) * 4.4)), 0.34, { at: [x, y, z] }),
    ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; return piece(limb(belly.map(([r, h]): V => [x + Math.sin(a) * r * 1.03, y + h, z + Math.cos(a) * r * 1.03]), 0.012, { n: 4, k: 3 }), WOOD2); }),
    ...[-0.21, 0.21].map((d) => gold(lathe([[0, -0.03], [0.12, -0.03], [0.12, 0.03], [0, 0.04]], 6), { at: [x, y + d, z] })),
    piece(limb([[x, y - 0.24, z], [x, y - 0.33, z]], (t) => 0.02 + t * 0.05, { n: 2, k: 6 }), RED),
    piece(limb([[x, y - 0.33, z], [x, y - 0.44, z]], (t) => 0.06 * (1 - t) + 0.008, { n: 2, k: 6 }), tint(RED, 1.35)),
  ];
}
/** Mõ Canh: mõ cá đeo chéo vai, sào tre sau lưng treo đèn lồng, nón lính */
export const dressWatch = (bone: Bone): void => dress('watch', bone, () => {
  const d: V = [-0.66, -0.06, 0.26];
  return [
    ['chest', [
      ...drum(d),
      // dây đeo: qua vai phải, vòng sau lưng về đáy mõ
      piece(limb([[-0.66, 0.3, 0.26], [-0.25, 0.1, 0.24], [0.24, 0.14, 0.08], [0.24, 0.06, -0.2], [-0.15, -0.22, -0.2], [-0.5, -0.3, 0.12]], 0.035, { n: 12, k: 4, flat: [1.4, 0.7] }), 0x7a4a22, MATTER.leather),
      // dùi gõ giắt trên mõ
      piece(capsule([[-1.04, 0.22, 0.55], [-0.4, 0.34, 0.5]], 0.028, { n: 3, k: 5 }), 0xc08a50, MATTER.leather),
      piece(ball(0.08, 1), RED, MATTER.cloth, { at: [-1.04, 0.22, 0.55] }),
      // sào tre cong ra bên, đốt sáng hơn
      piece(limb([[0.08, -0.32, -0.26], [0.16, 0.7, -0.42], [0.34, 1.6, -0.4], [0.62, 1.93, -0.24], [0.86, 1.8, -0.14]], (t) => 0.045 - t * 0.02, { n: 11, k: 5 }), 0x9a8a3c, MATTER.leather),
      ...([[0.13, 0.3, -0.37], [0.2, 0.95, -0.43], [0.34, 1.6, -0.4]] as V[]).map((at) => piece(hoop(0.045, 0.016, 'y', 8, 3), 0xd0b860, MATTER.leather, { at })),
      piece(limb([[0.86, 1.8, -0.14], [0.86, 1.64, -0.14]], 0.01, { n: 1, k: 3 }), WOOD2),
      ...paperLamp(0.86, 1.42, -0.14),
    ]],
    ['head', [
      // nón dấu: chóp thấp vành đỏ, núm đồng
      piece(lathe([[0.4, 0.8], [0.62, 0.74], [0.6, 0.79], [0.4, 0.93], [0.2, 1.06], [0, 1.12]], 14, 60), (p) => blend(0x8a6a2c, 0xcca450, ss(0.74, 1.1, p.y)), MATTER.leather),
      piece(hoop(0.61, 0.028, 'y', 14, 3), RED, MATTER.cloth, { at: [0, 0.765, 0] }),
      piece(hoop(0.34, 0.03, 'y', 10, 3), RED, MATTER.cloth, { at: [0, 0.975, 0] }),
      gold(ball(0.075, 1), { at: [0, 1.15, 0] }),
      piece(limb([[0, 1.18, 0], [0, 1.28, -0.08], [0, 1.16, -0.24]], (t) => 0.05 * (1 - t) + 0.006, { n: 4, k: 5 }), tint(RED, 1.3), MATTER.hair),
    ]],
  ];
});
/** Bà Ru: khăn trùm ôm đầu (dưới vành mũ), áo choàng vai xếp nếp, chuỗi hạt sáng */
export const dressLull = (bone: Bone): void => dress('lull', bone, () => {
  // góc 0 là phía trước; khăn hở một khoảng trước mặt
  const hood = (u: number, v: number): V => {
    const open = 0.95 + 0.32 * Math.sin(v * Math.PI * 1.5) - 0.42 * ss(0.65, 1, v), a = open + u * (TAU - open * 2), back = ss(-0.2, -1, Math.cos(a)), fold = 1 + 0.06 * Math.sin(a * 11) * ss(0.15, 1, v);
    const r = (0.17 + 0.34 * Math.sin(Math.min(1, v * 1.9) * Math.PI / 2) + 0.06 * ss(0.6, 1, v)) * fold;
    return [Math.sin(a) * r, 0.8 - v * (0.8 + 0.38 * back), Math.cos(a) * r - 0.04 - 0.1 * back * v];
  };
  const edge = (u: number): V[] => Array.from({ length: 9 }, (_, i) => hood(u, i / 8));
  const cape = (u: number, v: number): V => {
    const a = u * TAU, r = (0.24 + 0.4 * Math.sin(v * Math.PI / 2)) * (1 + 0.09 * Math.sin(a * 12) * v);
    return [Math.sin(a) * r, 0.36 - v * 0.62 - 0.025 * Math.cos(a * 12) * v, Math.cos(a) * r * 0.86];
  };
  return [
    ['head', [
      piece(surf(20, 7, hood), (p) => blend(VIOLET2, 0x8a3cac, ss(-0.2, 0.8, p.y)), MATTER.cloth, { two: 0x1e0c30 }),
      ...[0, 1].map((u) => gold(limb(edge(u), (t) => 0.032 - t * 0.012, { n: 12, k: 4 }))),
      ...[0, 1].flatMap((u) => [0.4, 0.72].map((v, i) => { const [x, y, z] = hood(u, v); return piece(ball(0.032, 0), 0xd8b0ff, 0.45, { at: [x * 1.04, y, z + 0.035] }); })),
    ]],
    ['chest', [
      piece(surf(36, 3, cape, { wrap: true }), (p) => blend(VIOLET, VIOLET2, ss(0.3, -0.25, p.y)), MATTER.cloth, { two: 0x1e0c30 }),
      gold(limb(Array.from({ length: 19 }, (_, i) => cape((i % 18) / 18, 1)), 0.022, { n: 30, k: 3 })),
      ...Array.from({ length: 9 }, (_, i) => { const u = (i / 8 - 0.5) * 0.44, [x, y, z] = cape((u + 1) % 1, 0.74 + 0.2 * Math.cos((i / 8 - 0.5) * Math.PI)); return piece(ball(i === 4 ? 0.06 : 0.033, i === 4 ? 1 : 0), 0xd8b0ff, 0.42, { at: [x * 1.06, y, z * 1.06] }); }),
    ]],
  ];
});
/** Tướng Ngủ: mũ trụ gờ vàng ngù đỏ, sừng cong, giáp vai ba lớp, đai treo chùm chìa sáng */
export const dressGeneral = (bone: Bone): void => dress('general', bone, () => {
  const iron = (p: THREE.Vector3) => blend(0x232650, 0x47528c, ss(0.7, 1.5, p.y));
  const horn = (s: number): V[] => [[s * 0.62, 1.04, -0.02], [s * 1.02, 1.1, -0.02], [s * 1.24, 1.32, 0.04], [s * 1.14, 1.68, 0.16]];
  const key = (x: number, y: number, z: number, lean: number) => [
    piece(hoop(0.062, 0.022, 'z', 8, 3), 0xffca48, 0.4, { at: [x, y, z] }),
    piece(capsule([[x, y - 0.06, z], [x + lean, y - 0.3, z + 0.02]], 0.022, { n: 2, k: 4 }), 0xffca48, 0.4),
    ...[0.25].map((d) => piece(capsule([[x + lean * d * 3.4, y - d, z + 0.02], [x + lean * d * 3.4 + 0.085, y - d, z + 0.02]], 0.019, { n: 1, k: 3 }), 0xffca48, 0.4)),
  ];
  /** một lá giáp quanh đầu từ góc -span tới span (0 = trước mặt) */
  const lame = (from: number, span: number, y0: number, y1: number, r0: number, r1: number, dip = 0) => (u: number, v: number): V => {
    const a = from + u * span, r = r0 + (r1 - r0) * v;
    return [Math.sin(a) * r, y0 + (y1 - y0) * v - dip * v * ss(0, -1, Math.cos(a)), Math.cos(a) * r];
  };
  const GAP = 1.05, brow = lame(-GAP, GAP * 2, 0.9, 0.72, 0.72, 0.69);
  const nape = [[0.92, 0.68, 0.72, 0.79], [0.74, 0.5, 0.75, 0.83], [0.56, 0.3, 0.78, 0.88]].map(([y0, y1, r0, r1], i) => lame(GAP, TAU - GAP * 2, y0, y1, r0, r1, i * 0.04));
  return [
    ['head', [
      // chóp mũ: đáy ở trên mắt
      piece(lathe([[0.72, 0.87], [0.7, 1.02], [0.61, 1.2], [0.43, 1.35], [0.22, 1.44], [0, 1.47]], 13, 70), iron, MATTER.metal),
      gold(hoop(0.725, 0.052, 'y', 14, 3), { at: [0, 0.88, 0] }),
      piece(surf(8, 1, brow), tint(IRON, 0.85), MATTER.metal),
      gold(limb(Array.from({ length: 5 }, (_, i) => brow(i / 4, 1)), 0.028, { n: 8, k: 3 })),
      ...nape.map((f, i) => piece(surf(10, 1, f), tint(IRON, 1.25 - i * 0.2), MATTER.metal, { two: 0x14142a })),
      gold(limb(Array.from({ length: 11 }, (_, i) => nape[2](i / 10, 1)), 0.03, { n: 10, k: 3 })),
      // gờ dọc và huy hiệu trán
      gold(limb([[0, 1, 0.72], [0, 1.24, 0.59], [0, 1.46, 0.18], [0, 1.46, -0.22], [0, 1.24, -0.59], [0, 1, -0.72]], 0.038, { n: 6, k: 3 })),
      gold(ball(0.11, 0), { at: [0, 1.04, 0.7], size: [1, 1.2, 0.45] }),
      // ngù lông đỏ mềm
      gold(lathe([[0.11, 1.44], [0.07, 1.52], [0.1, 1.62], [0, 1.63]], 6)),
      ...[-0.14, 0, 0.14].map((x, i) => piece(limb([[x * 0.25, 1.6, 0], [x * 0.8, 1.92, -0.14], [x * 1.4, 1.84 - (i % 2) * 0.08, -0.52], [x * 1.7, 1.5 - (i % 2) * 0.1, -0.74]], (t) => 0.11 * Math.sin(Math.min(1, t * 1.6 + 0.15) * Math.PI / 2) * (1 - t * t) + 0.005, { n: 4, k: 4 }), tint(RED, 0.9 + (i % 3) * 0.2), MATTER.hair)),
      ...[-1, 1].flatMap((s) => [
        piece(limb(horn(s), (t) => 0.17 * (1 - t) ** 0.8 * (1 + 0.07 * Math.sin(t * 34)) + 0.006, { n: 6, k: 5 }), (p) => blend(0x8a6a4a, BONE, ss(1.05, 1.6, p.y)), MATTER.bone),
        gold(hoop(0.17, 0.035, 'x', 8, 3), { at: [s * 0.79, 1.07, -0.02] }),
      ]),
    ]],
    ['chest', [-1, 1].flatMap((s) => [
      ...[0, 1, 2].flatMap((i) => {
        const at: V = [s * (0.5 + i * 0.16), 0.33 - i * 0.16, 0], r = 0.3 - i * 0.02, tilt: V = [0, 0, -s * (0.25 + i * 0.22)];
        return [
          piece(lathe([[r, 0], [r * 0.82, 0.08], [0, 0.14]], 8, 70), tint(IRON, 1.35 - i * 0.22), MATTER.metal, { at, rot: tilt, size: [1, 1, 1.1] }),
          gold(hoop(r, 0.032, 'y', 8, 3), { at, rot: tilt, size: [1, 1, 1.1] }),
          ...(i < 2 ? [] : [piece(lathe([[0, 0.02], [r, 0]], 8), 0x14142a, MATTER.leather, { at, rot: tilt, size: [1, 1, 1.1] })]),
        ];
      }),
    ])],
    ['hips', [
      piece(lathe([[0.46, -0.12], [0.49, 0.02], [0.45, 0.14]], 10), RED, MATTER.cloth),
      gold(hoop(0.465, 0.026, 'y', 10, 3), { at: [0, 0.12, 0] }),
      piece(rag(0.17, -0.08, -0.52, (_x, v) => 0.47 + v * 0.1, 0.06, 5, 2), (p) => blend(RED, 0x5a1438, ss(-0.1, -0.5, p.y)), MATTER.cloth, { two: 0x2a0818 }),
      gold(ball(0.1, 0), { at: [0, 0.01, 0.5], size: [1, 1, 0.5] }),
      // vòng chìa bên hông: ba chiếc chìa to, tự sáng
      piece(hoop(0.14, 0.028, 'z', 7, 3), 0xffd870, 0.4, { at: [0.54, -0.1, 0.46] }),
      ...key(0.36, -0.22, 0.54, -0.08), ...key(0.54, -0.27, 0.57, 0.01), ...key(0.72, -0.21, 0.5, 0.1),
    ]],
  ];
});

// ── Dấu trên sàn và trên đầu ──
const SEG = 24, CONES = 6, RINGS = 10, LULLS = 6, MARKS = 64;
const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
/** ba chữ z, ?, ! vẽ sẵn trên một tấm */
function glyphs(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 192; c.height = 64;
  const x = c.getContext('2d')!;
  x.font = 'bold 54px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = '#1a0f28';
  [['z', '#bfd0ff'], ['?', '#ffe08a'], ['!', '#ff6a4a']].forEach(([t, col], i) => { x.strokeText(t, 32 + i * 64, 34); x.fillStyle = col; x.fillText(t, 32 + i * 64, 34); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
interface Ring { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; dur: number; r: number; alarm: number }

export class SleepFx {
  readonly root = new THREE.Group();
  private world: World | null = null;
  private cones: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; key: string }[] = [];
  private rings: Ring[] = [];
  private lulls: THREE.Group[] = [];
  private marks: THREE.InstancedMesh;
  private data = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
  private kind = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 2), 2);
  private woke = new Map<number, number>();
  private t = 0; private warm = 3; private n = 0;

  constructor() {
    for (let i = 0; i < CONES; i++) {
      const g = new THREE.BufferGeometry(), idx: number[] = [], col = new Float32Array((SEG + 2) * 3);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 2) * 3), 3));
      // đậm ở chân lính, nhạt dần ra xa, viền cuối sáng lại để thấy rõ tầm
      for (let k = 0; k <= SEG + 1; k++) col.fill(k ? 0.55 : 1, k * 3, k * 3 + 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      for (let k = 1; k <= SEG; k++) idx.push(0, k, k + 1);
      g.setIndex(idx);
      const m = flat(0xffc060, 0.3); m.vertexColors = true;
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false; mesh.renderOrder = 2;
      this.cones.push({ mesh, key: '' }); this.root.add(mesh);
    }
    const ring = new THREE.RingGeometry(0.975, 1, 72).rotateX(-Math.PI / 2);
    for (let i = 0; i < RINGS; i++) {
      const mesh = new THREE.Mesh(ring, flat(0xbfd8ff, 0.8));
      mesh.renderOrder = 3; this.rings.push({ mesh, t: 0, dur: 0, r: 1, alarm: 0 }); this.root.add(mesh);
    }
    const disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), edge = new THREE.RingGeometry(0.96, 1, 64).rotateX(-Math.PI / 2);
    const soft = flat(0x8a50d0, 0.07), rim = flat(0xb080ff, 0.3);
    for (let i = 0; i < LULLS; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(disc, soft), new THREE.Mesh(edge, rim));
      g.scale.setScalar(SLEEP.lull.deep);
      this.lulls.push(g); this.root.add(g);
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.setAttribute('iP', this.data); quad.setAttribute('iK', this.kind);
    this.data.setUsage(THREE.DynamicDrawUsage); this.kind.setUsage(THREE.DynamicDrawUsage);
    this.marks = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { map: { value: glyphs() } },
      vertexShader: 'attribute vec4 iP; attribute vec2 iK; varying vec2 vUv; varying float a; void main(){ vUv = vec2((uv.x + iK.x) / 3., uv.y); a = iK.y; vec4 mv = viewMatrix * vec4(iP.xyz, 1.); mv.xy += position.xy * iP.w; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying float a; void main(){ vec4 c = texture2D(map, vUv); if (c.a * a < .02) discard; gl_FragColor = vec4(c.rgb, c.a * a);\n#include <colorspace_fragment>\n}',
    }), MARKS);
    this.marks.frustumCulled = false; this.marks.renderOrder = 20;
    this.root.add(this.marks);
    this.clear();
  }
  floor(f: FloorData, w: World): void { this.world = f.rooms.some((r) => r.sleep) ? w : null; this.clear(); }
  clear(): void {
    for (const c of this.cones) { c.mesh.visible = false; c.key = ''; }
    for (const r of this.rings) { r.dur = 0; r.mesh.visible = false; }
    for (const l of this.lulls) l.visible = false;
    this.woke.clear(); this.marks.count = 0; this.warm = 3;
  }
  private ring(x: number, z: number, r: number, dur: number, color: number, alarm = 0): void {
    const it = this.rings.find((q) => !q.dur) ?? this.rings[0];
    it.t = 0; it.dur = dur; it.r = r; it.alarm = alarm;
    it.mesh.position.set(x, 0.06, z); it.mesh.material.color.setHex(color); it.mesh.visible = true;
  }
  event(e: GameEvent): void {
    if (e.k === 'noise') this.ring(e.x, e.z, e.r, 0.5, 0xbfd8ff);
    else if (e.k === 'wake') this.woke.set(e.id, 0.9);
    else if (e.k === 'alarm') {
      for (const r of this.rings) if (r.alarm === e.id) { r.dur = 0; r.mesh.visible = false; }
      if (e.dur > 0) this.ring(e.x, e.z, e.r, e.dur, 0xff8a30, e.id);
      else if (e.ok) this.ring(e.x, e.z, e.r, 0.4, 0xff5030);
    }
  }
  private mark(x: number, y: number, z: number, size: number, glyph: number, a: number): void {
    if (this.n >= MARKS) return;
    const i = this.n++;
    this.data.array[i * 4] = x; this.data.array[i * 4 + 1] = y; this.data.array[i * 4 + 2] = z; this.data.array[i * 4 + 3] = size;
    this.kind.array[i * 2] = glyph; this.kind.array[i * 2 + 1] = a;
  }
  private cone(i: number, x: number, z: number, yaw: number, seeing: boolean): void {
    const c = this.cones[i], w = this.world!;
    if (!c) return;
    c.mesh.visible = true;
    c.mesh.material.color.setHex(seeing ? 0xff3a20 : 0xffc060);
    const key = `${Math.round(x * 20)},${Math.round(z * 20)},${Math.round(yaw * 40)}`;
    if (key === c.key) return;
    c.key = key;
    const p = c.mesh.geometry.attributes.position;
    p.setXYZ(0, x, 0.05, z);
    for (let k = 0; k <= SEG; k++) {
      const a = yaw + (k / SEG - 0.5) * SLEEP.view.a, d = coneRay(w, x, z, a);
      p.setXYZ(k + 1, x + Math.sin(a) * d, 0.05, z + Math.cos(a) * d);
    }
    p.needsUpdate = true;
  }
  update(dt: number, foes: readonly SnapEnemy[]): void {
    this.t = (this.t + dt) % 600;
    // vài khung đầu vẽ thử dưới sàn để shader lên GPU trước trận
    if (this.warm > 0) {
      const on = --this.warm > 0;
      this.root.position.y = on ? -30 : 0;
      for (const c of this.cones) c.mesh.visible = on;
      for (const r of this.rings) r.mesh.visible = on;
      for (const l of this.lulls) l.visible = on;
      return;
    }
    if (!this.world) return;
    this.n = 0;
    let cones = 0, lulls = 0;
    for (const e of foes) {
      const [id, k, x, z, yaw, , st] = e, kind = ENEMY_KINDS[k];
      if (st & EF.CONE) this.cone(cones++, x, z, yaw, !!(st & EF.SEEING));
      if (kind === 'lull' && this.lulls[lulls]) { const l = this.lulls[lulls++]; l.visible = true; l.position.set(x, 0.035, z); }
      if (st & EF.ALARM) this.mark(x, 3.3 + Math.abs(Math.sin(this.t * 12)) * 0.2, z, 1.1, 2, 1);
      else if (st & EF.STIR) this.mark(x, 2.1 + Math.sin(this.t * 6) * 0.08, z, 0.9, 1, 1);
      else if (st & EF.SLEEP) for (let i = 0; i < 2; i++) {
        const u = (this.t * 0.45 + id * 0.37 + i * 0.5) % 1;
        this.mark(x + 0.35 + u * 0.5 + Math.sin(u * 7) * 0.1, 1.1 + u * 1.3, z, 0.3 + u * 0.35, 0, Math.sin(u * Math.PI) * 0.9);
      }
      const w = this.woke.get(id);
      if (w) this.mark(x, 2.6 + (0.9 - w) * 0.3, z, 1, 2, Math.min(1, w * 3));
    }
    for (let i = cones; i < CONES; i++) this.cones[i].mesh.visible = false;
    for (let i = lulls; i < LULLS; i++) this.lulls[i].visible = false;
    for (const [id, w] of this.woke) if (w <= dt) this.woke.delete(id); else this.woke.set(id, w - dt);
    for (const r of this.rings) {
      if (!r.dur) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.dur = 0; r.mesh.visible = false; continue; }
      // vòng nở tới đúng r rồi mờ đi; vòng gõ mõ nở đều theo thời gian gõ
      r.mesh.visible = true;
      r.mesh.scale.setScalar(Math.max(0.01, r.r * (r.alarm ? k : Math.min(1, k / 0.6))));
      r.mesh.material.opacity = r.alarm ? 0.9 * Math.min(1, (1 - k) / 0.3) : 0.75 * Math.min(1, (1 - k) / 0.4);
    }
    this.marks.count = this.n;
    this.data.needsUpdate = this.kind.needsUpdate = true;
  }
}
