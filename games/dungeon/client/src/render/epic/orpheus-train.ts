// Đừng Ngoảnh Lại: cổng âm phủ mở sau lưng, đoàn hồn choàng vải đi theo đường Orpheus vừa đi (`shared/trail.ts`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ORPHEUS } from '../../../../shared/config.ts';
import { newTrail, pushTrail } from '../../../../shared/trail.ts';
import type { GameEvent, V2 } from '../../../../shared/types.ts';
import { SH } from '@hub/core/render/particles.ts';
import { DE } from '../fx-decals.ts';
import type { FxCtx } from '../../contracts.ts';
import type { FxPort } from './index.ts';
import { bank, commit, type Bank } from './orpheus-kit.ts';

const MAX = 4, SOULS = 8, PTS = 24, OUT = 0.6, SPEED = 1.7, BACK = 3.5, POUR = 0.55;

interface Train { id: number; on: boolean; t0: number; born: number; until: number; gx: number; gz: number; gyaw: number; dust: number; mote: number; burst: boolean; trail: V2[] }

// dải trúng: đúng hợp các đoạn rộng `w` như `inTrail`, viền ở mép, gợn sáng mỗi nhịp đánh
const BAND_V = `uniform vec4 uBox; varying vec2 vg;
void main(){ vg = mix(uBox.xy, uBox.zw, position.xy + .5); vec4 wp = vec4(vg.x, .055, vg.y, 1.); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const BAND_F = `uniform vec2 uP[${PTS}]; uniform int uN; uniform float uHalf, uFade, uTick, uStep; varying vec2 vg;
void main(){ float d = 1e3, along = 0., run = 0.;
  for (int i = 1; i < ${PTS}; i++) { if (i >= uN) break;
    vec2 a = uP[i - 1], ab = uP[i] - a, ap = vg - a; float l = length(ab), k = clamp(dot(ap, ab) / max(l * l, 1e-6), 0., 1.), e = length(ap - ab * k);
    if (e < d) { d = e; along = run + l * k; } run += l; }
  if (d > uHalf) discard;
  float flow = ns(vec2(along * 1.4 + uT * 2.6, d * 3.4)), edge = 1. - smoothstep(.02, .11, uHalf - d);
  float age = mod(uTick, uStep), pulse = uTick < 0. ? 0. : exp(-age * 9.);
  vec3 col = mix(vec3(.01, .08, .11), vec3(.05, .28, .27), smoothstep(.5, .8, flow));
  // gợn sóng chạy dọc dòng và đốm lấp lánh
  float wave = smoothstep(.86, .99, sin(along * 5.5 + uT * 5. + sin(d * 5. + along) * 1.6)) * (.4 + .6 * flow);
  vec2 cell = vec2(along * 4. + uT * 5., d * 6.); float h = hh(floor(cell));
  float glint = step(.9, h) * (1. - smoothstep(.1, .38, length(fract(cell) - .5)));
  col = mix(col, vec3(.55, 1.05, .85), max(wave * .7, glint));
  col = mix(col, vec3(.6, .95, .82), max(edge, pulse * .35));
  gl_FragColor = vec4(col, (max(max(.14 + .14 * smoothstep(.55, .8, flow), edge * .75), max(wave * .4, glint * .8)) + pulse * .1) * uFade); }`;

// bóng người choàng vải; iA.w = độ hiện, iB = (pha bước, cao, chìm, dáng 0..3)
const SOUL_V = `attribute float aVar; varying vec3 vn, vv, vp; varying float vk;
void main(){ vp = position; vk = aVar; float walk = uT * 4.5 + iB.x, s = sin(iA.z), c = cos(iA.z);
  vec3 p = position; float low = 1. - smoothstep(.0, .75, p.y);
  // phần của dáng khác thì dồn về một điểm
  float mine = aVar < -.5 || abs(aVar - iB.w) < .5 ? 1. : 0.;
  p.x += sin(walk) * .07 * (p.y - .5) + sin(uT * 4. + p.y * 9. + iB.x) * .05 * low; p.z += sin(walk + p.y * 7.) * .07 * low;
  p.y += abs(sin(walk)) * .09; p *= iB.y * mine;
  vec4 wp = vec4(iA.x + c * p.x + s * p.z, p.y + iB.z, iA.y - s * p.x + c * p.z, 1.);
  vn = normalize(mat3(viewMatrix) * vec3(c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z));
  vec4 mv = viewMatrix * wp; vv = -mv.xyz; gl_Position = projectionMatrix * mv; vp.z = iA.w; }`;
const SOUL_F = `varying vec3 vn, vv, vp; varying float vk;
void main(){ float f = abs(dot(normalize(vn), normalize(vv))), rim = pow(1. - f, 1.4), line = smoothstep(.55, .85, 1. - f);
  // khoang mặt tối: mặt quay về trước
  float face = (1. - smoothstep(.1, .17, length(vec2(vp.x, (vp.y - 1.42) * .85)))) * step(0., dot(normalize(vn), normalize(vv)));
  float hem = smoothstep(.05, .55, vp.y);
  vec3 col = mix(vec3(.03, .24, .27), vec3(.3, .75, .65), rim);
  col = mix(col, vec3(.85, 1.35, 1.1), line);
  col += vec3(.16, .34, .28) * smoothstep(1.3, 1.45, vp.y);
  col = mix(col, vec3(.0, .03, .05), face);
  // mũ trụ sáng ánh đồng, tóc dài sẫm, khăn trùm nhạt: nhìn từ trên còn phân được người
  if (vk > .5 && vk < 1.5) col = mix(col, vec3(.85, 1.0, .7), .4);
  else if (vk > 1.5 && vk < 2.5) col *= .42;
  else if (vk > 2.5) col = mix(col, vec3(.5, .7, .95), .4);
  gl_FragColor = vec4(col, max(max(.34 + line * .62, face * .9), vk > .5 ? .7 : 0.) * hem * vp.z); }`;

// cổng vòm xoáy rộng 3,1 m cao 4,6 m; iA.w = độ mở, iB = (độ sáng, chớp lúc hồn tuôn ra, độ trong)
const GATE_V = `varying vec2 vu; varying float vo; varying vec3 vb;
void main(){ vu = position.xy + .5; vo = iA.w; vb = iB.xyz; float s = sin(iA.z), c = cos(iA.z), x = position.x * 3.1 * iA.w * iB.w, y = (position.y + .5) * 4.6 * (.35 + .65 * iA.w) * iB.w;
  vec4 wp = vec4(iA.x + c * x, y, iA.y - s * x, 1.); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const GATE_F = `varying vec2 vu; varying float vo; varying vec3 vb;
void main(){ vec2 p = vec2((vu.x - .5) * 2., max(0., vu.y - .66) * 2.95); float r = length(p); if (r > 1.) discard;
  vec2 q = (vu - vec2(.5, .45)) * vec2(2., 2.7); float d = length(q), g = atan(q.y, q.x);
  float n = ns(vec2(d * 5. - uT, g * 2.));
  // ba tay xoáy cuộn vào tâm
  float arm = smoothstep(.25, .95, sin(g * 3. + d * 10. - uT * 3.2 + n * 1.5)) * smoothstep(.08, .35, d);
  float rim = smoothstep(.78, .9, r), halo = smoothstep(.55, .85, r);
  vec3 col = mix(vec3(.0, .05, .08), vec3(.12, .5, .44), halo * .6);
  col = mix(col, vec3(.45, 1.15, .9), arm);
  col = mix(col, vec3(.85, 1.6, 1.25), rim);
  col += vec3(.5, .9, .7) * vb.y * (1. - d * .5);
  float a = max(max(.55, arm * .88), rim);
  gl_FragColor = vec4(col * vb.x, a * vb.z * vo * smoothstep(0., .06, vu.y)); }`;

/** người choàng vải cao chừng 1,75 m, mặt trước +Z; `aVar` -1 là phần chung, 0 mũ choàng, 1 mũ trụ, 2 tóc dài, 3 khăn trùm xoà vai */
function soulShape(): THREE.BufferGeometry {
  const tag = (g: THREE.BufferGeometry, v: number) => g.setAttribute('aVar', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1));
  const lathe = (pts: number[][], n: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const robe = lathe([[0.4, 0], [0.28, 0.35], [0.2, 0.75], [0.31, 1.08], [0.25, 1.2], [0.08, 1.27]], 10);
  const head = new THREE.SphereGeometry(0.19, 10, 8).scale(1, 1.15, 1).translate(0, 1.5, 0.03);
  const arm = (s: number) => new THREE.CylinderGeometry(0.05, 0.09, 0.6, 6, 1, true).rotateX(-0.75).rotateZ(s * 0.18).translate(s * 0.33, 0.93, 0.18);
  const hood = new THREE.ConeGeometry(0.2, 0.42, 8, 1, true).rotateX(-0.6).translate(0, 1.7, -0.08);
  const helm = new THREE.SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 1.5, 0);
  const crest = new THREE.TorusGeometry(0.25, 0.07, 4, 10, Math.PI).rotateY(Math.PI / 2).translate(0, 1.58, -0.02);
  const hair = lathe([[0.34, 0.85], [0.3, 1.15], [0.25, 1.45], [0.18, 1.66], [0.02, 1.72]], 8).scale(1, 1, 0.6).translate(0, 0, -0.14);
  const veil = lathe([[0.4, 0.95], [0.27, 1.22], [0.23, 1.5], [0.11, 1.7], [0.01, 1.73]], 10).translate(0, 0, -0.05);
  return mergeGeometries([tag(robe, -1), tag(head, -1), tag(arm(1), -1), tag(arm(-1), -1), tag(hood, 0), tag(helm, 1), tag(crest, 1), tag(hair, 2), tag(veil, 3)]);
}

