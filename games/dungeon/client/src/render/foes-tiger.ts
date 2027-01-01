// Hang Cọp phía hình: đồ đeo của Ma Trành, dải sáng lúc nó chỉ tay, dấu phiếu trên đầu từng người.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import type { Fate, GameEvent, SnapEnemy } from '../../../shared/types.ts';
import type { ActorsApi, ViewPlayer } from '../contracts.ts';

// ── Đồ đeo ──
const rand = rng(67), CLOTH = 0x6f8f84, DARK = 0x36524c, SCARF = 0x8a3a34;
const PART = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: 0x0c1f1a, side: THREE.DoubleSide });
/** vành vải loe, gấu rách thành dải nhọn dài ngắn */
function rag(r0: number, r1: number, y0: number, y1: number, seg: number, hex: number, tear: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r0, r1, y0 - y1, seg, 2, true).translate(0, (y0 + y1) / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < y1 + 0.01) p.setY(i, y1 - (i % 2 ? tear : tear * 0.15) * (0.6 + ((i * 7) % 5) * 0.16));
  g.computeVertexNormals();
  return paint(g, hex, 0.1, rand);
}
let shirt: THREE.BufferGeometry | null = null, scarf: THREE.BufferGeometry | null = null;
/** Ma Trành: khăn vấn hở đỉnh sọ, hai đuôi khăn bay sau gáy; áo nâu rách tới hông, để lộ tay chỉ và đôi chân mờ */
export function dressTranh(bone: (name: string) => THREE.Object3D | undefined): void {
  shirt ??= merge([rag(0.3, 0.44, 0.24, -0.3, 14, CLOTH, 0.05), rag(0.4, 0.5, -0.22, -0.48, 14, DARK, 0.3)]);
  scarf ??= smoothByAngle(merge([
    place(paint(new THREE.TorusGeometry(0.53, 0.085, 6, 18), SCARF, 0.08, rand), 0, 0.6, -0.02, 0, 1, Math.PI / 2 - 0.16),
    ...[-0.16, 0.18].map((x, i) => place(paint(new THREE.ConeGeometry(0.15, 1 + i * 0.3, 4).rotateX(-1.95), SCARF, 0.1, rand), x, 0.4 - i * 0.06, -1, 0, [1, 0.45, 1], 0, x)),
  ]), 45);
  for (const [name, g] of [['chest', shirt], ['head', scarf]] as const) {
    const m = new THREE.Mesh(g, PART);
    m.name = 'dress'; bone(name)?.add(m);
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
