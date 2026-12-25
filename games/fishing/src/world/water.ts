// Mặt nước (một mesh) + thành kính của sa bàn. Độ sâu nướng sẵn vào texture, không cần lượt vẽ phụ.
import * as THREE from 'three';
import { DIORAMA_R, WAVES, heightAt } from '../sim/island.ts';
import { ATMOS } from './atmos.ts';

const EXT = 56, TEX = 256, MAXP = 20;
function bakeDepth(d: Uint16Array): void {
  for (let j = 0; j < TEX; j++) for (let i = 0; i < TEX; i++) {
    const x = ((i + 0.5) / TEX) * 2 * EXT - EXT, z = ((j + 0.5) / TEX) * 2 * EXT - EXT;
    d[j * TEX + i] = THREE.DataUtils.toHalfFloat(-heightAt(x, z));
  }
}

const f = (n: number) => n.toFixed(4);
export const WATER_COMMON = `
uniform float uT, uClip, uK, uSwap; uniform sampler2D uDepth;
float depthRaw(vec2 p){ vec2 uv = p / ${f(EXT * 2)} + .5; if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return 11.; return texture2D(uDepth, uv).r; }
float depthAt(vec2 p){ return mix(depthRaw(p), 11., uSwap); }
float waveY(vec2 p){ return (${WAVES.map((w) => `${f(w.a)} * sin(p.x * ${f(w.ax)} + p.y * ${f(w.az)} + uT * ${f(w.s)})`).join(' + ')}) * smoothstep(0., 1.3, depthAt(p)); }`;

