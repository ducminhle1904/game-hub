// Hang Cọp phía hình: đồ đeo của Ma Trành, dải sáng lúc nó chỉ tay, dấu phiếu trên đầu từng người.
import * as THREE from 'three';
import { hoop, lerp, limb, mold, piece, ss, surf, tint } from './mold.ts';
import type { Fate, GameEvent, SnapEnemy } from '../../../shared/types.ts';
import type { ActorsApi, ViewPlayer } from '../contracts.ts';

// ── Đồ đeo ──
const INDIGO = 0x2c4a78, RED = 0xc23a34, LEAF = 0xb0905a;
let robe: THREE.BufferGeometry | null = null, hat: THREE.BufferGeometry | null = null;
/** nón mê rách vành, dải đỏ bay sau gáy (theo xương đầu: đỉnh sọ 0,98) */
function tornHat(): THREE.BufferGeometry {
  const torn = [1, 1, 0.9, 1.04, 1, 0.72, 0.94, 1.02, 1, 0.86, 0.98, 1.05, 0.8, 1, 0.95, 0.68, 0.92, 1.03, 1, 0.88, 1.02, 0.94];
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.18, 0, 0.1)).setPosition(0, 0.84, -0.03);
  const out = [
    piece(surf(22, 4, (u, v) => { const a = (u - 0.5) * Math.PI * 2, r = 0.7 * v * (v > 0.9 ? torn[Math.round(u * 22) % 22] : 1); return [Math.sin(a) * r, 0.38 * (1 - v ** 1.3) - (v > 0.9 ? (1 - torn[(Math.round(u * 22) + 7) % 22]) * 0.35 : 0), Math.cos(a) * r]; }, { wrap: true, deg: 50 }),
      (p) => tint(LEAF, [1.1, 0.75, 0.98, 0.68, 0.9][Math.min(4, Math.round(Math.hypot(p.x, p.z) / 0.7 * 4))]), 0, { two: tint(LEAF, 0.4) }),
    piece(hoop(0.34, 0.035, 'y', 16, 4), RED, 0.1, { at: [0, 0.24, 0] }),
  ];
  for (const g of out) g.applyMatrix4(m);
  for (const [x, y, k] of [[-0.14, 0.72, 0.5], [0.2, 0.5, 0.85]]) {
    const end = y - 0.12; // xuống đều, chỉ lượn ngang nhẹ
    out.push(piece(limb([[x * 0.6, 1.07, -0.38], [x * 1.05, 1.02 - (1.07 - end) * 0.2, -0.68], [x * 1.5, 1.02 - (1.07 - end) * 0.55, -0.94], [x * 1.65, end, -1.14 - k * 0.2]], (t) => 0.085 * (1 - t) ** 0.8 + 0.006, { n: 12, k: 5, flat: [0.22, 1] }), RED, 0.1));
  }
  return mold(out, { belly: 0 });
}
/** áo chàm tả tơi: thân hở ngực, hai lớp vạt rách dần xuống dưới (theo xương ngực) */
function rags(): THREE.BufferGeometry {
  const drape = (r0: number, r1: number, y0: number, y1: number, open: number, tear: number, k: number) => piece(surf(18, 3, (u, v) => {
    const a = Math.PI * 2 * lerp(open, 1 - open, u), i = Math.round(u * 18), cut = [0, 1, 0.25, 0.7, 0.1, 0.9, 0.35, 0.55][i % 8] * tear, r = lerp(r0, r1, v ** 0.7) * (1 + 0.07 * Math.sin(i * 2.1) * v);
    return [Math.sin(a) * r, lerp(y0, y1 - cut, v), Math.cos(a) * r * 0.84];
  }, { deg: 55 }), (p) => tint(INDIGO, k * (0.55 + 0.75 * ss(y1 - tear, y0, p.y))), 0, { two: tint(INDIGO, 0.35) });
  return mold([
    drape(0.22, 0.4, 0.22, -0.34, 0.07, 0.14, 1.15), drape(0.34, 0.46, -0.24, -0.66, 0.1, 0.34, 0.85),
    piece(hoop(0.315, 0.04, 'y', 16, 4), 0x8a3a34, 0, { at: [0, -0.28, 0], size: [1, 1, 0.86] }),
    piece(limb([[0.17, 0.19, 0.17], [0.03, -0.06, 0.31], [-0.14, -0.28, 0.29]], 0.035, { n: 6, k: 5 }), tint(INDIGO, 1.7), 0),
  ], { belly: 0, foot: 0.85 });
}
export function dressTranh(bone: (name: string) => THREE.Object3D | undefined): void {
  robe ??= rags(); hat ??= tornHat();
  for (const [name, g] of [['chest', robe], ['head', hat]] as const) {
    const m = new THREE.Mesh(g);
    m.name = 'dress'; m.userData.skin = true; bone(name)?.add(m);
  }
}