export class Procession {
  private trains: Train[] = Array.from({ length: MAX }, () => ({ id: 0, on: false, t0: 0, born: 0, until: 0, gx: 0, gz: 0, gyaw: 0, dust: 0, mote: 0, burst: false, trail: [] }));
  private bands: Bank[]; private souls: Bank; private gates: Bank;
  /** hướng ngắm lúc bấm R, để vẽ đoạn đầu nằm sau lưng */ private faced = new Map<number, number>();
  private cutTrail: V2[] = Array.from({ length: PTS }, () => ({ x: 0, z: 0 })); private seen: V2[] = [];
  private v = new THREE.Vector3(); private at = { x: 0, z: 0, yaw: 0 };
  private ctx: FxCtx | null = null; private t = 0;
  private fx: FxPort;

  constructor(fx: FxPort, root: THREE.Group) {
    this.fx = fx;
    const quad = new THREE.PlaneGeometry(1, 1);
    this.bands = this.trains.map(() => bank(quad, 1, [], BAND_V, BAND_F, {
      uBox: { value: new THREE.Vector4() }, uP: { value: Array.from({ length: PTS }, () => new THREE.Vector2()) }, uN: { value: 0 },
      uHalf: { value: ORPHEUS.train.w / 2 }, uFade: { value: 0 }, uTick: { value: -1 }, uStep: { value: ORPHEUS.train.tick },
    }, 2));
    this.souls = bank(soulShape(), MAX * SOULS, ['iA', 'iB'], SOUL_V, SOUL_F, {}, 5);
    this.gates = bank(quad, MAX, ['iA', 'iB'], GATE_V, GATE_F, {}, 4);
    root.add(...this.bands.map((b) => b.mesh), this.souls.mesh, this.gates.mesh);
  }

