// Đường Rước Đèn: cây đèn, cột treo, bàn thờ, tượng, ổ khoá (dựng bằng code); vạch sáng ở mép đèn, vệt bóng của câu đố và cờ phướn, đèn giấy.
import * as THREE from 'three';
import { damp, rng } from '@hub/core/math.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { LANTERN } from '../../../shared/config.ts';
import { shadowOf, shadowSolution } from '../../../shared/lantern.ts';
import type { FloorData, V2 } from '../../../shared/types.ts';
import { glow, MAT } from './materials.ts';
import type { ObjView } from './stage-objs.ts';
import { LOOKS } from './looks.ts';
import { WATER_GLSL, waterUniforms } from './water.ts';

/** Đèn rước lúc đang vẽ: main.ts ghi mỗi khung, cảnh, nhân vật và lớp chỉnh màu cùng đọc. r = 0 là đang tắt. */
export const LAMP = { on: false, x: 0, z: 0, r: 0, /** độ cao ruột đèn */ y: 1, /** ai đứng đâu, để vẽ bóng người ở câu đố */ bodies: [] as V2[], /** Kẻ Dắt Hồn thật đang in bóng ở đây (actors.ts ghi mỗi khung) */ cast: null as V2 | null };

const rand = rng(83);
const WOOD = 0x6b4128, DARKWOOD = 0x3f271e, GOLD = 0xc99544, STONE = 0x8d86a8, STONE2 = 0x625c7e, RED = 0x9c2f35;
type P = [number, number];
const lathe = (profile: P[], seg: number, hex: number) => paint(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), hex, 0.08, rand);
const bar = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => place(paint(new THREE.BoxGeometry(w, h, d), hex, 0.07, rand), x, y, z, ry, 1, rx, rz);
const cyl = (r0: number, r1: number, h: number, seg: number, hex: number, x: number, y: number, z: number) => place(paint(new THREE.CylinderGeometry(r1, r0, h, seg), hex, 0.08, rand), x, y + h / 2, z);
const cache = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, make: () => THREE.BufferGeometry[]): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = smoothByAngle(merge(make()), 38)));
  return g;
};
function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = !(m instanceof THREE.MeshBasicMaterial);
  parent.add(o);
  return o;
}