export function buildWater() {
  const SEG = 112, rr: number[] = [0.05, 2.5, 4.8]; // tâm biển: lộ ra khi đảo chìm
  for (let r = 7; r < 40; r += 0.82) rr.push(r);
  for (let r = 40; r < DIORAMA_R - 1; r += 1.5) rr.push(r);
  rr.push(DIORAMA_R);
  for (let r = DIORAMA_R * 1.12; r < 460; r *= 1.2) rr.push(r);
  rr.push(520);
  const P: number[] = [], I: number[] = [];
  for (let i = 0; i < rr.length; i++) for (let j = 0; j < SEG; j++) {
    const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5, q = h - Math.floor(h) - 0.5, edge = rr[i] === DIORAMA_R;
    const a = ((j + (i % 2) * 0.5 + q * 0.4) / SEG) * Math.PI * 2, r = rr[i] + (edge ? 0 : q * 0.3);
    P.push(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  for (let i = 0; i < rr.length - 1; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + ((j + 1) % SEG), c = a + SEG, d = b + SEG;
    I.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);

  const pv = Array.from({ length: MAXP }, () => new THREE.Vector2(999, 999));
  const lin = (h: number) => ({ value: new THREE.Color(h) });
  const depth = new Uint16Array(TEX * TEX);
  const tex = new THREE.DataTexture(depth, TEX, TEX, THREE.RedFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  const uniforms = {
    uT: { value: 0 }, uClip: { value: 600 }, uK: { value: 0 }, uSwap: { value: 0 }, uDepth: { value: tex },
    uSun: { value: ATMOS.light }, uHorizon: { value: ATMOS.fogColor }, uSky: { value: ATMOS.reflect }, uLight: { value: ATMOS.water }, uGlint: { value: ATMOS.glint },
    uGlintK: { value: 1 }, uFogR: { value: new THREE.Vector2(55, 330) }, uWind: { value: 0.2 }, uMist: { value: 0 },
    uPosts: { value: pv }, uBox: { value: new THREE.Vector4() },
    c0: lin(0x7df5d4), c1: lin(0x22c4bc), c2: lin(0x1b8f98), c3: lin(0x0f6f80), uFoam: lin(0xfff6ea),
  };
  const sea = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `${WATER_COMMON}
varying vec3 vW;
void main(){
  vec3 p = position; float r = length(p.xz); if (r > uClip) p.xz *= uClip / r;
  p.y = waveY(p.xz);
  vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `${WATER_COMMON}
uniform vec3 uSun, uHorizon, c0, c1, c2, c3, uSky, uFoam, uLight, uGlint; uniform float uGlintK, uWind, uMist; uniform vec2 uFogR; uniform vec4 uBox; uniform vec2 uPosts[${MAXP}];
varying vec3 vW;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y); }
// độ dốc của một lớp sóng a * sin(p·k + pha); sóng ngắn hơn vài điểm ảnh thì tắt dần để xa không nhiễu
vec2 slope(vec2 p, vec2 k, float a, float ph, float px){ float fade = clamp(1.47 - px * (abs(k.x) + abs(k.y)) * .55, 0., 1.); return fade > 0. ? k * a * cos(dot(p, k) + ph) * fade : vec2(0.); }
// nét nắng mềm: mỗi ô một nét thoi, lúc tỏ lúc tắt; ô bé hơn vài điểm ảnh thì tắt
float dash(vec2 p, vec2 fw, float rare){
  vec2 cell = vec2(p.x + floor(p.y) * .37, p.y), id = floor(cell);
  float h = hash(id);
  float shape = 1. - smoothstep(.35, 1. + min(fw.y * 2., .22), length((fract(cell) - .5) / vec2(.4, .2)));
  return shape * step(rare, h) * max(0., sin(uT * (1.5 + h * 2.5) + h * 40.)) * (1. - smoothstep(.25, .7, max(fw.x, fw.y)));
}
void main(){
  vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist;
  float far = smoothstep(60., 220., dist) * (1. - uK);
  // pháp tuyến lấy từ đạo hàm công thức sóng nên không lộ tam giác của lưới; sát bờ sóng hạ theo độ sâu như waveY
  // fp: cỡ một điểm ảnh tính bằng mét; độ sâu chỉ đọc một lần
  vec2 p = vW.xz, fp = fwidth(p); float px = max(fp.x, fp.y), d = depthAt(p);
  vec2 g = (slope(p, vec2(${f(WAVES[0].ax)}, ${f(WAVES[0].az)}), ${f(WAVES[0].a)}, uT * ${f(WAVES[0].s)}, px) + slope(p, vec2(${f(WAVES[1].ax)}, ${f(WAVES[1].az)}), ${f(WAVES[1].a)}, uT * ${f(WAVES[1].s)}, px) + slope(p, vec2(${f(WAVES[2].ax)}, ${f(WAVES[2].az)}), ${f(WAVES[2].a)}, uT * ${f(WAVES[2].s)}, px));
  // gợn nhỏ uốn cong cho khỏi thành sọc đều, gió to thì rõ hơn
  vec2 w = p + 1.4 * sin(p.yx * vec2(.37, .31) + uT * vec2(.3, -.25));
  g += (slope(w, vec2(.93, .61), .022, uT * 1.6, px) + slope(w, vec2(-.74, 1.27), .015, uT * 2.1, px)) * (.7 + uWind);
  g *= smoothstep(0., 1.3, d);
  vec3 n = normalize(vec3(-g.x * 3.2 * (1. - far), 1., -g.y * 3.2 * (1. - far)));
  vec3 col = mix(c0, c1, smoothstep(.2, 1.8, d)); col = mix(col, c2, smoothstep(1.5, 5., d)); col = mix(col, c3, smoothstep(4., 14., d));
  float r = length(vW.xz), graze = 1. - max(dot(n, V), 0.);
  // gần người chơi nước đủ trong để thấy bóng cá, kể cả chỗ sâu
  float a = mix(.16, .57, smoothstep(0., 2.6, d));
  a = mix(a, 1., smoothstep(16., 55., dist));
  // nhìn xiên thì dải r 43..50 dẹt lại thành một đường cắt màu: ở xa mắt thì đục dần từ sớm hơn, gần vẫn trong để thấy bóng cá
  a = mix(a, 1., smoothstep(12., 32., dist) * smoothstep(20., 50., r));
  a = max(a, smoothstep(43., 50.5, r));
  a = mix(a, max(a, .93), uK * smoothstep(2., 9., d));
  float lit = dot(n, uSun);
  col *= (.76 + .46 * max(lit, 0.)) * uLight;
  // phản chiếu trời: xanh ngọc ở gần, chỉ ngả hồng đào về phía chân trời
  float fres = pow(graze, 4.) * smoothstep(8., 45., dist) * (1. - uK);
  vec3 sky = mix(uSky, uHorizon, smoothstep(30., 160., dist));
  col = mix(col, sky, fres * .7); a = max(a, fres * .8);

  // đường nắng lấp lánh hướng về mặt trời: nét mềm nằm ngang đường nắng; ô nhỏ cho gần, ô to cho xa
  vec2 sd = normalize(uSun.xz); float path = pow(max(dot(normalize(-toCam.xz), sd), 0.), 60.) * (1. - uK);
  col += uHorizon * path * .2 * uGlintK * smoothstep(12., 90., dist);
  float glint = 0.;
  if ((path + uK) * uGlintK * step(.6, d) > .02) { // ngoài đường nắng thì khỏi tính
    vec2 sp = vec2(dot(w, vec2(-sd.y, sd.x)), dot(w, sd)), sf = vec2(dot(fp, abs(sd.yx)), dot(fp, abs(sd)));
    float rare = .72 - path * .3, k = smoothstep(14., 34., dist);
    if (k < 1.) glint += dash(sp * vec2(1.6, 2.2), sf * vec2(1.6, 2.2), rare) * (1. - k);
    if (k > 0.) glint += dash(sp * vec2(.65, .9), sf * vec2(.65, .9), rare) * k;
    glint *= smoothstep(4., 9., dist);
  }
  float gm = glint * 1.9 * (path + uK * .02) * step(.6, d) * uGlintK;
  col += uGlint * gm; a = max(a, min(gm, 1.));

  // bọt: viền sát bờ + 2 dải tiến vào
  // nhiễu bọt chỉ dùng sát bờ và quanh cọc: nước sâu khỏi tính, bù lại phần pháp tuyến theo điểm ảnh
  bool posts = vW.x > uBox.x && vW.x < uBox.z && vW.z > uBox.y && vW.z < uBox.w, surf = d < 1. || posts;
  float wob = surf ? noise(vW.xz * .9 + uT * .25) - .5 : 0., br = surf ? noise(vW.xz * 1.7 - uT * .15) : 0.;
  float e = d + wob * .09;
  float foam = 1. - smoothstep(.045, .07, e);
  float band = fract(e * 3.4 + uT * .22);
  foam = max(foam, step(band, .17 + uWind * .14) * step(.34 - uWind * .14, br) * (1. - smoothstep(.3, .75, e)) * .9);
  // gió to: bạc đầu ngoài khơi
  float cap = smoothstep(.45, 1., uWind);
  if (cap > 0.) foam = max(foam, step(.9 - cap * .06, noise(vW.xz * vec2(1.1, 3.4) + uT * vec2(.7, 2.))) * step(.6, noise(vW.xz * .23 - uT * .3)) * step(1.5, d) * cap * .8 * smoothstep(7., 18., dist));
  // vòng bọt quanh cọc cầu
  if (posts) {
    for (int i = 0; i < ${MAXP}; i++) {
      float pd = length(vW.xz - uPosts[i]) + wob * .12;
      float ring = step(pd, .27) + step(abs(pd - .42 - .06 * sin(uT * 1.6 + float(i))), .025) * step(.45, br);
      foam = max(foam, min(ring, 1.) * .9 * (1. - step(.3, uSwap)));
    }
  }
  foam *= 1. - smoothstep(40., 90., dist) * (1. - uK);
  col = mix(col, uFoam * uLight * (.85 + .25 * max(lit, 0.)), foam); a = max(a, foam * .93);
  a = mix(a, 1., far);
  float fog = smoothstep(uFogR.x, uFogR.y, dist) * (1. - uK) * (1. - uK) * (1. - uK);
  col = mix(col, uHorizon, fog);
  // sa bàn ngày mù: những dải sương trôi trên mặt biển
  float mist = smoothstep(.45, .8, noise(vW.xz * .055 + vec2(uT * .08, 0.))) * uMist * uK;
  col = mix(col, uHorizon, mist * .42); a = max(a, mist * .5);
  gl_FragColor = vec4(col, a);
}`,
  }));
  sea.frustumCulled = false; sea.renderOrder = 1;

  // thành kính: trụ tròn, mép trên theo sóng
  const WS = SEG * 2, WP: number[] = [], WI: number[] = [];
  for (let j = 0; j <= WS; j++) { const a = (j / WS) * Math.PI * 2; WP.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a)); }
  for (let j = 0; j < WS; j++) { const a = j * 2; WI.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(WP, 3)); wg.setIndex(WI);
  const wall = new THREE.Mesh(wg, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `${WATER_COMMON}
varying vec3 vW; varying float vTop;
void main(){
  vec2 xz = position.xz * min(uClip, 600.) * .9995;
  float top = waveY(xz);
  vec3 p = vec3(xz.x, position.y > .5 ? top : -7.05, xz.y);
  vW = p; vTop = top; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `uniform float uT, uK; uniform vec3 uSun, c1, c2, c3, uFoam, uLight;
varying vec3 vW; varying float vTop;
void main(){
  float d = vTop - vW.y; vec3 n = normalize(vec3(vW.x, 0., vW.z));
  vec3 col = mix(c1, c2, smoothstep(0., 3.5, d)); col = mix(col, c3, smoothstep(3.5, 10., d));
  col *= (.85 + .3 * max(dot(n, uSun), 0.)) * uLight;
  float ang = atan(vW.z, vW.x);
  float ray = smoothstep(.55, 1., sin(ang * 46. + d * .35 + sin(ang * 17. + uT * .4) * 2.)) * (1. - smoothstep(0., 8., d));
  col += c1 * ray * .28;
  float rim = 1. - smoothstep(.16, .24, d), line = step(abs(d - .7 - .12 * sin(ang * 60. + uT)), .06);
  col = mix(col, uFoam * uLight * 1.05, max(rim, line * .55));
  float a = mix(.52, .9, smoothstep(0., 10., d)); a = max(a, rim);
  gl_FragColor = vec4(col, a * smoothstep(0., .25, uK));
}`,
  }));
  wall.frustumCulled = false; wall.renderOrder = 2; wall.visible = false;

  return {
    sea, wall, uniforms,
    /** đảo mới: nướng lại độ sâu, màu nước, cọc cầu */
    rebuild(colors: readonly number[], posts: [number, number][]) {
      bakeDepth(depth); tex.needsUpdate = true;
      [uniforms.c0, uniforms.c1, uniforms.c2, uniforms.c3].forEach((u, i) => u.value.set(colors[i]));
      const box = uniforms.uBox.value.set(999, 999, -999, -999);
      pv.forEach((v, i) => {
        const p = posts[i];
        if (!p) { v.set(999, 999); return; }
        v.set(p[0], p[1]);
        box.set(Math.min(box.x, p[0] - 1), Math.min(box.y, p[1] - 1), Math.max(box.z, p[0] + 1), Math.max(box.w, p[1] + 1));
      });
    },
    update(t: number) {
      uniforms.uT.value = t % 3600;
      uniforms.uGlintK.value = ATMOS.glintK; uniforms.uWind.value = ATMOS.wind; uniforms.uMist.value = ATMOS.fog; uniforms.uFogR.value.set(ATMOS.fogNear * 0.8, ATMOS.fogFar);
    },
    set(k: number) {
      uniforms.uK.value = k;
      uniforms.uClip.value = k <= 0 ? 600 : 420 * Math.pow(DIORAMA_R / 420, k);
      wall.visible = k > 0.001;
    },
  };
}
export type Water = ReturnType<typeof buildWater>;