  event(e: GameEvent, c: FxCtx): void {
    this.ctx = c;
    if (e.k === 'skill' && e.s === 'r') this.faced.set(e.id, Math.atan2(e.ax - e.x, e.az - e.z));
    else if (e.k === 'train') {
      const old = this.trains.find((k) => k.on && k.id === e.id);
      // bị huỷ: đoàn đang đi thì tan dần
      if (e.until <= c.now()) { if (old) old.until = Math.min(old.until, this.t); return; }
      const p = c.actors.head(e.id, false, this.v);
      if (!p) return;
      const r = old ?? this.trains.find((k) => !k.on) ?? this.trains[0], yaw = this.faced.get(e.id) ?? 0;
      r.id = e.id; r.on = true; r.born = this.t; r.t0 = this.t + (e.t0 - c.now()); r.until = this.t + (e.until - c.now()); r.dust = r.mote = 0; r.burst = false;
      r.trail = newTrail(p.x, p.z, yaw, ORPHEUS.train.len);
      // cổng sau lưng, dính tường thì kéo lại gần
      const dx = -Math.sin(yaw), dz = -Math.cos(yaw), d = Math.max(0.6, Math.min(BACK, (c.ray?.(p.x, p.z, dx, dz, BACK + 0.5) ?? BACK + 0.5) - 0.5));
      r.gx = p.x + dx * d; r.gz = p.z + dz * d;
      // mặt cổng quay về máy quay (nhìn từ +Z), chỉ nghiêng theo hướng đi vừa đủ thấy là ở sau lưng
      r.gyaw = Math.max(-0.5, Math.min(0.5, Math.atan(Math.tan(yaw))));
    }
  }