// ── Món ──
/** đèn lục giác: đế gỗ, sáu nan, giấy sáng, mái hai tầng có chóp vàng và sáu tua đỏ */
const frameGeo = () => geo('lamp.frame', () => {
  const out = [lathe([[0, 0], [0.24, 0], [0.28, 0.07], [0.2, 0.13], [0.3, 0.2], [0, 0.21]], 6, DARKWOOD),
    lathe([[0.31, 0.86], [0.52, 0.9], [0.42, 0.97], [0.2, 1.06], [0.24, 1.09], [0.08, 1.18], [0, 1.18]], 6, RED),
    lathe([[0.53, 0.885], [0.53, 0.915], [0.5, 0.91]], 6, GOLD), lathe([[0.07, 1.17], [0.1, 1.23], [0.05, 1.28], [0, 1.34]], 8, GOLD)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    out.push(bar(0.045, 0.68, 0.045, GOLD, x * 0.32, 0.53, z * 0.32, a), bar(0.07, 0.2, 0.02, RED, x * 0.49, 0.77, z * 0.49, a));
  }
  return out;
});
const paperGeo = () => geo('lamp.paper', () => [lathe([[0.2, 0.2], [0.31, 0.34], [0.34, 0.53], [0.31, 0.72], [0.22, 0.87]], 6, 0xffffff)]);
function lantern(v: ObjView): void {
  const g = new THREE.Group(); v.root.add(g);
  mesh(frameGeo(), MAT.solid, g);
  const lit = mesh(paperGeo(), glow(0xffa53c, 1.7), g), dark = mesh(paperGeo(), glow(0x4a3550, 1), g);
  let y = -1;
  v.mark = 0.8;
  v.update = (dt, t) => {
    // treo cao, nằm trên bàn thờ, hay nằm đất; đang khiêng và đang bay thì lớp mang đồ giữ chỗ
    const to = v.held ? 0 : v.st === 3 ? 1.65 : v.st === 0 && v.v === 1 ? 0.92 : 0;
    y = y < 0 ? to : y + (to - y) * damp(10, dt);
    g.position.y = y + (v.st === 3 ? Math.sin(t * 1.7) * 0.04 : 0);
    g.rotation.z = v.st === 3 ? Math.sin(t * 1.3) * 0.05 : 0;
    lit.visible = LAMP.r > 0; dark.visible = !lit.visible;
    lit.scale.setScalar(1 + 0.025 * Math.sin(t * 11) * Math.sin(t * 7));
    LAMP.y = v.root.position.y + g.position.y + 0.55;
  };
}
function hook(v: ObjView): void {
  // bàn thờ (v = 1) và cột dựng chung rồi ẩn một bên: lô gom hình chỉ biết hình của món mẫu
  const altar = new THREE.Group(), post = new THREE.Group();
  altar.visible = v.def.v === 1; post.visible = !altar.visible; v.root.add(altar, post);
  if (altar.visible) v.mark = 0.8; else v.mark = 1.1;
  mesh(geo('altar.lamp', () => [lathe([[0, 0], [0.82, 0], [0.82, 0.16], [0.62, 0.22], [0.42, 0.34], [0.38, 0.66], [0.6, 0.78], [0.62, 0.9], [0, 0.92]], 8, STONE),
      lathe([[0.85, 0.02], [0.85, 0.13], [0.8, 0.14]], 8, STONE2), lathe([[0.63, 0.8], [0.66, 0.85], [0.62, 0.9]], 8, GOLD)]), MAT.solid, altar);
    mesh(geo('altar.rune', () => [0, 1, 2, 3].map((i) => bar(0.1, 0.2, 0.04, 0xffffff, Math.sin((i * Math.PI) / 2) * 0.4, 0.5, Math.cos((i * Math.PI) / 2) * 0.4, (i * Math.PI) / 2))), glow(0x9a80ff, 1.8), altar);
  mesh(geo('post', () => [
    lathe([[0, 0], [0.36, 0], [0.34, 0.14], [0.2, 0.24], [0, 0.24]], 8, STONE),
    cyl(0.12, 0.09, 3.05, 8, WOOD, 0, 0.2, 0), lathe([[0.15, 1.1], [0.16, 1.24], [0.14, 1.26]], 8, GOLD),
    // tay đòn vươn ra trên đầu đèn, có thanh chống
    bar(1.1, 0.13, 0.13, DARKWOOD, 0.45, 3.18, 0), bar(0.62, 0.08, 0.08, WOOD, 0.3, 2.9, 0, 0, 0, 0.75),
    bar(0.04, 0.22, 0.04, GOLD, 0.9, 3.04, 0), lathe([[0, 3.26], [0.13, 3.26], [0.1, 3.36], [0, 3.46]], 6, GOLD),
  ].map((g) => g.translate(-0.9, 0, 0))), MAT.solid, post);
  const ring = mesh(geo('post.ring', () => [place(paint(new THREE.TorusGeometry(0.62, 0.028, 5, 28), 0xffffff), 0, 0.035, 0, 0, 1, Math.PI / 2)]), glow(0xd8923c, 0.9), post);
  ring.castShadow = false;
}
/** tượng người canh đội mũ trùm ôm bài vị, mắt tím */
function statue(v: ObjView): void {
  mesh(geo('statue', () => [
    bar(1.2, 0.34, 1.2, STONE2, 0, 0.17, 0), bar(0.96, 0.2, 0.96, STONE, 0, 0.44, 0),
    lathe([[0.5, 0.52], [0.42, 0.9], [0.28, 1.35], [0.3, 1.7], [0.46, 1.98], [0.22, 2.14], [0, 2.16]], 10, STONE),
    lathe([[0.54, 1.82], [0.5, 1.98], [0.26, 2.16]], 10, STONE2),
    place(paint(new THREE.SphereGeometry(0.3, 10, 8), STONE, 0.07, rand), 0, 2.36, 0),
    lathe([[0.34, 2.22], [0.37, 2.44], [0.26, 2.66], [0.08, 2.82], [0, 2.86]], 10, STONE2).translate(0, 0, -0.07),
    bar(0.16, 0.5, 0.18, STONE2, -0.36, 1.66, 0.2, 0, -0.7, 0.3), bar(0.16, 0.5, 0.18, STONE2, 0.36, 1.66, 0.2, 0, -0.7, -0.3),
    bar(0.34, 0.62, 0.09, GOLD, 0, 1.6, 0.47, 0, -0.08),
  ]), MAT.solid, v.root);
  mesh(geo('statue.eyes', () => [-0.1, 0.1].map((x) => bar(0.075, 0.045, 0.04, 0xffffff, x, 2.38, 0.29))), glow(0xb49cff, 2.4), v.root);
}
/** ổ khoá khảm trên sàn: vành đá, lỗ khoá; bị bóng che thì sáng vàng */
function lock(v: ObjView): void {
  mesh(geo('lock', () => [lathe([[1, 0], [0.96, 0.05], [0.78, 0.055], [0.74, 0.02], [0, 0.025]], 20, STONE2), lathe([[0.9, 0.05], [0.86, 0.062], [0.82, 0.056]], 20, GOLD)]), MAT.solid, v.root).castShadow = false;
  const key = geo('lock.key', () => [place(paint(new THREE.CircleGeometry(0.24, 16), 0xffffff), 0, 0.064, -0.14, 0, 1, -Math.PI / 2),
    place(paint(new THREE.CircleGeometry(0.34, 3, -Math.PI / 6, Math.PI * 2), 0xffffff), 0, 0.063, 0.18, 0, [0.7, 1, 1], -Math.PI / 2),
    place(paint(new THREE.RingGeometry(0.55, 0.62, 28), 0xffffff), 0, 0.06, 0, 0, 1, -Math.PI / 2)]);
  const off = mesh(key, glow(0x7a62d8, 0.9), v.root), on = mesh(key, glow(0xffd36a, 2.3), v.root);
  v.mark = 1.2;
  v.update = () => { on.visible = v.st === 1; off.visible = !on.visible; };
}
export const LAMP_BUILD = { lantern, hook, statue, lock };

