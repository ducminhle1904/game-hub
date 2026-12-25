// Trời, biển (sóng thoải, bọt quanh bờ, đường trăng), mây và đá ngầm.
import * as THREE from 'three';
import { blob, merge, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { rng } from '@hub/core/math.ts';
import { vivid } from '@hub/core/render/env.ts';

export const SUN = new THREE.Vector3(-0.55, 0.62, 0.56).normalize();
export const MOON = new THREE.Vector3(0.1, 0.064, -0.993).normalize();
export const MAX_ISLES = 6;

export function buildSea() {
  const u = {
    uT: { value: 0 }, uNight: { value: 0 }, uMoon: { value: MOON }, uSun: { value: SUN },
    uIsle: { value: Array.from({ length: MAX_ISLES }, () => new THREE.Vector3(0, 0, -1)) },
  };
  const c = (day: number, night: number) => `mix(vec3(${new THREE.Color(day).toArray().map((v) => v.toFixed(4))}), vec3(${new THREE.Color(night).toArray().map((v) => v.toFixed(4))}), uNight)`;
  const HORIZON = c(0xffc7a4, 0x3b2d66);

  // lưới dày ở gần, thưa dần ra chân trời; đỉnh xô lệch cho dáng sóng bớt đều
  const rand = rng(7), P: number[] = [], I: number[] = [], NX = 110, NZ = 96;
  for (let j = 0; j <= NZ; j++) {
    const k = j / NZ, z = 90 - 90 * k - 900 * k ** 3, w = 150 + 900 * k ** 2;
    for (let i = 0; i <= NX; i++) P.push((i / NX - 0.5) * 2 * w + (rand() - 0.5) * (w / NX) * 1.3, 0, z + (rand() - 0.5) * 1.3);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setIndex(I);
  const water = new THREE.Mesh(wg, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `uniform float uT; varying vec3 vW;
void main(){ vec3 p = position;
  p.y = .26 * sin(p.x * .21 + p.z * .13 + uT * 1.1) + .2 * sin(p.z * .34 - p.x * .09 + uT * .8) + .12 * sin(p.x * .55 + p.z * .47 + uT * 1.7) - .1;
  vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float uT, uNight; uniform vec3 uMoon, uSun; uniform vec3 uIsle[${MAX_ISLES}]; varying vec3 vW;
// vệt sáng mềm: mỗi ô một nét thoi ngắn; ô bé hơn vài điểm ảnh thì tắt để xa không lấp lánh nhiễu
float dash(vec2 p, float rare, float speed){
  vec2 cell = p; cell.x += floor(cell.y) * .37;
  vec2 fw = fwidth(p);
  float h = fract(sin(dot(floor(cell), vec2(12.9, 78.2))) * 43758.5);
  vec2 lf = (fract(cell) - .5) / vec2(.42, .17);
  float shape = 1. - smoothstep(.3, 1. + fw.y * 3., length(lf));
  return shape * step(rare, h) * (.5 + .5 * sin(uT * speed + h * 40.)) * (1. - smoothstep(.12, .4, max(fw.x, fw.y)));
}
void main(){
  vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist;
  vec2 p = vW.xz;
  // pháp tuyến lấy từ đạo hàm công thức sóng (khớp vertex shader) nên mặt nước liền mạch, không lộ tam giác
  vec2 w = p + 1.6 * vec2(sin(p.y * .31 + uT * .3), sin(p.x * .27 - uT * .25));
  vec2 g = .26 * cos(p.x * .21 + p.y * .13 + uT * 1.1) * vec2(.21, .13) + .2 * cos(p.y * .34 - p.x * .09 + uT * .8) * vec2(-.09, .34)
    + .09 * cos(w.x * .55 + w.y * .47 + uT * 1.7) * vec2(.55, .47);
  // gợn nhỏ, uốn cong cho khỏi thành ô đều; nhạt dần khi một gợn chỉ còn vài điểm ảnh
  float fine = 1. - smoothstep(.06, .24, max(fwidth(p.x), fwidth(p.y)));
  g += fine * (.035 * cos(w.x * .9 + w.y * .55 + uT * 1.5) * vec2(.85, .52) + .028 * cos(w.y * 1.35 - w.x * .6 + uT * 1.9) * vec2(-.4, .92));
  float calm = 1. - smoothstep(120., 420., dist);
  vec3 n = normalize(vec3(-g.x * 1.6 * calm, 1., -g.y * 1.6 * calm));
  // d: khoảng cách tới mép bờ gần nhất, tính theo bán kính đảo
  float d = 9.;
  for (int i = 0; i < ${MAX_ISLES}; i++) { vec3 q = uIsle[i]; if (q.z > 0.) d = min(d, length(p - q.xy) / q.z - 1.); }
  vec3 col = mix(${c(0x3bdccb, 0x195270)}, ${c(0x1cacb0, 0x133458)}, smoothstep(-.05, .5, d));
  col = mix(col, ${c(0x14788f, 0x0f1d44)}, smoothstep(.2, 2.2, d));
  col *= .74 + .48 * max(dot(n, uSun), 0.);
  // ngọn sóng sáng hơn chân sóng một chút: khối tròn kiểu đồ chơi
  col *= 1. + (vW.y + .1) * .16 * calm;
  float fres = pow(1. - max(dot(n, V), 0.), 4.);
  col = mix(col, ${c(0xf7a9a0, 0x35306e)}, fres * .48);
  // bọt: viền sát bờ cộng một vành loang ra rồi tan; mép khử răng cưa theo điểm ảnh
  float wob = .025 * sin(p.x * 1.7 + uT * 1.3) + .025 * sin(p.y * 2.1 - uT);
  float ring = fract(uT * .16), aa = min(fwidth(d), .03) + 1e-4;
  float foam = 1. - smoothstep(.035 - aa, .035 + aa, abs(d + wob - .015));
  float rw = .014 * (1. - ring);
  foam += (1. - smoothstep(rw - aa, rw + aa, abs(d + wob * 1.6 - .06 - ring * .26))) * (1. - ring);
  // nắng chiều: vài nét sáng thưa trên lưng sóng
  float crest = smoothstep(-.05, .25, vW.y);
  col += vec3(1., .82, .68) * dash(w * vec2(.3, .95), .8, 1.3) * crest * .2 * (1. - uNight);
  col = mix(col, ${c(0xfff6ea, 0x8ea6d8)}, clamp(foam, 0., 1.) * .9);
  // đường trăng: những vệt ngang lấp lánh, hẹp dần về phía trăng
  vec3 r = reflect(-V, n);
  vec2 md = normalize(uMoon.xz); float lane = pow(max(dot(normalize(-toCam.xz), md), 0.), 320.);
  // ô nhỏ cho gần, ô to cho xa: đường trăng kéo tới chân trời mà không lấp lánh nhiễu
  float moonlit = dash(p * vec2(.32, 1.1), .55, 2.5) * 1.3 + dash(p * vec2(.11, .34), .5, 1.6) * smoothstep(60., 110., dist) * .7;
  col += vec3(.7, .8, 1.) * (moonlit * lane + lane * .06) * uNight;
  col += vec3(1., .8, .55) * pow(max(dot(r, uSun), 0.), 40.) * .5 * (1. - uNight);
  col = mix(col, ${HORIZON}, smoothstep(mix(190., 80., uNight), mix(640., 300., uNight), dist));
  gl_FragColor = vec4(col, 1.);
}`,
  }));
  water.frustumCulled = false;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); }',
    fragmentShader: `uniform float uNight, uT; uniform vec3 uMoon; varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.);
  vec3 col = mix(${HORIZON}, ${c(0xd79ac0, 0x362a66)}, smoothstep(0., .035, y));
  col = mix(col, ${c(0x7f8fd6, 0x241d50)}, smoothstep(.03, .1, y));
  col = mix(col, ${c(0x4a7fd0, 0x151238)}, smoothstep(.09, .4, y));
  vec3 g = floor(d * 170.), f = fract(d * 170.) - .5; float h = fract(sin(dot(g, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  col += step(.982, h) * smoothstep(.24, .06, length(f)) * (.7 + .3 * sin(uT * (1. + h * 3.) + h * 90.)) * uNight * smoothstep(.015, .08, y);
  float m = max(dot(d, uMoon), 0.);
  // quầng trăng tắt hẳn ở một góc cố định, không kéo đuôi mờ tới mép nào
  float halo = max(1. - acos(min(m, 1.)) / .12, 0.);
  col += vec3(.45, .55, .9) * halo * halo * halo * .4 * uNight;
  float disc = smoothstep(.99974, .99978, m) * (1. - .2 * smoothstep(.3, .7, sin(d.x * 420.) * sin(d.y * 390.)));
  col = mix(col, vec3(.86, .9, 1.02), disc * uNight);
  gl_FragColor = vec4(col, 1.);
}`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10;

  // mây khối đáy phẳng, trôi chậm sát chân trời
  const puffs: THREE.BufferGeometry[] = [];
  for (const [dx, dy, r] of [[0, 0.35, 1], [-1.05, 0.05, 0.68], [1.05, 0.1, 0.76], [-1.85, -0.12, 0.4], [1.9, -0.1, 0.45], [0.2, 0.65, 0.66]]) {
    const g = blob(r, 2, 0xffffff, rand, 0.035, 0).translate(dx, dy * 0.75, (rand() - 0.5) * 0.5), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) if (p.getY(v) < -0.12) p.setY(v, -0.12 + (p.getY(v) + 0.12) * 0.12);
    puffs.push(smoothByAngle(g)); // làm mượt từng cụm: các cụm xuyên nhau, gộp rồi mới làm thì hàn dính
  }
  const cg = merge(puffs);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uNight; varying vec3 vN; void main(){ float k = normalize(vN).y * .8 + normalize(vN).z * .45;
  vec3 col = mix(${c(0xc9a2d8, 0x2c2658)}, ${c(0xffd3c0, 0x45407c)}, smoothstep(-.5, .25, k));
  gl_FragColor = vec4(mix(col, ${c(0xfff8ee, 0x625c9c)}, smoothstep(.2, .9, k)), 1.); }`,
  });
  // [x, cao, z, cỡ]
  const AT = [[-290, 40, -620, 17], [-120, 16, -650, 9], [40, 66, -640, 13], [215, 30, -600, 19], [370, 78, -640, 11], [-420, 90, -640, 12]];
  const clouds = new THREE.InstancedMesh(cg, cloudMat, AT.length), dummy = new THREE.Object3D();
  clouds.frustumCulled = false;
  const drift = (t: number) => {
    for (let i = 0; i < AT.length; i++) {
      const [x, y, z, s] = AT[i];
      dummy.position.set(((x + t * 1.6 + 560) % 1120) - 560, y, z); dummy.scale.setScalar(s); dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
  };

  /** mỏm đá rải ở chỗ biển trống, đặt theo toạ độ thế giới do cảnh tính */
  const rockGeo = merge([[0, 0, 0, 1], [1.3, -0.25, 0.5, 0.6], [-1, -0.35, 0.9, 0.45]].map(([x, y, z, r]) => place(smoothByAngle(blob(r, 1, 0xb08f8a, rand, 0.18, 0.08), 45), x, y, z)));
  const rocks = new THREE.InstancedMesh(rockGeo, vivid(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })), 5);
  rocks.frustumCulled = false;

  return { u, water, sky, clouds, rocks, drift };
}
