// Nước lên (đoạn cuối của Mộc Tinh): cả cánh rừng chìm xuống, sân đánh còn lại thành một bãi đất giữa dòng. Sân đứng yên; gốc cây, bờ và cây trên bờ trượt ngang quanh nó.
// Chỗ trượt đọc từ vị trí trùm trong snapshot nên máy nào cũng vẽ ra cùng một quãng. Hệ toạ độ trong: gốc ở tâm sân, thân cây nằm phía -Z.
import * as THREE from 'three';
import { clamp, damp, rng } from '@hub/core/math.ts';
import { box, merge, place } from '@hub/core/render/geometry.ts';
import { TREANT } from '../../../shared/config.ts';
import { aimTol, BRINK, frontYaw } from '../../../shared/treant.ts';
import { frame, watch } from '../boss-cam.ts';
import type { Lens } from '../boss-cam.ts';
import type { Yard } from '../../../shared/treant.ts';
import type { FloorData, V2 } from '../../../shared/types.ts';
import { U } from './cutaway.ts';
import { LANTERN, LANTERN_NODE, OVER, TREES, wood } from './forest-shapes.ts';
import { LOOKS } from './looks.ts';
import { MAT, surface } from './materials.ts';
import { WATER_GLSL, waterUniforms } from './water.ts';
import type { Scout } from './raft-cam.ts';
import type { Forest } from './stage-forest.ts';

/** mặt nước; bờ cách mép bãi chừng này m; nước lên hết trong chừng này giây */
const WATER = -0.4, MOAT = 4.2, RISE = 1.9, PIECE = 8;
/** lúc không có con nước, gốc cây đứng xa mũi cọc thêm chừng này m */
const GAP = 1.2;
/** nước lên tới phần này thì cỏ, rồi đất và bụi, rồi ngọn cây của rừng cũ đã ngập */
const SUNK = { grass: 0.45, low: 0.5, tree: 0.7 };
const RIM = surface({ vertexColors: true, roughness: 0.9 }, 'rim');
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
const smooth = (v: number) => { const k = clamp(v, 0, 1); return k * k * (3 - 2 * k); };