// ── Dải chỉ tay và phiếu ──
const LURES = 3, VOTES = 4;
/** huy hiệu tròn: khúc xương viền xanh, lưỡi giáo viền đỏ; khác nhau cả hình lẫn màu */
function badge(fate: Fate): THREE.SpriteMaterial {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const x = c.getContext('2d')!, save = fate === 'saved';
  x.fillStyle = '#10161aee'; x.strokeStyle = save ? '#7dffb0' : '#ff6a52'; x.lineWidth = 7;
  x.beginPath(); x.arc(48, 48, 42, 0, 7); x.fill(); x.stroke();
  x.translate(48, 48); x.rotate(Math.PI / 4);
  x.fillStyle = save ? '#fff3d6' : '#dfe8f2';
  x.beginPath();
  if (save) { x.rect(-6, -20, 12, 40); for (const [a, b] of [[-8, -21], [8, -21], [-8, 21], [8, 21]]) { x.moveTo(a + 10, b); x.arc(a, b, 10, 0, 7); } } else { x.moveTo(0, -33); x.lineTo(14, -6); x.lineTo(5, 4); x.lineTo(5, 32); x.lineTo(-5, 32); x.lineTo(-5, 4); x.lineTo(-14, -6); }
  x.fill();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false });
}

export class TigerFx {
  readonly root = new THREE.Group();
  private strips: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; foe: number; pid: number; t: number; dur: number }[] = [];
  private icons: THREE.Sprite[] = []; private mats: Record<Fate, THREE.SpriteMaterial> = { saved: badge('saved'), slain: badge('slain') };
  private votes: readonly [number, Fate][] = [];
  /** giây còn giữ dấu phiếu sau khi đã chốt */ private linger = Infinity;
  private warm = 3; private v = new THREE.Vector3();
  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    for (let i = 0; i < LURES; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { l: { value: 1 }, t: { value: 0 }, k: { value: 0 }, a: { value: 1 } },
        vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        // mũi tên trôi về phía người bị chỉ; phần đã chạy tới sáng hơn để thấy còn bao lâu
        fragmentShader: `uniform float l, t, k, a; varying vec2 p; void main(){
  float d = p.y * l, side = abs(p.x) * 2., arrow = smoothstep(.35, .5, fract((d + side * .5) * .8 - t * 1.6)) * smoothstep(1., .85, fract((d + side * .5) * .8 - t * 1.6));
  float edge = smoothstep(1., .8, side), on = step(p.y, k);
  gl_FragColor = vec4(vec3(.35, 1., .62) * edge * (.16 + .5 * arrow + .34 * on) * a, 1.); }`,
      }));
      mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false;
      this.strips.push({ mesh, foe: 0, pid: 0, t: 0, dur: 0 }); this.root.add(mesh);
    }
    for (let i = 0; i < VOTES; i++) { const s = new THREE.Sprite(i % 2 ? this.mats.slain : this.mats.saved); s.scale.setScalar(1.05); s.renderOrder = 21; s.visible = false; this.icons.push(s); this.root.add(s); }
  }
  clear(): void { for (const s of this.strips) { s.foe = 0; s.mesh.visible = false; } for (const s of this.icons) s.visible = false; this.votes = []; this.linger = Infinity; this.warm = 3; }
  event(e: GameEvent): void {
    if (e.k === 'fate') { this.votes = e.votes; this.linger = e.fate ? 1 : Infinity; }
    if (e.k !== 'tiger') return;
    if (e.what === 'point') { const s = this.strips.find((q) => !q.foe) ?? this.strips[0]; s.foe = e.id; s.pid = e.pid ?? 0; s.t = 0; s.dur = e.dur; }
    else if (e.what === 'mute' || e.what === 'lure') for (const s of this.strips) if (s.foe === e.id) s.dur = Math.min(s.dur, s.t);
  }
  update(dt: number, foes: readonly SnapEnemy[], players: readonly ViewPlayer[], actors: Pick<ActorsApi, 'head'>): void {
    // vài khung đầu vẽ thử dưới sàn để shader lên GPU trước trận
    if (this.warm > 0) {
      const on = --this.warm > 0;
      this.root.position.y = on ? -30 : 0;
      for (const s of this.strips) s.mesh.visible = on;
      for (const s of this.icons) s.visible = on;
      return;
    }
    for (const s of this.strips) {
      s.t += dt;
      const f = s.foe ? foes.find((q) => q[0] === s.foe) : undefined, p = f && players.find((q) => q.id === s.pid);
      // hết giờ hay bị ngắt thì mờ dần trong 0,3 giây
      const a = 1 - Math.max(0, s.t - s.dur) / 0.3;
      s.mesh.visible = !!p && a > 0;
      if (a <= 0) s.foe = 0;
      if (!f || !p) continue;
      const dx = p.x - f[2], dz = p.z - f[3], l = Math.hypot(dx, dz) || 1, u = s.mesh.material.uniforms;
      s.mesh.position.set(f[2], 0.09, f[3]); s.mesh.rotation.y = Math.atan2(dx, dz); s.mesh.scale.set(0.9, 1, l);
      u.l.value = l; u.t.value = s.t; u.k.value = s.t / s.dur; u.a.value = Math.max(0, a);
    }
    this.linger -= dt;
    let n = 0;
    if (this.linger > 0) for (const [id, fate] of this.votes) {
      const h = this.icons[n] && actors.head(id, false, this.v);
      if (!h) continue;
      const s = this.icons[n++];
      s.material = this.mats[fate]; s.position.set(h.x, h.y + 1.15, h.z); s.visible = true;
    }
    for (; n < VOTES; n++) this.icons[n].visible = false;
  }
}