// ── Vạch sáng, vệt bóng, đồ trang trí ──
/** tấm phẳng trên sàn vẽ bằng shader, toạ độ `p` tính bằng mét quanh tâm */
function flat(fragment: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: 'varying vec2 p; void main(){ p = (modelMatrix * vec4(position, 0.)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: fragment,
  }));
  m.frustumCulled = false; m.renderOrder = 2;
  return m;
}
/** vạch ấm đúng mép vùng sáng */
const EDGE = `uniform float r, t; uniform sampler2D mask; uniform vec4 area; uniform vec2 at; varying vec2 p;
void main(){ if (texture2D(mask, (p + at - area.xy) / area.zw).r < .5) discard;
  float d = length(p), aa = fwidth(d) + .01;
  float line = smoothstep(r - .14 - aa, r - .14, d) * smoothstep(r + aa, r, d);
  float inner = smoothstep(r - .9, r - .1, d) * step(d, r) * .12;
  float dash = .85 + .15 * sin(atan(p.y, p.x) * 40. + t * 2.);
  gl_FragColor = vec4(vec3(1.9, 1.05, .32) * (line * dash + inner), 1.); }`;
const SHADOW = `uniform float len; varying vec2 q;
void main(){ float x = q.x * len, d = max(abs(q.y) - .5, max(-x, x - len));
  float body = smoothstep(.04, -.04, d), edge = smoothstep(.07, .02, abs(d + .04));
  float a = body * .72 * (1. - .35 * q.x) + edge * .9;
  gl_FragColor = vec4(mix(vec3(.012, .004, .03), vec3(.55, .28, 1.25), edge), a); }`;
/** bóng Kẻ Dắt Hồn thật in xuống sàn: áo choàng, mũ nhọn, hai tay giơ; `p` tính bằng mét, chân ở gốc, đỉnh mũ xa đèn nhất. To hơn thân để cột nào, góc máy nào cũng thấy */
const FIGURE = `uniform float k; varying vec2 p;
float seg(vec2 q, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(q - a, d) / dot(d, d), 0., 1.); return length(q - a - d * h) - mix(ra, rb, h); }
void main(){ vec2 q = vec2(p.x / max(k, .05), abs(p.y));
  float d = min(seg(q, vec2(0., 0.), vec2(3.6, 0.), 2.1, 1.05), seg(q, vec2(4.3, 0.), vec2(6., 0.), 1.05, .12));
  d = min(d, min(seg(q, vec2(3.3, .9), vec2(3., 2.1), .38, .3), seg(q, vec2(3., 2.1), vec2(4.6, 2.5), .3, .42)));
  float body = 1. - smoothstep(-.06, .02, d), edge = 1. - smoothstep(.03, .12, abs(d));
  gl_FragColor = vec4(mix(vec3(.008, .003, .02), vec3(.75, .4, 1.7), edge), max(body * .86, edge * .95) * k); }`;