const WATER_VERT = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const WATER_FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform float uTime, uSlide, uDir, uCrest, uSwell; uniform vec4 uIsle; uniform vec2 uTree;
varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float rect(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
${WATER_GLSL}
void main(){
  // nước đi cùng bờ nên nhìn vệt nước là biết bãi đang trôi về đâu
  vec2 p = vec2(vW.x - uSlide, vW.z), r = vW.xz - uIsle.xy;
  float a = n(vec2(p.x * .2, p.y * .5 - uDir * uTime * .35)), b = n(vec2(p.x * .5, p.y * 1.25 - uDir * uTime * .8) + a * 1.8);
  // cách mép bãi và cách hai bờ bên (chúng trượt theo \`uSlide\`)
  float shoreD = max(rect(r, uIsle.zw), 0.), side = abs(abs(r.x - uSlide) - (uIsle.z + ${MOAT.toFixed(1)}));
  vec3 c = nuoc(vW, uTime, vec2(uSlide, uDir * uTime * .45), .19, min(shoreD, side), vec3(.04, .15, .12), vec3(.006, .034, .038));
  c += vec3(.06, .11, .1) * smoothstep(.6, .85, b) * .3;
  float lines = max(bo(rect(r, uIsle.zw) - .12, p, uTime), bo(side - .1, p, uTime) * .75);
  float wob = n(p * 1.8 + uTime * .8) * .6, foam = lines;
  // quanh gốc cây nước xoáy trắng
  float k = length((vW.xz - uTree) * vec2(.8, 1.1)); foam = max(foam, smoothstep(.9, .1, abs(k - 3.1 + wob)) * .8);
  // con nước: một gờ trắng chạy từ sau lưng bãi tới gốc cây
  float s = r.y * uDir - uCrest, crest = smoothstep(1.3, .0, abs(s + wob * .9)) + smoothstep(9., .0, s) * step(0., s) * smoothstep(.45, .8, b) * .7;
  foam = max(foam, crest * uSwell);
  c += vec3(.1, .2, .19) * smoothstep(5., 0., abs(s)) * uSwell;
  gl_FragColor = vec4(mix(c, vec3(.66, .78, .77), clamp(foam, 0., 1.) * .85), 1.);
  #include <fog_fragment>
}`;
// hai dải đứng lái: mũi tên chạy ra mép sân, chỉ sáng ở bên cần đứng
const LANE_FRAG = /* glsl */ `
uniform float uTime, uK; varying vec2 vUv;
void main(){
  // hai hàng mũi tên rời nhau, mỗi mũi rộng 2,6 m
  vec2 q = vec2(vUv.x * 10., vUv.y * 17.); float row = abs(mod(q.y, 8.5) - 4.25), v = fract((q.x + row * .9) / 2.6 - uTime * .7);
  float edge = smoothstep(.14, .05, abs(q.x - .1)), a = (smoothstep(.42, .46, v) * smoothstep(.72, .68, v) * step(row, 1.3) * .5 * smoothstep(0., .2, vUv.x) * smoothstep(1., .8, vUv.x) + edge * .3) * uK * smoothstep(0., .08, vUv.y) * smoothstep(1., .92, vUv.y);
  if (a < .01) discard;
  gl_FragColor = vec4(.5, .88, 1., a);
  #include <colorspace_fragment>
}`;

// luồng nước trước mũi cọc, rộng đúng khoảng lệch còn trúng: tim nằm trong luồng là trúng, lúc đó cả luồng đổi sang vàng
const AIM_LEN = 6;
const AIM_FRAG = /* glsl */ `
uniform float uTime, uK, uGold; varying vec2 vUv;
void main(){
  float side = abs(vUv.x - .5) * 2., d = (1. - vUv.y) * ${AIM_LEN.toFixed(1)}, v = fract((d + side * .8) / 1.5 - uTime * 1.5);
  float a = (smoothstep(.3, .4, v) * smoothstep(.85, .7, v) * .8 + smoothstep(.8, .96, side) * .7 + .12) * uK * smoothstep(0., .5, d) * smoothstep(${AIM_LEN.toFixed(1)}, ${(AIM_LEN - 1.5).toFixed(1)}, d);
  if (a < .01) discard;
  gl_FragColor = vec4(mix(vec3(.3, .78, 1.), vec3(1.5, 1.1, .4), uGold), a);
  #include <colorspace_fragment>
}`;

interface Item { g: THREE.BufferGeometry; x: number; y: number; z: number; r: number; s: number; c: THREE.Color }

export class FloodView {
  readonly root = new THREE.Group();
  /** nước đã lên bao nhiêu phần */ level = 0; /** mấy con nước trượt liền nhau: luồng trước mũi cọc rộng theo đúng khoảng đang tính trúng */ miss = 0;
  /** gốc cây đang lùi khỏi chỗ của luật bao nhiêu m (chỉ là hình) */ back = 0;
  /** mọi thứ dính với cánh rừng cũ đang chìm sâu bao nhiêu m */ get drop(): number { return -11 * smooth(this.level) ** 1.5; }
  private isle = new THREE.Group(); private land = new THREE.Group(); private plate: THREE.Mesh; private rim: THREE.Mesh;
  private trees: THREE.BatchedMesh; private water: THREE.Mesh; private lanes: THREE.Mesh[] = []; private tip: THREE.Mesh; private aim: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private on = false;
  private owned: { dispose(): void }[] = [];
  private uni: Record<string, THREE.IUniform>; private heat = [0, 0]; private gold = 0; private fresh = true; private wave: { t: number; dur: number } | null = null;
  private shady: THREE.Object3D[]; private low: THREE.Object3D[];
  private y: Yard; private forest: Forest; /** lượng mưa lúc chưa có nước lên */ private rain: number;

  constructor(f: FloorData, y: Yard, forest: Forest, river: Map<string, THREE.BufferGeometry>) {
    this.y = y; this.forest = forest; this.shady = forest.land.children.filter((o) => o.name === 'cây rìa' && o.castShadow); this.low = forest.land.children.filter((o) => ['đất', 'cỏ', 'bụi thấp'].includes(o.name)); this.rain = LOOKS[f.look].rain ?? 0;
    const rand = rng(f.seed * 53 + 7), look = LOOKS[f.look].wild!, r = y.room, hx = (r.x1 - r.x0) / 2 + 0.4, back = (r.z1 - r.z0) / 2 + 0.4, depth = back + BRINK, mid = (back - BRINK) / 2;
    const geo = (n: string) => { const g = river.get(n)!.toNonIndexed(); g.deleteAttribute('uv'); return g; }, bank = [geo('bank_a'), geo('bank_b')];
    const keep = <T extends { dispose(): void }>(o: T): T => { this.owned.push(o); return o; };
    for (const g of [this.isle, this.land]) { g.position.set(y.cx, 0, y.cz); g.rotation.y = frontYaw(y); this.root.add(g); }

    // mặt bãi cắt từ chính lưới đất đang đứng: lúc rừng chìm xuống, chỗ chân người đứng không đổi một chút nào
    const z0 = y.cz + y.f * (mid - depth / 2), z1 = y.cz + y.f * (mid + depth / 2);
    this.plate = forest.cut(y.cx - hx, Math.min(z0, z1), y.cx + hx, Math.max(z0, z1)); keep(this.plate.geometry); this.root.add(this.plate);

    // mép bãi, cọc lim ở mũi, đèn đứng trong sân
    const edge = (len: number, x: number, z: number, ry: number) => { const n = Math.round(len / 7), k = len / n; return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) * k - len / 2; return bank[i % 2].clone().scale((k / PIECE) * 1.03, 0.34, 0.5).rotateY(ry).translate(x + Math.cos(ry) * t, WATER + 0.05, z - Math.sin(ry) * t); }); };
    const spear = geo('stake'), parts = [...edge(hx * 2, 0, back + 0.2, 0), ...edge(hx * 2, 0, -BRINK - 0.1, Math.PI), ...edge(depth, hx + 0.1, mid, Math.PI / 2), ...edge(depth, -hx - 0.1, mid, -Math.PI / 2)];
    for (const [x, tilt, s] of [[0, -1.12, 0.92], [-0.75, -1, 0.72], [0.75, -1, 0.72]] as const) parts.push(spear.clone().scale(s * 1.5, s, s * 1.5).rotateX(tilt).translate(x, 0.12, -BRINK + 0.5));
    this.rim = new THREE.Mesh(keep(merge(parts)), MAT.solid); this.rim.castShadow = this.rim.receiveShadow = true; this.rim.name = 'mép bãi'; this.isle.add(this.rim);
    this.tip = new THREE.Mesh(keep(new THREE.ConeGeometry(0.24, 0.85, 6).rotateX(-1.12).translate(0, 0.12 + 2.05 * Math.cos(1.12), -BRINK + 0.5 - 2.05 * Math.sin(1.12))), keep(new THREE.MeshBasicMaterial({ color: 0x8a9aa0 })));
    this.isle.add(this.tip);
    for (const p of f.props) if (p.m === LANTERN && p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1) {
      const m = new THREE.Mesh(wood(LANTERN_NODE), MAT.solid); m.position.set((p.x - y.cx) * y.f, p.y ?? 0, (p.z - y.cz) * y.f); m.rotation.y = (p.r * Math.PI) / 180; m.scale.setScalar(p.s ?? 1); m.castShadow = true; this.isle.add(m);
    }

    // bờ bốn phía, cây trên bờ, gò bùn dưới gốc cây
    const shore: THREE.BufferGeometry[] = [], items: Item[] = [], tint = (hex: number) => new THREE.Color(hex).multiplyScalar(0.86 + rand() * 0.28), slab = box(PIECE, 0.5, 24, look.far, 0.05); slab.deleteAttribute('uv');
    const ground = slab.index ? slab.toNonIndexed() : slab;
    const side = (n: number, dist: number, ry: number, off: number, tall: boolean) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5 - n / 2) * PIECE + off, c = Math.cos(ry), s = Math.sin(ry), at = (along: number, deep: number) => [along * c - (dist + deep) * s, -along * s - (dist + deep) * c] as const, [x, z] = at(t, 0), [gx, gz] = at(t, 15.5);
        shore.push(bank[i % 2].clone().rotateY(ry).translate(x, WATER, z), ground.clone().rotateY(ry).translate(gx, WATER + 0.42, gz));
        for (let k = 0; k < 4; k++) {
          const big = tall && k < 3, [tx, tz] = at(t - 3 + k * 2.2 + rand(), big ? 4.2 + k * 2.3 + rand() : 2 + rand() * 1.6), yaw = ry + Math.PI + rand() - 0.5, sz = 0.8 + rand() * 0.35;
          if (!big) { items.push({ g: wood(k % 2 ? 'fern' : 'shrub'), x: tx, y: 0.1, z: tz, r: rand() * 6.283, s: sz * 1.2, c: tint(look.leaf[k % 3]) }); continue; }
          const T = TREES[Math.floor(rand() * 3)], bark = tint(look.bark), cs = Math.cos(yaw), sn = Math.sin(yaw);
          items.push({ g: wood(T.trunk), x: tx, y: 0.2, z: tz, r: yaw, s: sz, c: bark }, { g: wood(`${T.trunk}_over`), x: tx, y: 0.2 + OVER * sz, z: tz, r: yaw, s: sz, c: bark }, { g: wood(T.crown), x: tx + (T.x * cs + T.z * sn) * sz, y: 0.2 + T.y * sz, z: tz + (T.z * cs - T.x * sn) * sz, r: yaw, s: sz, c: tint(look.leaf[Math.floor(rand() * 3)]) });
        }
      }
    };
    // cạnh gần camera chỉ có bụi thấp: cây ở đó che mất sân
    side(7, BRINK + 5.4, 0, 0, true); side(7, back + MOAT, Math.PI, 0, false); side(5, hx + MOAT, Math.PI / 2, 0, true); side(5, hx + MOAT, -Math.PI / 2, 0, true);
    const mound = geo('sandbar'); shore.push(place(mound, 0, WATER - 0.35, -TREANT.back + 0.1, 0.2, 0.8));
    const sm = new THREE.Mesh(keep(merge(shore)), MAT.solid); sm.receiveShadow = true; sm.name = 'bờ nước'; this.land.add(sm);
    const geos = new Map<THREE.BufferGeometry, number>(); let v = 0;
    for (const o of items) if (!geos.has(o.g)) { geos.set(o.g, -1); v += o.g.attributes.position.count; }
    this.trees = keep(new THREE.BatchedMesh(items.length, v, 1, RIM)); this.trees.castShadow = false; this.trees.receiveShadow = true; this.trees.sortObjects = false; this.trees.name = 'cây bờ';
    for (const g of geos.keys()) geos.set(g, this.trees.addGeometry(g));
    for (const o of items) { const id = this.trees.addInstance(geos.get(o.g)!); this.trees.setMatrixAt(id, M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, o.r, 0)), S.setScalar(o.s))); this.trees.setColorAt(id, o.c); }
    this.land.add(this.trees);

    this.uni = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...waterUniforms(LOOKS[f.look]), uTime: U.time, uSlide: { value: 0 }, uDir: { value: y.f }, uCrest: { value: 99 }, uSwell: { value: 0 }, uIsle: { value: new THREE.Vector4(y.cx, y.cz + y.f * mid, hx, depth / 2) }, uTree: { value: new THREE.Vector2(y.x, y.z) } };
    this.water = new THREE.Mesh(keep(new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2)), keep(new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms: this.uni, fog: true })));
    this.water.position.set(y.cx, 0, y.cz); this.water.frustumCulled = false; this.water.name = 'nước lên'; this.root.add(this.water);
    for (const s of [1, -1]) {
      const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(10, 17).rotateX(-Math.PI / 2)), keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uK: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: LANE_FRAG })));
      m.position.set(s * 8.5, 0.05, 4); m.rotation.y = s > 0 ? 0 : Math.PI; m.renderOrder = -1; m.name = 'dải lái'; this.lanes.push(m); this.isle.add(m);
    }
    this.aim = new THREE.Mesh(keep(new THREE.PlaneGeometry(TREANT.flood.tol * 2, AIM_LEN).rotateX(-Math.PI / 2)), keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uK: { value: 0 }, uGold: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = vec2(uv.x, 1. - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: AIM_FRAG })));
    this.aim.position.set(0, WATER + 0.1, -BRINK - 0.3 - AIM_LEN / 2); this.aim.renderOrder = 3; this.aim.name = 'luồng mũi cọc'; this.isle.add(this.aim);
    this.pose(0, 0);
  }

  /** Chỗ nên đặt camera để mũi cọc hướng thẳng lên màn hình, như ở Ngã Ba Hạc: bề ngang sân nằm gọn nên chỉ dời dọc, theo người đứng xa nhất phía sau, sao cho vẫn thấy mặt và tim trùm. null = không phải lúc lái. */
  scout(people: readonly V2[], l: Lens): Scout | null {
    if (!this.on || !people.length) return null;
    const y = this.y, yaw = frontYaw(y), back = Math.max(...people.map((p) => (p.z - y.cz) * y.f));
    const v = frame({ x: y.cx, z: y.cz + y.f * (Math.max(0, back - 4) * 0.6 - 2.5) }, 38, yaw, l.aspect, watch({ x: this.land.position.x, z: y.z - y.f * this.back }, people, l));
    return { x: v.x, z: v.z, yaw, far: v.dist };
  }

  /** con nước đang dồn tới */
  surge(t: number, dur: number): void { this.wave = { t, dur }; }
  clear(): void { this.on = false; if (this.level) U.rain.value = this.rain; this.fresh = true; this.wave = null; }

  /** on: đang ở đoạn cuối; slide: gốc cây lệch bao nhiêu m theo trục x của thế giới; seen: đã thấy trùm trong snapshot */
  update(dt: number, now: number, on: boolean, slide: number, seen: boolean): void {
    // vào lại giữa trận thì nước đã lên sẵn: lần đầu thấy trùm mới biết đang ở đoạn nào
    this.level = this.fresh ? (on ? 1 : 0) : clamp(this.level + (on ? dt : -dt) / RISE, 0, 1);
    if (seen) this.fresh = false;
    this.on = on;
    this.pose(now, slide);
    if (!this.root.visible) return;
    const need = on && Math.abs(slide) > aimTol(this.miss) * 0.8 ? Math.sign(slide) * this.y.f : 0;
    this.lanes.forEach((m, i) => { const k = (this.heat[i] += ((need === (i ? -1 : 1) ? 1 : 0) - this.heat[i]) * damp(7, dt)); ((m.material as THREE.ShaderMaterial).uniforms.uK as THREE.IUniform<number>).value = k * this.level; m.visible = k > 0.02; });
    this.gold += ((on && !need ? 1 : 0) - this.gold) * damp(10, dt);
    const a = this.aim.material.uniforms; a.uK.value += ((on ? this.level : 0) - a.uK.value) * damp(7, dt); a.uGold.value = this.gold; this.aim.visible = a.uK.value > 0.02; this.aim.scale.x += (aimTol(this.miss) / TREANT.flood.tol - this.aim.scale.x) * damp(5, dt);
    (this.tip.material as THREE.MeshBasicMaterial).color.setRGB(0.3 + 1.9 * this.gold, 0.36 + 1.3 * this.gold, 0.4 + 0.2 * this.gold);
    // gục rồi thì trời tự tạnh (`gfx.clearUp`), đừng giành
    if (on) U.rain.value = this.rain + (1 - this.rain) * smooth(this.level);
  }
  private pose(now: number, slide: number): void {
    const k = smooth(this.level), w = this.wave, u = w ? (now - w.t) / w.dur : 9, after = w ? now - w.t - w.dur : 9;
    this.root.visible = this.level > 0; this.forest.land.visible = this.level < SUNK.tree; this.forest.land.position.y = this.drop;
    // hai cánh rừng cùng lên hình thì quá nặng: cây đang chìm thôi đổ bóng, thứ đã nằm dưới mặt nước đục thì thôi vẽ
    for (const o of this.shady) o.castShadow = this.level === 0;
    for (const o of this.low) o.visible = this.level < (o.name === 'cỏ' ? SUNK.grass : SUNK.low);
    // con nước xô tới: gốc cây sát lại đúng lúc va, rồi lùi ra từ từ
    const near = u < 1 ? smooth((u - 0.7) / 0.3) ** 2 : 1 - smooth((after - 0.5) / 2.2);
    this.back = GAP * k * (1 - clamp(near, 0, 1));
    this.land.position.set(this.y.cx + slide, -8 * (1 - k), this.y.cz - this.y.f * this.back);
    this.land.visible = k > 0.1; // bờ mới còn nằm sâu dưới đất
    this.rim.position.y = -1.6 * (1 - k);
    // lúc đang dâng mặt nước nghiêng từ sau lưng trùm đổ tới: nước tràn dần qua đất, không hiện khắp nơi trong một khung
    const low = 1 - smooth(this.level * 1.25); this.water.position.y = WATER - 4 * low; this.water.rotation.x = 0.13 * low * this.y.f;
    this.uni.uSlide.value = slide; (this.uni.uTree.value as THREE.Vector2).set(this.y.x + slide, this.y.z - this.y.f * this.back);
    this.uni.uCrest.value = 24 - 32 * clamp(u, 0, 1.15); this.uni.uSwell.value = smooth(u * 4) * (1 - smooth((after - 0.1) / 0.5));
  }
  dispose(): void { for (const o of this.owned) o.dispose(); this.root.removeFromParent(); }
}
