// Sông Lethe: nước bạc tím chảy từ chỗ Orpheus, mặt người mờ trôi.
import * as THREE from 'three';
import { CLASSES, ORPHEUS } from '../../../../shared/config.ts';
import type { GameEvent } from '../../../../shared/types.ts';
import { SH } from '@hub/core/render/particles.ts';
import type { FxCtx } from '../../contracts.ts';
import type { FxPort } from './index.ts';
import { bank, commit, type Bank } from './orpheus-kit.ts';

const MAX = 4, FACES = 5, DRY = 0.7;

interface River { on: boolean; x: number; z: number; yaw: number; l: number; w: number; t0: number; until: number; mist: number }

// tấm rộng hơn dải một ít để bờ lượn được; vp tính bằng mét
const WATER_V = `varying vec2 vp; varying vec4 vA, vB;
void main(){ float s = sin(iA.z), c = cos(iA.z); vp = vec2(position.x * (iB.y + .24), position.z * (iB.x + .1) - .05); vA = iA; vB = iB;
  vec4 wp = vec4(iA.x + c * vp.x + s * vp.y, .045, iA.y - s * vp.x + c * vp.y, 1.); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const WATER_F = `uniform float uFlow; varying vec2 vp; varying vec4 vA, vB;
void main(){ float age = uT - vA.w, front = vB.x * clamp(age / uFlow, 0., 1.); if (age < 0. || front < .05) discard;
  float dry = clamp((uT - vB.z) / ${DRY}, 0., 1.);
  // bờ lượn quanh mép thật tối đa 0,1 m, hai đầu bo tròn
  float side = vp.x > 0. ? 3.1 : 11.7, hw = vB.y * .5 + (ns(vec2(vp.y * 1.7 + vB.w, side)) - .5) * .2;
  float rr = min(.5, front * .5); vec2 q = abs(vec2(vp.x, vp.y - front * .5)) - vec2(hw, front * .5) + rr;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - rr; if (d > 0.) discard;
  float f = ns(vec2(vp.x * 2.4 + sin(vp.y * 1.3) * .6, vp.y * .8 - uT * 2.1) + vB.w) * .6 + ns(vec2(vp.x * 6.5, vp.y * 1.8 - uT * 3.4)) * .4;
  float keep = smoothstep(dry - .12, dry + .12, ns(vec2(vp.x * 1.7, vp.y * 1.3) + 7.) * .8 + .1 + .2 * (1. - smoothstep(0., .5, -d)));
  // bọt bờ đứt đoạn
  float foam = smoothstep(-.16, -.05, d) * smoothstep(.42, .68, ns(vec2(vp.y * 3.4 - uT * 1.6, vp.x * 5. + side)));
  vec2 cell = vec2(vp.x * 5., (vp.y - uT * 1.4) * 3.4); float h = hh(floor(cell));
  float glint = step(.86, h) * (1. - smoothstep(.08, .34, length((fract(cell) - .5) * vec2(1., 1.7)))) * (.5 + .5 * sin(uT * 2.5 + h * 60.));
  vec3 col = mix(vec3(.05, .04, .13), vec3(.34, .32, .55), smoothstep(.34, .72, f));
  col = mix(col, vec3(.74, .73, .94), smoothstep(.64, .76, f));
  col = mix(col, vec3(1.05, 1.02, 1.2), max(foam * .75, glint));
  float a = max(.42 + .2 * smoothstep(.55, .8, f), max(foam * .7, glint * .9)) * smoothstep(0., .07, -d);
  gl_FragColor = vec4(col, a * keep * (1. - dry * dry)); }`;

const FACE_V = `varying vec2 vu; varying float va;
void main(){ vu = position.xy * 2.; float s = sin(iA.z), c = cos(iA.z); vec2 q = vec2(position.x * .8, -position.y * 1.05);
  vec4 wp = vec4(iA.x + c * q.x + s * q.y, .06, iA.y - s * q.x + c * q.y, 1.); va = iA.w; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const FACE_F = `varying vec2 vu; varying float va;
void main(){ vec2 p = vu + vec2(sin(vu.y * 5. + uT * 3.), 0.) * .05;
  float head = 1. - smoothstep(.65, 1., length(p * vec2(1.25, 1.)));
  float eye = 1. - smoothstep(.14, .26, length(vec2(abs(p.x) - .27, (p.y - .18) * 1.25)));
  float mouth = 1. - smoothstep(.1, .2, length(vec2(p.x * 1.3, p.y + .35)));
  float hole = max(eye, mouth);
  gl_FragColor = vec4(mix(vec3(.68, .64, .95), vec3(.05, .02, .12), hole), head * va * mix(.48, .85, hole)); }`;

export class Lethe {
  private rivers: River[] = Array.from({ length: MAX }, () => ({ on: false, x: 0, z: 0, yaw: 0, l: 0, w: 0, t0: 0, until: 0, mist: 0 }));
  private water: Bank; private faces: Bank;
  private t = 0;
  private fx: FxPort;

  constructor(fx: FxPort, root: THREE.Group) {
    this.fx = fx;
    const strip = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    this.water = bank(strip, MAX, ['iA', 'iB'], WATER_V, WATER_F, { uFlow: { value: ORPHEUS.flow } }, 2);
    this.faces = bank(new THREE.PlaneGeometry(1, 1), MAX * FACES, ['iA'], FACE_V, FACE_F, {}, 3);
    root.add(this.water.mesh, this.faces.mesh);
  }

  /** (x,z) có nằm trong một dải sông đang chảy không */
  covers(x: number, z: number): boolean {
    return this.rivers.some((r) => {
      if (!r.on) return false;
      const dx = x - r.x, dz = z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw), along = dx * s + dz * c;
      return along > -0.6 && along < r.l + 0.6 && Math.abs(dx * c - dz * s) < r.w / 2 + 0.6;
    });
  }

  event(e: GameEvent, c: FxCtx): void {
    if (e.k !== 'river') return;
    const r = this.rivers.find((k) => !k.on) ?? this.rivers.reduce((a, b) => (a.t0 < b.t0 ? a : b));
    const until = this.t + (e.until - c.now());
    Object.assign(r, { on: true, x: e.x, z: e.z, yaw: e.yaw, l: e.l, w: e.w, until, t0: until - CLASSES.orpheus.skills.q.dur! - ORPHEUS.flow, mist: 0 });
    this.fx.puff(SH.SMOKE, e.x, 0.15, e.z, 7, 0.5, 0xd8d0ff, 0x4a3a80, 0.8, 0.8, { out: 1.5, add: false, a: 0.4 });
  }

  update(dt: number): void {
    this.t += dt;
    this.water.mat.uniforms.uT.value = this.faces.mat.uniforms.uT.value = this.t;
    let w = 0, f = 0;
    const [wa, wb] = this.water.attr, fa = this.faces.attr[0];
    for (const r of this.rivers) {
      if (r.on && this.t >= r.until + DRY) r.on = false;
      if (!r.on) continue;
      wa.setXYZW(w, r.x, r.z, r.yaw, r.t0); wb.setXYZW(w, r.l, r.w, r.until, w * 3.7); w++;
      const s = Math.sin(r.yaw), c = Math.cos(r.yaw), age = this.t - r.t0, front = r.l * Math.min(1, age / ORPHEUS.flow), dry = Math.min(1, Math.max(0, (this.t - r.until) / DRY));
      for (let i = 0; i < FACES; i++) {
        // mỗi mặt trôi chậm xuôi dòng, hiện mờ lên rồi chìm
        const u = (age * 0.085 + i / FACES) % 1, d = u * r.l, side = Math.sin(i * 2.4 + d * 0.7) * r.w * 0.22;
        const a = Math.sin(u * Math.PI) * (d < front ? 1 : 0) * (1 - dry);
        if (a > 0.02) fa.setXYZW(f++, r.x + s * d + c * side, r.z + c * d - s * side, r.yaw + Math.sin(this.t * 0.6 + i) * 0.3, a);
      }
      if (this.t < r.until && (r.mist -= dt) <= 0) {
        r.mist = 0.11;
        const d = Math.random() * front, side = (Math.random() - 0.5) * r.w;
        this.fx.puff(SH.SMOKE, r.x + s * d + c * side, 0.1, r.z + c * d - s * side, 1, 0.2, 0xe4dcff, 0x6a58a8, 0.75, 1.3, { up: 0.2, add: false, a: 0.24 });
      }
    }
    commit(this.water, w); commit(this.faces, f);
  }

  clear(): void {
    for (const r of this.rivers) r.on = false;
    commit(this.water, 0); commit(this.faces, 0);
  }
}