const HINT = `uniform float t; varying vec2 p;
void main(){ float d = length(p), a = smoothstep(.09, .02, abs(d - 1.15)) * step(.45, fract(atan(p.y, p.x) * 1.9 + t * .4));
  gl_FragColor = vec4(vec3(1.8, 1.2, .5) * a, 1.); }`;

/** cờ phướn và đèn giấy: không nhận đèn, lay nhẹ theo `aSway` */
function paint3(g: THREE.BufferGeometry, hex: number, sway: (x: number, y: number) => number = () => 0, k = 1): THREE.BufferGeometry {
  const out = paint(g, hex, 0.1, rand), p = out.attributes.position, c = out.attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  const s = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) s[i] = sway(p.getX(i), p.getY(i));
  out.setAttribute('aSway', new THREE.BufferAttribute(s, 1));
  return out;
}
/** một cột phướn: cán, lá phướn đuôi nheo, đèn giấy treo đầu đòn */
function banner(hex: number): THREE.BufferGeometry {
  const cloth = new THREE.PlaneGeometry(0.62, 1.7, 3, 8), p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.8) p.setY(i, -0.85 + Math.abs(p.getX(i)) * 0.9);
  const low = (_x: number, y: number) => Math.max(0, 3 - y) * 0.09;
  const hang = (y: number) => () => (3.05 - y) * 0.09;
  return merge([
    paint3(new THREE.CylinderGeometry(0.035, 0.05, 3.3, 6).translate(0, 1.65, 0), 0x2c1c28),
    paint3(new THREE.ConeGeometry(0.09, 0.24, 6).translate(0, 3.42, 0), 0xc99544),
    paint3(new THREE.BoxGeometry(1.25, 0.05, 0.05).translate(0.22, 3.08, 0), 0x2c1c28),
    paint3(cloth.translate(0.42, 2.16, 0.01), hex, low),
    paint3(new THREE.PlaneGeometry(0.34, 0.34).rotateZ(Math.PI / 4).translate(0.42, 2.45, 0.025), 0xc99544, low),
    paint3(new THREE.SphereGeometry(0.19, 8, 6).scale(1, 1.25, 1).translate(-0.34, 2.72, 0), 0xff8a3c, hang(2.72), 1.5),
    paint3(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).translate(-0.34, 2.97, 0), 0x7a1f28, hang(2.97)),
    paint3(new THREE.ConeGeometry(0.06, 0.2, 5).rotateX(Math.PI).translate(-0.34, 2.38, 0), 0xc03038, hang(2.38)),
  ]);
}
const DECOR = () => new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 } }, side: THREE.DoubleSide, vertexColors: true,
  vertexShader: `attribute float aSway; uniform float t; varying vec3 c;
void main(){ c = color; vec3 p = position; vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
  w.xz += vec2(sin(t * 1.6 + w.x + w.z), cos(t * 1.3 + w.x)) * aSway * .5; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }',
});

export class LampStage {
  readonly root = new THREE.Group();
  private edge: THREE.Mesh;
  private strips: THREE.Mesh[] = [];
  private hint: THREE.Mesh;
  private figure: THREE.Mesh; private fu = { k: { value: 0 } };
  private decor: THREE.ShaderMaterial = DECOR();
  private eu = { r: { value: 0 }, t: { value: 0 }, at: { value: new THREE.Vector2() }, mask: { value: null as THREE.DataTexture | null }, area: { value: new THREE.Vector4() } };
  private seg = [0, 0, 0, 0];

  constructor(private floor: FloorData) {
    this.ground();
    this.edge = flat(EDGE, this.eu, THREE.AdditiveBlending);
    this.hint = flat(HINT, { t: this.eu.t }, THREE.AdditiveBlending);
    this.hint.scale.setScalar(1.4); this.hint.visible = false;
    const strip = new THREE.PlaneGeometry(1, 1.1).translate(0.5, 0, 0).rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: { len: { value: LANTERN.shadow.len } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: 'varying vec2 q; void main(){ q = vec2(position.x, -position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: SHADOW,
    });
    for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(strip, mat); s.frustumCulled = false; s.renderOrder = 1; s.visible = false; this.strips.push(s); this.root.add(s); }
    this.figure = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.4).translate(2.1, 0, 0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: this.fu, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: 'varying vec2 p; void main(){ p = vec2(position.x, -position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: FIGURE,
    }));
    this.figure.frustumCulled = false; this.figure.renderOrder = 1;
    this.root.add(this.edge, this.hint, this.figure);
    this.banners();
    const shore = floor.rooms.find((q) => q.boss === 'keeper');
    if (shore) this.river(shore);
    // hiện sẵn lúc nạp tầng để mọi shader được mồi
    for (const s of this.strips) s.visible = true;
    this.hint.visible = true;
  }
  /** ô nào có sàn: vạch sáng không vẽ lơ lửng ngoài tường, trên khoảng không */
  private ground(): void {
    const b = this.floor.bounds, w = Math.ceil(b.x1 - b.x0), h = Math.ceil(b.z1 - b.z0), data = new Uint8Array(w * h);
    for (const q of this.floor.floor) {
      const half = q.m.includes('large') ? 2 : 1;
      for (let z = Math.max(0, Math.floor(q.z - half - b.z0)); z < Math.min(h, Math.ceil(q.z + half - b.z0)); z++)
        for (let x = Math.max(0, Math.floor(q.x - half - b.x0)); x < Math.min(w, Math.ceil(q.x + half - b.x0)); x++) data[z * w + x] = 255;
    }
    const map = new THREE.DataTexture(data, w, h, THREE.RedFormat);
    map.unpackAlignment = 1; map.needsUpdate = true;
    this.eu.mask.value = map; this.eu.area.value.set(b.x0, b.z0, w, h);
  }
  /** sông tối chảy ngoài bốn bức tường Bến Hồn: chỉ để nhìn, không đi được và không lấn chỗ của vòng báo đòn */
  private river(r: { x0: number; z0: number; x1: number; z1: number }): void {
    const w = 5, x0 = r.x0 - 0.8, z0 = r.z0 - 0.8, x1 = r.x1 + 0.8, z1 = r.z1 + 0.8, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const bank = (sx: number, sz: number, x: number, z: number) => new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(x, -0.45, z);
    // hai bờ bắc nam chừa lối hành lang ở giữa
    const half = (x1 - x0) / 2 + w - 2.4;
    const g = merge([...[-1, 1].flatMap((s) => [bank(half, w, cx + s * (2.4 + half / 2), z0 - w / 2), bank(half, w, cx + s * (2.4 + half / 2), z1 + w / 2)]),
      bank(w, z1 - z0, x0 - w / 2, cz), bank(w, z1 - z0, x1 + w / 2, cz)]);
    const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...waterUniforms(LOOKS.lantern), t: this.eu.t, uIn: { value: new THREE.Vector4(cx, cz, (x1 - x0) / 2, (z1 - z0) / 2) } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float t; uniform vec4 uIn; varying vec3 vW;
${WATER_GLSL}
void main(){
  vec2 p = vW.xz, q = abs(p - uIn.xy);
  // cách chân tường; dải bắc nam còn cách hai mép lối hành lang (2,4 m)
  float d = max(length(max(q - uIn.zw, 0.)), 0.);
  if (q.y > uIn.w) d = min(d, abs(q.x - 2.4));
  vec3 c = nuoc(vW, t, vec2(t * .18, t * .07), .18, d, vec3(.075, .045, .19), vec3(.007, .004, .028));
  float a = sin(p.x * .9 + t * .7 + sin(p.y * .6 + t * .4) * 2.), b = sin(p.y * 1.3 - t * .9 + sin(p.x * .5) * 2.);
  c += vec3(.14, .09, .36) * smoothstep(.72, 1., a * b) * .8;
  c = mix(c, vec3(.5, .42, .85), bo(d, p, t) * .75);
  gl_FragColor = vec4(c, .94); }`,
    }));
    water.name = 'sông Bến Hồn';
    this.root.add(water);
  }
  /** phướn đứng sát tường, chừa cửa; mỗi màu một lô */
  private banners(): void {
    const at: [number, number, number][][] = [[], []];
    for (const r of this.floor.rooms) {
      const doors = r.doors.map((id) => this.floor.objs[id]);
      const lines: [number, number, number, number, number][] = [[r.x0 + 1, r.z0 + 0.6, r.x1 - 1, r.z0 + 0.6, 0], [r.x0 + 1, r.z1 - 0.6, r.x1 - 1, r.z1 - 0.6, Math.PI], [r.x0 + 0.6, r.z0 + 1, r.x0 + 0.6, r.z1 - 1, Math.PI / 2], [r.x1 - 0.6, r.z0 + 1, r.x1 - 0.6, r.z1 - 1, -Math.PI / 2]];
      for (const [ax, az, bx, bz, yaw] of lines) {
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 7));
        for (let i = 0; i <= n; i++) {
          const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
          if (doors.some((d) => Math.hypot(d.x - x, d.z - z) < 4) || at.flat().some((q) => Math.hypot(q[0] - x, q[1] - z) < 3)) continue;
          at[(at[0].length + at[1].length) % 2].push([x, z, yaw]);
        }
      }
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    [0x5a2a78, 0x8a2838].forEach((hex, k) => {
      const mesh = new THREE.InstancedMesh(banner(hex), this.decor, Math.max(1, at[k].length));
      at[k].forEach(([x, z, yaw], i) => mesh.setMatrixAt(i, m.compose(p.set(x, 0, z), q.setFromAxisAngle(up, yaw), one)));
      mesh.count = at[k].length; mesh.frustumCulled = false;
      this.root.add(mesh);
    });
  }

  /** `obj` = trạng thái hiện tại của món theo id (chỗ đứng, st, v) */
  update(dt: number, t: number, obj: (id: number) => { x: number; z: number; st: number; v: number } | null): void {
    this.decor.uniforms.t.value = this.eu.t.value = t % 1000;
    this.edge.visible = LAMP.r > 0.1;
    this.edge.position.set(LAMP.x, 0.045, LAMP.z); this.edge.scale.set(LAMP.r + 0.1, 1, LAMP.r + 0.1);
    this.eu.r.value = LAMP.r; this.eu.at.value.set(LAMP.x, LAMP.z);
    let n = 0, hint = false;
    const cast = (a: V2) => {
      if (n >= this.strips.length || !shadowOf(LAMP, a, this.seg)) return;
      const s = this.strips[n++], [ax, az, bx, bz] = this.seg;
      s.position.set(ax, 0.033, az); s.rotation.y = Math.atan2(az - bz, bx - ax); s.scale.x = Math.hypot(bx - ax, bz - az);
    };
    // bóng của trùm thật mọc ra từ chân trong 0,3 giây
    const boss = LAMP.cast, k = this.fu.k;
    k.value = boss ? Math.min(1, k.value + dt / 0.3) : 0;
    this.figure.visible = !!boss && shadowOf(LAMP, boss, this.seg);
    if (this.figure.visible) { const [ax, az, bx, bz] = this.seg; this.figure.position.set(ax, 0.034, az); this.figure.rotation.y = Math.atan2(az - bz, bx - ax); }
    const r = this.floor.rooms.find((q) => q.puzzle?.kind === 'shadow'), z = r?.puzzle;
    if (r && z?.kind === 'shadow') {
      const inside = (a: V2) => a.x > r.x0 && a.x < r.x1 && a.z > r.z0 && a.z < r.z1;
      const open = !z.locks.every((id) => obj(id)?.st === 1);
      if (LAMP.r > 0 && inside(LAMP)) {
        for (const id of z.statues) { const s = this.floor.objs[id]; if (Math.hypot(s.x - LAMP.x, s.z - LAMP.z) <= LAMP.r) cast(s); }
        for (const d of this.floor.objs) if (d.kind === 'crate' && d.room === r.id) { const c = obj(d.id); if (c && c.st === 0) cast(c); }
        for (const b of LAMP.bodies) if (inside(b)) cast(b);
      }
      hint = open && (obj(z.locks[0])?.v ?? 0) >= 1;
      if (hint) { const s = shadowSolution(this.floor, z).lamp; this.hint.position.set(s.x, 0.05, s.z); }
    }
    for (let i = 0; i < this.strips.length; i++) this.strips[i].visible = i < n;
    this.hint.visible = hint;
  }
  dispose(): void {
    this.eu.mask.value?.dispose();
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } if (o instanceof THREE.InstancedMesh) o.dispose(); });
    this.root.removeFromParent();
  }
}