  /** vết cắt ở chỗ đụng tường (chỉ đoạn thẳng lúc mới gọi mới xuyên tường được), không quá `PTS` điểm; vào `seen` */
  private clip(t: V2[]): V2[] {
    const out = this.seen, m = Math.min(PTS, t.length);
    out.length = 0;
    for (let i = 0; i < m; i++) {
      // đường dài hơn số ô thì giữ đúng điểm cuối
      const p = t[i === m - 1 ? t.length - 1 : i], q = this.cutTrail[i], a = out[i - 1];
      q.x = p.x; q.z = p.z; out.push(q);
      if (!a) continue;
      const dx = p.x - a.x, dz = p.z - a.z, l = Math.hypot(dx, dz);
      if (l < 1e-3) continue;
      const free = this.ctx!.ray?.(a.x, a.z, dx / l, dz / l, l) ?? l;
      if (free < l - 1e-3) { q.x = a.x + (dx / l) * free; q.z = a.z + (dz / l) * free; break; }
    }
    return out;
  }

  /** chỗ và hướng đi (về phía Orpheus) ở cách đầu đoàn `s` mét */
  private along(t: V2[], s: number): void {
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1], b = t[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
      if (s > l && i < t.length - 1) { s -= l; continue; }
      const k = l ? Math.min(1, s / l) : 0;
      this.at.x = a.x + dx * k; this.at.z = a.z + dz * k; this.at.yaw = Math.atan2(-dx, -dz);
      return;
    }
  }

  update(dt: number): void {
    this.t += dt;
    this.souls.mat.uniforms.uT.value = this.gates.mat.uniforms.uT.value = this.t;
    const T = ORPHEUS.train, [sa, sb] = this.souls.attr, [ga, gb] = this.gates.attr;
    let n = 0, g = 0;
    for (let i = 0; i < MAX; i++) {
      const r = this.trains[i], band = this.bands[i];
      if (r.on && this.t >= r.until + OUT) r.on = false;
      if (!r.on) { commit(band, 0); continue; }
      const p = this.ctx!.actors.head(r.id, false, this.v);
      if (!p) r.until = Math.min(r.until, this.t);
      else if (this.t < r.until) pushTrail(r.trail, p.x, p.z, T.len);
      const out = Math.min(1, Math.max(0, (this.t - r.until) / OUT)), live = this.t - r.t0, u = band.mat.uniforms;

      const way = this.clip(r.trail);
      let reach = 0;
      for (let k = 1; k < way.length; k++) reach += Math.hypot(way[k].x - way[k - 1].x, way[k].z - way[k - 1].z);

      // cổng: mở ngay lúc bấm, bừng lên lúc hồn tuôn ra, khép khi hết giờ
      const open = Math.min(1, (this.t - r.born) / 0.35) * (1 - out), flare = live < 0 ? 0 : Math.exp(-live * 4);
      ga.setXYZW(g, r.gx, r.gz, r.gyaw, open * (2 - open));
      // cổng đứng phía máy quay so với Orpheus thì trong hơn, khỏi che người và quái sau nó
      // bị tường ép sát ngay phía máy quay thì thu nhỏ và trong hẳn, không trùm lên Orpheus
      const front = p ? r.gz - p.z : 0, tight = front > 0.3 && Math.hypot(r.gx - p!.x, front) < 2.2;
      gb.setXYZW(g++, (live < 0 ? 0.55 : 0.95) + flare * 1.1, flare * 1.3, tight ? 0.4 : front > 0.3 ? 0.62 : 0.95, tight ? 0.6 : 1);
      if (live >= 0 && !r.burst) {
        r.burst = true;
        // đỉnh của chiêu: cổng bừng, sóng lan dưới chân cổng, hồn ùa ra
        this.fx.mark(DE.SHOCK, r.gx, r.gz, 1.8, 2.2, 0.4, 0x8affdc, 0.7);
        this.fx.puff(SH.GLOW, r.gx, 2, r.gz, 1, 0, 0xd8fff0, 0x30c8a0, 8, 0.3);
        this.fx.puff(SH.SMOKE, r.gx, 0.4, r.gz, 10, 0.8, 0xa8ffe0, 0x0c3438, 1.2, 0.9, { out: 3, up: 0.8, add: false, a: 0.5 });
        this.fx.puff(SH.STAR, r.gx, 1.4, r.gz, 16, 0.8, 0xe8fff4, 0x40d8b0, 0.34, 0.6, { out: 4 });
      }
      if ((r.dust -= dt) <= 0 && this.t < r.until) {
        r.dust = 0.2;
        this.fx.puff(SH.SMOKE, r.gx, 0.15, r.gz, 2, 0.9, 0x8affdc, 0x0c3438, 0.9, 1.1, { up: 0.5, out: 0.8, add: false, a: 0.3 });
      }
      // dòng đốm sáng trôi trên đoàn hồn
      if (live >= 0 && this.t < r.until && (r.mote -= dt) <= 0) {
        r.mote = 0.07;
        this.along(way, Math.random() * reach);
        this.fx.puff(SH.GLOW, this.at.x, 1.5 + Math.random() * 0.8, this.at.z, 1, 0.7, 0xe8fff4, 0x40d8b0, 0.2, 0.8, { up: 0.5 });
      }

      // dải chỉ hiện từ lúc đoàn bắt đầu đánh
      const fade = Math.min(1, Math.max(0, (live + 0.25) / 0.25)) * (1 - out);
      commit(band, fade > 0 ? 1 : 0);
      if (fade > 0) {
        const pts = u.uP.value as THREE.Vector2[], box = u.uBox.value as THREE.Vector4, m = way.length, h = T.w / 2;
        box.set(1e9, 1e9, -1e9, -1e9);
        for (let k = 0; k < m; k++) {
          const q = way[k];
          pts[k].set(q.x, q.z);
          box.x = Math.min(box.x, q.x - h); box.y = Math.min(box.y, q.z - h); box.z = Math.max(box.z, q.x + h); box.w = Math.max(box.w, q.z + h);
        }
        u.uN.value = m; u.uFade.value = fade; u.uTick.value = this.t < r.until && live >= 0 ? live : -1; u.uT.value = this.t;
      }

      if (live < 0) continue;
      for (let k = 0; k < SOULS; k++) {
        // lượt đầu ùa ra khỏi cổng về chỗ của mình, sau đó đi từ cuối đường lên đầu rồi quay lại cuối
        const age = live - k * 0.06;
        if (age < 0) continue;
        const span = Math.max(0.5, reach - 1.3), s = 1.3 + ((((k * span) / SOULS - live * SPEED) % span) + span) % span;
        const lane = (k % 2 ? 1 : -1) * T.w * (0.26 + 0.07 * Math.sin(k * 2.7));
        this.along(way, s);
        const a = this.at, go = Math.min(1, age / POUR), e = go * (2 - go);
        const ends = Math.min(1, (reach - s) / 0.5) * Math.min(1, Math.max(0, (s - 1.3) / 0.9));
        const show = (go < 1 ? 1 : ends) * (1 - out);
        if (show <= 0.02) continue;
        const x = a.x + Math.cos(a.yaw) * lane, z = a.z - Math.sin(a.yaw) * lane;
        sa.setXYZW(n, r.gx + (x - r.gx) * e, r.gz + (z - r.gz) * e, go < 1 ? Math.atan2(x - r.gx, z - r.gz) : a.yaw, show);
        sb.setXYZW(n, k * 2.4, 1.15 + 0.3 * Math.sin(k * 5.1), out * 0.7, k % 4);
        n++;
      }
    }
    commit(this.souls, n); commit(this.gates, g);
  }

  clear(): void {
    for (const r of this.trains) r.on = false;
    for (const b of this.bands) commit(b, 0);
    commit(this.souls, 0); commit(this.gates, 0); this.faced.clear();
  }
}
