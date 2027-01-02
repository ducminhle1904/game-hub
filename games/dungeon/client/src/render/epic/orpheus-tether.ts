// Dây trói chung theo tin `bound`: sợi nước bạc của sông Lethe, dây thừng của bẫy Odysseus.
import * as THREE from 'three';
import type { GameEvent } from '../../../../shared/types.ts';
import type { FxCtx } from '../../contracts.ts';
import { bank, commit, type Bank } from './orpheus-kit.ts';

const KNOTS = 8, TIED = 16, CUT = 0.3;

interface Knot { knot: number; rope: boolean; until: number; ids: number[] }

// dải nằm ngang, võng giữa; iB = (độ đứt 0..1, 1 = dây thừng): đứt thì hai nửa rút về hai đầu
const VERT = `varying float vu, vv, vc, vk, vl;
void main(){ vu = position.x + .5; vv = position.y * 2.; vc = iB.x; vk = iB.y; vec2 d = iA.zw - iA.xy; vl = length(d); vec2 n = vl > 1e-3 ? vec2(-d.y, d.x) / vl : vec2(1., 0.);
  float sag = sin(vu * 3.14159), wob = sin(vu * vl * 5. - uT * 7. * (1. - iB.y)) * mix(.07, .015, iB.y) * sag;
  vec2 g = iA.xy + d * vu + n * (position.y * mix(.3, .22, iB.y) + wob);
  vec4 wp = vec4(g.x, 1.05 - mix(.45, .6, iB.y) * sag - iB.x * .5, g.y, 1.); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const FRAG = `varying float vu, vv, vc, vk, vl;
void main(){ if (abs(vu - .5) < vc * .5) discard;
  float core = 1. - smoothstep(.15, .45, abs(vv)), halo = 1. - smoothstep(.3, 1., abs(vv));
  float bead = smoothstep(.55, 1., sin(vu * vl * 9. - uT * 8.));
  vec3 water = mix(vec3(.42, .3, .85), vec3(1.05, 1., 1.2), max(core * .7, bead));
  // thừng: hai tao xoắn, viền tối
  float twist = smoothstep(-.3, .3, sin(vu * vl * 26. + vv * 2.6));
  vec3 hemp = mix(vec3(.4, .24, .1), vec3(.95, .74, .42), twist) * (1. - .7 * smoothstep(.45, .75, abs(vv)));
  gl_FragColor = vec4(mix(water, hemp, vk), mix(max(halo * .45, core * .95), 1. - smoothstep(.65, .8, abs(vv)), vk) * (1. - vc)); }`;

export class Tethers {
  private knots: Knot[] = Array.from({ length: KNOTS }, () => ({ knot: 0, rope: false, until: 0, ids: [] }));
  private snapped = Array.from({ length: 32 }, () => ({ t: -9, rope: 0, ax: 0, az: 0, bx: 0, bz: 0 }));
  private ropes: Bank;
  private v = new THREE.Vector3(); private u = new THREE.Vector3();
  private ctx: FxCtx | null = null; private t = 0;

  constructor(root: THREE.Group) {
    this.ropes = bank(new THREE.PlaneGeometry(1, 1, 16, 1), KNOTS * TIED + 32, ['iA', 'iB'], VERT, FRAG, {}, 4);
    root.add(this.ropes.mesh);
  }

  event(e: GameEvent, c: FxCtx): void {
    this.ctx = c;
    if (e.k === 'bound') {
      const live = (k: Knot) => k.ids.length && this.t < k.until;
      const k = this.knots.find((o) => live(o) && o.knot === e.knot && o.rope === !!e.rope) ?? this.knots.find((o) => !live(o)) ?? this.knots.reduce((a, b) => (a.until < b.until ? a : b));
      if (k.knot !== e.knot || !live(k)) k.ids.length = 0;
      k.knot = e.knot; k.rope = !!e.rope; k.until = this.t + (e.until - c.now());
      for (const id of e.ids) {
        // một con chỉ nằm trên một sợi: sợi mới nhất
        for (const o of this.knots) { const i = o.ids.indexOf(id); if (i >= 0) o.ids.splice(i, 1); }
        if (k.ids.length < TIED) k.ids.push(id);
      }
    } else if (e.k === 'react' && (e.kind === 'wire' || e.kind === 'resonate')) {
      for (const k of this.knots) {
        const i = k.ids.indexOf(e.id);
        if (i < 0) continue;
        // dây điện đứt cả sợi, cộng hưởng chỉ gỡ con bị trúng
        if (e.kind === 'wire') { this.cut(k, -1); k.ids.length = 0; } else { this.cut(k, i); k.ids.splice(i, 1); }
      }
    }
  }

  /** cho đứt các đoạn nối với con thứ `only`, -1 = cả sợi */
  private cut(k: Knot, only: number): void {
    for (let i = 1; i < k.ids.length; i++) {
      if (only >= 0 && i !== only && i - 1 !== only) continue;
      const a = this.ctx!.actors.head(k.ids[i - 1], true, this.u), b = this.ctx!.actors.head(k.ids[i], true, this.v), s = this.snapped.find((o) => this.t - o.t > CUT);
      if (a && b && s) { s.t = this.t; s.rope = k.rope ? 1 : 0; s.ax = a.x; s.az = a.z; s.bx = b.x; s.bz = b.z; }
    }
  }

  update(dt: number): void {
    this.t += dt;
    this.ropes.mat.uniforms.uT.value = this.t;
    const [ra, rb] = this.ropes.attr;
    let n = 0;
    for (const k of this.knots) {
      if (!k.ids.length) continue;
      if (this.t >= k.until) { this.cut(k, -1); k.ids.length = 0; continue; }
      // nối lần lượt theo thứ tự bị trói; con đã chết thì rời sợi
      let has = false, x = 0, z = 0;
      for (let i = 0; i < k.ids.length; i++) {
        const h = this.ctx!.actors.head(k.ids[i], true, this.v);
        if (!h) { k.ids.splice(i--, 1); continue; }
        if (has) { ra.setXYZW(n, x, z, h.x, h.z); rb.setXYZW(n, 0, k.rope ? 1 : 0, 0, 0); n++; }
        has = true; x = h.x; z = h.z;
      }
    }
    for (const s of this.snapped) {
      const u = (this.t - s.t) / CUT;
      if (u >= 1) continue;
      ra.setXYZW(n, s.ax, s.az, s.bx, s.bz); rb.setXYZW(n, u, s.rope, 0, 0); n++;
    }
    commit(this.ropes, n);
  }

  clear(): void {
    for (const k of this.knots) k.ids.length = 0;
    for (const s of this.snapped) s.t = -9;
    commit(this.ropes, 0);
  }
}
