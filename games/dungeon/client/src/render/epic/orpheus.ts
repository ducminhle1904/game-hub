// Orpheus: đuôi dòng kẻ của nốt nhạc, bốn vạch đếm nhịp và sóng nhịp bốn; sông Lethe và đoàn hồn ở hai file cạnh.
import * as THREE from 'three';
import { ORPHEUS } from '../../../../shared/config.ts';
import type { GameEvent } from '../../../../shared/types.ts';
import { SH } from '@hub/core/render/particles.ts';
import type { FxCtx } from '../../contracts.ts';
import type { FxPort } from './index.ts';
import { bank, commit, type Bank } from './orpheus-kit.ts';
import { Lethe } from './orpheus-river.ts';
import { Tethers } from './orpheus-tether.ts';
import { Procession } from './orpheus-train.ts';

const NOTES = 24, BEATERS = 4, SWELL = 0.55, TICK_R = 1.25;

interface Note { on: boolean; pid: number; x: number; z: number; dx: number; dz: number; speed: number; left: number; run: number; hop: number; ended: number }

// đuôi năm dòng kẻ nằm ngang sau nốt nhạc; iB = (dài, bậc nảy, độ hiện)
const TAIL_V = `varying vec2 vu; varying vec2 vk;
void main(){ vu = vec2(position.x + .5, position.y * 2.); vk = iB.yz;
  float u = position.x - .5, wide = .62 + .13 * iB.y, wav = sin((u * iB.x) * 5. + uT * 9.) * .09 * -u;
  vec2 d = iA.zw, g = iA.xy + d * (u * iB.x - .12) + vec2(-d.y, d.x) * (position.y * wide + wav);
  vec4 wp = vec4(g.x, 1.15, g.y, 1.); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const TAIL_F = `varying vec2 vu; varying vec2 vk;
