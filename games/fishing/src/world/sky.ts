// Bầu trời (sao, trăng, cực quang), mây khối, đảo đá xa.
import * as THREE from 'three';
import { ATMOS } from './atmos.ts';
import type { Palette } from './kit.ts';
import { blob, cyl, merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { rng } from '@hub/core/math.ts';

export function buildSky() {
  const u = {
    uK: { value: 0 }, uT: { value: 0 }, uSun: { value: ATMOS.sun }, uMoon: { value: ATMOS.moon }, a: { value: ATMOS.horizon }, b: { value: ATMOS.mid }, c: { value: ATMOS.top },
    da: { value: ATMOS.backA }, db: { value: ATMOS.backB }, uSunC: { value: ATMOS.sunColor }, uFogC: { value: ATMOS.fogColor },
    uNight: { value: 0 }, uClear: { value: 1 }, uFog: { value: 0 }, uAurora: { value: 0 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; varying vec4 vC; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); vC = gl_Position; }',
    fragmentShader: `uniform float uK, uT, uNight, uClear, uFog, uAurora; uniform vec3 uSun, uMoon, a, b, c, da, db, uSunC, uFogC; varying vec3 vD; varying vec4 vC;
float stars(vec3 p){ vec3 g = floor(p), f = fract(p) - .5; float h = fract(sin(dot(g, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  return step(.975, h) * smoothstep(.22, .05, length(f)) * (.6 + .4 * sin(uT * (1. + h * 3.) + h * 90.)) * (.5 + 2. * fract(h * 57.)); }
vec3 aurora(float az, float y){
  float w = .07 * sin(az * 3. + uT * .13) + .035 * sin(az * 7. - uT * .21);
  float base = .2 + w, up = y - base;
  float band = smoothstep(-.015, .02, up) * exp(-max(up, 0.) * 8.);
  float ray = .55 + .45 * sin(az * 46. + sin(az * 11. + uT * .5) * 3.);
  return (vec3(.12, .95, .55) * band + vec3(.4, .2, .9) * band * smoothstep(.04, .2, up) * 2.) * ray * .85;
}
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.);
  vec3 col = mix(a, b, smoothstep(0., .16, y)); col = mix(col, c, smoothstep(.12, .55, y));
  float s = max(dot(d, uSun), 0.), up = smoothstep(-.08, .02, uSun.y) * uClear;
  col += (uSunC * vec3(1., .72, .5) * pow(s, 9.) * .35 + uSunC * pow(s, 90.) * .55) * up;
  col = mix(col, uSunC * vec3(3.2, 3.1, 2.8), smoothstep(.99925, .99945, s) * up);
  float m = max(dot(d, uMoon), 0.), mk = uNight * uClear;
  float disc = smoothstep(.99935, .9995, m) * (1. - .22 * smoothstep(.4, .7, sin(d.x * 310.) * sin(d.y * 270.)));
  col += (vec3(.35, .45, .8) * pow(m, 60.) * .35 + vec3(.6, .7, 1.) * pow(m, 900.) * .35) * mk;
  col = mix(col, vec3(1.5, 1.6, 1.9), disc * mk);
  col += stars(d * 110.) * uNight * uClear * smoothstep(.03, .22, d.y);
  col += aurora(atan(d.x, -d.z), d.y) * uAurora;
  col = mix(col, uFogC, uFog * (1. - smoothstep(0., .45, y)));
  vec2 q = vC.xy / vC.w;
  vec3 back = mix(da, db, smoothstep(-.9, .9, q.y)) * (1. + .1 * (1. - smoothstep(0., 1.1, length(q))));
  back += stars(vec3(q.x * 30., q.y * 17., 1.5)) * uNight * uClear * .7;
  back += aurora(q.x * 1.3, (q.y - .45) * .55 + .12) * uAurora * step(.3, q.y);
  gl_FragColor = vec4(mix(col, back, smoothstep(0., .8, uK)), 1.);
}`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -100;

  // mây: cụm khối cầu đáy phẳng; màu đỉnh r = độ hứng sáng, shader tô theo giờ
  const rand = rng(31);
  const puffs: THREE.BufferGeometry[] = [];
  for (const [dx, dy, r] of [[0, 0.35, 1], [-1.05, 0.05, 0.68], [1.05, 0.1, 0.76], [-1.85, -0.12, 0.4], [1.9, -0.1, 0.45], [0.2, 0.65, 0.66]]) {
    const g = blob(r, r > 0.7 ? 2 : 1, 0xffffff, rand, 0.04, 0), p = g.attributes.position;
    g.translate(dx, dy * 0.75, (rand() - 0.5) * 0.5);
    for (let v = 0; v < p.count; v++) if (p.getY(v) < -0.12) p.setY(v, -0.12 + (p.getY(v) + 0.12) * 0.12);
    puffs.push(smoothByAngle(g, 80));
  }
  const cg = merge(puffs);
  const n = cg.attributes.normal, col = cg.attributes.color;
  for (let i = 0; i < n.count; i++) col.setXYZ(i, n.getX(i) * 0.3 + n.getY(i) * 0.8 + n.getZ(i) * 0.5, 0, 0);
  const N = 26, BASE = 10;
  const clouds = new THREE.InstancedMesh(cg, new THREE.ShaderMaterial({
    uniforms: { lit: { value: ATMOS.cloudLit }, warm: { value: ATMOS.cloudWarm }, shade: { value: ATMOS.cloudShade } },
    vertexShader: `uniform vec3 lit, warm, shade; attribute vec3 color; varying vec3 vCol;
void main(){ float k = color.r; vCol = mix(mix(shade, warm, smoothstep(-.5, .25, k)), lit, smoothstep(.2, .9, k)); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: 'varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.); }',
  }), N);
  clouds.frustumCulled = false;
  // [góc, bán kính, cao, cỡ]; sau 10 cụm đầu là mây phủ, chỉ hiện khi trời u ám
  const sea = Array.from({ length: N }, (_, i) => i < BASE
    ? [(i / BASE) * Math.PI * 2 + rand() * 0.3, 230 + rand() * 90, 32 + rand() * rand() * 75, 8 + rand() * 9]
    : [(i / (N - BASE)) * Math.PI * 2 + rand() * 0.4, 110 + rand() * 190, 24 + rand() * 42, 17 + rand() * 12]);
  // chỗ đứng quanh sa bàn: chỉ phía sau và hai bên so với camera (đông bắc), không che đảo
  const toy = [[-62, 8, 6, 4.2], [-55, 14, 42, 3.4], [-26, 6, 66, 4.6], [14, 12, 68, 3]];
  // khi u ám/mưa: thêm vài cụm thấp trên sa bàn
  const toyOver = [[-46, 13, -6, 6], [-30, 17, 40, 7], [14, 15, 56, 5.5], [-58, 16, 26, 5]];
  const dummy = new THREE.Object3D();
  let spin = 0, mix = 0, cover = 0;
  const layout = () => {
    const e = mix * mix * (3 - 2 * mix);
    for (let i = 0; i < N; i++) {
      const [az, R, y, s] = sea[i], a = az + spin;
      const t = i < 4 ? toy[i] : i >= BASE && i < BASE + 4 ? toyOver[i - BASE] : null;
      dummy.position.set(Math.cos(a) * R, y, Math.sin(a) * R);
      dummy.rotation.y = -a - Math.PI / 2;
      const over = i < BASE ? 1 + cover * 0.35 : cover;
      // thu nhỏ rồi mới mọc lại ở chỗ mới, để mây không bay cắt ngang đảo
      let size = s * over * Math.max(0, 1 - 2 * e);
      if (t && e > 0.5) { dummy.position.set(t[0], t[1], t[2]); size = t[3] * (i < BASE ? 1 : cover) * (2 * e - 1); }
      dummy.scale.set(size, size * (i < BASE ? 1 : 0.65), size); dummy.updateMatrix(); clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
  };
  layout();

  // đảo đá xa ở phía bắc: dựng lại theo từng đảo
  const isletMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  isletMat.onBeforeCompile = (s) => {
    s.uniforms.uHaze = { value: ATMOS.fogColor };
    s.fragmentShader = 'uniform vec3 uHaze;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uHaze, .28);\n#include <opaque_fragment>');
  };
  const islets = new THREE.Mesh(new THREE.BufferGeometry(), isletMat);
  const buildIslets = (pal: Palette) => {
    const r2 = rng(57), far: THREE.BufferGeometry[] = [], [rock, top, base] = pal.islet;
    const stack = (x: number, z: number, r: number, h: number) => {
      far.push(place(smoothByAngle(blob(r, 1, rock, r2, 0.22, 0.04), 75), x, h * 0.12, z, r2() * 6, [1, h / r, 1]));
      far.push(place(smoothByAngle(blob(r * 0.72, 1, top, r2, 0.2, 0.04), 75), x, h * 1.05, z, r2() * 6, [1, 0.42, 1]));
      far.push(place(smoothByAngle(blob(r * 1.5, 0, base, r2, 0.2, 0.04), 75), x, -0.3, z, 0, [1, 0.16, 1]));
      if (pal.isletTrees) for (let i = 0; i < 3; i++) {
        const px = x + (r2() - 0.5) * r, pz = z + (r2() - 0.5) * r, h2 = h * 1.2 + 2 + r2() * 2;
        far.push(place(smoothByAngle(cyl(0.18, 0.3, 4, 6, 0x6a4a44, 0.03), 65), px, h2 - 2, pz));
        far.push(place(smoothByAngle(paint(new THREE.ConeGeometry(2.2, 1.1, 7), 0x3f8550, 0.05, r2), 65), px, h2 + 0.2, pz));
      }
    };
    stack(-42, -105, 7, 9); stack(-31, -112, 4, 4); stack(34, -135, 10, 12); stack(48, -126, 4.5, 5); stack(8, -175, 6, 6);
    const ig = merge(far), p = ig.attributes.position, nn = ig.attributes.normal, c = ig.attributes.color;
    for (let i = 0; i < nn.count; i++) {
      if (p.getY(i) < -0.15) p.setY(i, -0.15); // không lộ chân đảo qua nước
      const s = 0.85 + 0.35 * Math.max(0, -nn.getX(i) * 0.55 + nn.getY(i) * 0.42 - nn.getZ(i) * 0.72);
      c.setXYZ(i, c.getX(i) * s, c.getY(i) * s, c.getZ(i) * s);
    }
    islets.geometry.dispose(); islets.geometry = ig;
  };

  return {
    dome, clouds, islets, buildIslets,
    update(dt: number, t: number, aurora: number) {
      spin += dt * (0.0035 + ATMOS.wind * 0.012);
      u.uT.value = t % 3600; u.uNight.value = ATMOS.night; u.uClear.value = 1 - ATMOS.overcast; u.uFog.value = ATMOS.fog; u.uAurora.value = aurora;
      cover = ATMOS.overcast; clouds.count = cover > 0.01 ? N : BASE; layout();
      isletMat.color.copy(ATMOS.water);
    },
    set(k: number) {
      u.uK.value = k;
      mix = k; layout();
      islets.visible = k < 0.6; islets.position.y = -30 * k;
    },
  };
}