void main(){ float l = abs(fract(vu.y * 2.4 + .5) - .5) / max(fwidth(vu.y * 2.4), 1e-3);
  float line = 1. - smoothstep(.6, 1.6, l), lift = vk.x * .22;
  vec3 col = mix(vec3(.95, .3, .62), vec3(1.15, .95, 1.05), min(1., lift + vu.x * vu.x * .5));
  gl_FragColor = vec4(col, line * smoothstep(0., .7, vu.x) * min(1., .62 + vk.x * .2) * vk.y * step(abs(vu.y), .92)); }`;

// sàn dưới chân: w = 0 là vạch đếm nhịp (iB = số nhịp, giây nhịp, độ hiện), w = 1 là sóng nhịp bốn
const BEAT_V = `varying vec2 vp; varying vec4 vA, vB;
void main(){ vA = iA; vB = iB; vp = position.xy * 2. * iA.z; vec4 wp = vec4(iA.x + vp.x, .065, iA.y + vp.y, 1.); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const BEAT_F = `uniform float uSwell; varying vec2 vp; varying vec4 vA, vB;
void main(){ float r = length(vp), R = vA.z;
  if (vA.w < .5) {
    float g = fract(atan(vp.x, -vp.y) / 6.28318 + .5) * 4., i = floor(g), f = fract(g);
    float arc = smoothstep(.08, .14, f) * (1. - smoothstep(.86, .92, f)) * smoothstep(R * .74, R * .78, r) * (1. - smoothstep(R * .96, R, r));
    float n = vB.x, lit = i < n ? 1. : i > n ? 0. : smoothstep(0., .18, uT - vB.y);
    // ba nhịp đầu rất nhẹ, sáng dần theo nhịp
    float a = mix(.12, .34 + .09 * n, lit);
    gl_FragColor = vec4(mix(vec3(.75, .35, .6), vec3(1., .72, .86), lit), arc * a * vB.z);
  } else {
    float k = clamp((uT - vB.y) / uSwell, 0., 1.), fade = (1. - k) * (1. - k);
    if (r > R) discard;
    float edge = smoothstep(R - .45, R - .06, r), in_ = (1. - smoothstep(0., .25, abs(r - R * (.35 + .65 * k)))) * .4;
    gl_FragColor = vec4(mix(vec3(.98, .35, .66), vec3(1.15, .9, 1.), edge * fade), (edge * .7 + in_ * .5 + .03) * fade);
  } }`;

export class OrpheusFx {
  readonly root = new THREE.Group();
  private river: Lethe; private train: Procession; private ties: Tethers;
  private tails: Bank; private floor: Bank;
  private notes: Note[] = Array.from({ length: NOTES }, () => ({ on: false, pid: 0, x: 0, z: 0, dx: 0, dz: 0, speed: 0, left: 0, run: 0, hop: 0, ended: -9 }));
  private beats = Array.from({ length: BEATERS }, () => ({ id: 0, n: 0, t: -9, x: 0, z: 0 }));
  private swells = Array.from({ length: BEATERS * 2 }, () => ({ t: -9, x: 0, z: 0 }));
  private v = new THREE.Vector3(); private ctx: FxCtx | null = null; private t = 0;
  private fx: FxPort;

  constructor(fx: FxPort) {
    this.fx = fx;
    this.river = new Lethe(fx, this.root); this.train = new Procession(fx, this.root); this.ties = new Tethers(this.root);
    this.tails = bank(new THREE.PlaneGeometry(1, 1, 10, 1), NOTES, ['iA', 'iB'], TAIL_V, TAIL_F, {}, 4);
    this.floor = bank(new THREE.PlaneGeometry(1, 1), BEATERS * 3, ['iA', 'iB'], BEAT_V, BEAT_F, { uSwell: { value: SWELL } }, 3);
    this.root.add(this.tails.mesh, this.floor.mesh);
  }

  event(e: GameEvent, c: FxCtx): void {
    this.ctx = c;
    this.river.event(e, c); this.train.event(e, c); this.ties.event(e, c);
    if (e.k === 'proj' && e.look === 'note' && e.by > 0) {
      // nảy: viên mới xuất phát đúng chỗ viên cũ vừa trúng
      let hop = 0;
      if (e.q < 0) for (const o of this.notes) if ((o.on || this.t - o.ended < 0.3) && Math.hypot(o.x - e.x, o.z - e.z) < 1.6) hop = Math.max(hop, o.hop + 1);
      const p = this.notes.find((k) => !k.on && this.t - k.ended > 0.3) ?? this.notes.find((k) => !k.on) ?? this.notes[0];
      p.on = true; p.pid = e.pid; p.x = e.x; p.z = e.z; p.dx = Math.sin(e.yaw); p.dz = Math.cos(e.yaw); p.speed = e.speed; p.left = e.range; p.run = 0; p.hop = Math.min(3, e.q < 0 ? Math.max(1, hop) : 0);
    } else if (e.k === 'projEnd') {
      const p = this.notes.find((k) => k.on && k.pid === e.pid);
      if (!p) return;
      p.run = Math.max(0, p.run - Math.hypot(p.x - e.x, p.z - e.z)); p.x = e.x; p.z = e.z; p.on = false; p.ended = this.t;
      if (e.hit) this.fx.puff(SH.STAR, e.x, 1.2, e.z, 2 + p.hop * 2, 0.25, 0xffffff, 0xff78b8, 0.26 + p.hop * 0.07, 0.3, { out: 2 });
    } else if (e.k === 'beat') {
      const b = this.beats.find((k) => k.id === e.id) ?? this.beats.reduce((a, k) => (a.t < k.t ? a : k));
      b.id = e.id; b.n = e.n; b.t = this.t; b.x = e.x; b.z = e.z;
      c.actors.pluck(e.id);
      if (e.n !== 3) return;
      const w = this.swells.reduce((a, k) => (a.t < k.t ? a : k));
      w.t = this.t; w.x = e.x; w.z = e.z;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; this.fx.puff(SH.STAR, e.x + Math.sin(a) * 1.2, 0.5, e.z + Math.cos(a) * 1.2, 1, 0.1, 0xffe8f4, 0xff78b8, 0.32, 0.22, { out: 3 }); }
    }
  }

  update(dt: number, _now: number, _cam: THREE.PerspectiveCamera): void {
    this.t += dt;
    this.river.update(dt); this.train.update(dt); this.ties.update(dt);
    this.tails.mat.uniforms.uT.value = this.floor.mat.uniforms.uT.value = this.t;
    const [ta, tb] = this.tails.attr, [fa, fb] = this.floor.attr;
    let n = 0, f = 0;
    for (const p of this.notes) {
      if (p.on) {
        const step = p.speed * dt;
        p.x += p.dx * step; p.z += p.dz * step; p.left -= step; p.run += step;
        if (p.left <= 0) { p.on = false; p.ended = this.t; }
      }
      // đuôi còn nán lại 0,25 giây sau khi trúng
      const show = p.on ? 1 : 1 - (this.t - p.ended) / 0.25;
      if (show <= 0 || p.run < 0.05) continue;
      ta.setXYZW(n, p.x, p.z, p.dx, p.dz); tb.setXYZW(n, Math.min(p.run, 2.2 + p.hop * 0.25), p.hop, show, 0); n++;
    }
    for (const b of this.beats) {
      const age = this.t - b.t, beat = ORPHEUS.beat;
      // nhịp bốn: vạch đầy rồi tan; nhấc tay thì tắt sau một nhịp
      const show = b.n === 3 ? 1 - (age - 0.15) / 0.35 : 1 - (age - beat - 0.05) / 0.3;
      if (show <= 0) continue;
      const p = this.ctx?.actors.head(b.id, false, this.v);
      if (p) { b.x = p.x; b.z = p.z; } else b.t = -9;
      fa.setXYZW(f, b.x, b.z, TICK_R, 0); fb.setXYZW(f, b.n, b.t, Math.min(1, show), 0); f++;
    }
    for (const w of this.swells) {
      if (this.t - w.t >= SWELL) continue;
      fa.setXYZW(f, w.x, w.z, ORPHEUS.swell.r, 1); fb.setXYZW(f, 0, w.t, 1, 0); f++;
    }
    commit(this.tails, n); commit(this.floor, f);
  }

  clear(): void {
    this.river.clear(); this.train.clear(); this.ties.clear();
    for (const p of this.notes) { p.on = false; p.ended = -9; }
    for (const b of this.beats) b.t = -9;
    for (const w of this.swells) w.t = -9;
    commit(this.tails, 0); commit(this.floor, 0);
  }
}
