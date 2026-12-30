// Bầu trời (sao, trăng, cực quang), mây khối, đảo đá xa.
import * as THREE from 'three';
import type { Assets } from '../contracts.ts';
import { POLE, hourAngle } from '../sim/astro.ts';
import { ATMOS } from './atmos.ts';
import { SKY, SKY_GLSL, syncSky } from './skylight.ts';
import { smooth } from '@hub/core/math.ts';
import type { Palette } from './kit.ts';
import { blob, lod, merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { rng } from '@hub/core/math.ts';

export function buildSky(assets: Assets) {
  const u = {
    ...SKY,
    uK: { value: 0 }, uT: { value: 0 }, da: { value: ATMOS.backA }, db: { value: ATMOS.backB },
    uNight: { value: 0 }, uAurora: { value: 0 }, uDark: { value: 0 }, uBow: { value: 0 }, uStar: { value: new THREE.Matrix3() }, uMilky: { value: 0 }, uWay: { value: new THREE.Vector3() }, uCore: { value: new THREE.Vector3() },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; varying vec4 vC; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); vC = gl_Position; gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform float uK, uT, uNight, uAurora, uDark, uBow, uMilky; uniform mat3 uStar; uniform vec3 da, db, uWay, uCore; varying vec3 vD; varying vec4 vC;
${SKY_GLSL}
float hash(vec3 g){ return fract(sin(dot(g, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
// amp: biên độ nhấp nháy, more: thêm sao khi không trăng
float stars(vec3 p, float amp, float more){ vec3 g = floor(p), f = fract(p) - .5; float h = hash(g);
  return step(.975 - .014 * more, h) * smoothstep(.22, .05, length(f)) * (1. - amp + amp * sin(uT * (1. + h * 3.) + h * 90.)) * (.5 + 2. * fract(h * 57.)); }
float noise(vec3 p){ vec3 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(g), hash(g + vec3(1,0,0)), f.x), mix(hash(g + vec3(0,1,0)), hash(g + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(g + vec3(0,0,1)), hash(g + vec3(1,0,1)), f.x), mix(hash(g + vec3(0,1,1)), hash(g + vec3(1,1,1)), f.x), f.y), f.z); }
// toạ độ (x, y) của d trên đĩa bán kính R (radian) quanh hướng c; y dọc theo phương thẳng đứng
vec2 onDisc(vec3 d, vec3 c, float R, out vec3 rt, out vec3 up){
  rt = normalize(cross(c, abs(c.y) > .999 ? vec3(0,0,1) : vec3(0,1,0))); up = cross(rt, c);
  return dot(d, c) > 0. ? vec2(dot(d, rt), dot(d, up)) / R : vec2(9.);
}
// sao băng: mỗi 6 giây một lượt, khoảng một nửa số lượt có sao
float meteor(vec3 d){
  float slot = floor(uT / 6.), t = fract(uT / 6.) * 6. / .9, h = hash(vec3(slot, 1., 2.));
  if (h < .5 || t > 1.) return 0.;
  float az = h * 40.;
  vec3 a = normalize(vec3(cos(az), .45 + .5 * fract(h * 13.), sin(az))), v = normalize(cross(a, vec3(0,1,0))) * (fract(h * 7.) > .5 ? 1. : -1.) - vec3(0, .5, 0);
  vec3 head = a + v * t * .32, tail = head - v * .12 * sin(t * 3.14159);
  vec3 e = head - tail; float k = clamp(dot(d - tail, e) / max(dot(e, e), 1e-6), 0., 1.);
  return smoothstep(.004, .0008, length(d - normalize(tail + e * k))) * k * sin(t * 3.14159); // đưa về mặt cầu đơn vị mới trúng được hướng nhìn
}
vec3 aurora(float az, float y){
  float w = .07 * sin(az * 3. + uT * .13) + .035 * sin(az * 7. - uT * .21);
  float base = .2 + w, up = y - base;
  float band = smoothstep(-.015, .02, up) * exp(-max(up, 0.) * 8.);
  float ray = .55 + .45 * sin(az * 46. + sin(az * 11. + uT * .5) * 3.);
  return (vec3(.12, .95, .55) * band + vec3(.4, .2, .9) * band * smoothstep(.04, .2, up) * 2.) * ray * .85;
}
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.);
  vec3 col = skyLight(d), rt, up;
  // trăng dựng trước: đĩa trăng (kể cả phần tối) che sao phía sau
  vec2 qm = dot(d, skMoon) > .998 ? onDisc(d, skMoon, .03, rt, up) : vec2(9.);
  float r = length(qm), open = smoothstep(1., 1.12, r);
  vec3 mr = rt, mu = up;
  // sao quay quanh thiên cực; gần chân trời khí quyển dày nên nhấp nháy mạnh hơn
  float clear = uNight * skClear * (1. - smoothstep(-.14, -.01, skSun.y)) * open, high = smoothstep(.03, .22, d.y);
  if (clear > 0. && d.y > 0.) {
    vec3 p = uStar * d;
    col += stars(p * 110., mix(.75, .2, smoothstep(.05, .6, d.y)), uDark) * clear * high * (1. + .5 * uDark);
    float milky = uMilky * high * open * (1. - .6 * uAurora);
    if (milky > 0.) {
      // Ngân Hà: dải sáng mềm, phình ở lõi, khe bụi tối chạy dọc giữa, lấm tấm sao li ti
      float off = dot(p, uWay) + (noise(p * 5.) - .5) * .05, core = pow(max(dot(p, uCore), 0.), 4.);
      float width = .09 + .07 * core, band = exp(-off * off / (width * width));
      // khe bụi liền một dải, hơi ngoằn ngoèo, đậm dần về phía lõi
      float lane = off + (noise(p * 5.) - .5) * .07, wide = .0012 + .003 * noise(p * 7. + 3.);
      float rift = 1. - (.12 + .4 * core) * (.45 + .55 * noise(p * 11.)) * exp(-lane * lane / wide);
      vec3 glow = mix(vec3(.05, .07, .15), vec3(.14, .11, .13), core) * (.55 + .9 * core) * (.65 + .7 * noise(p * 26.));
      col += glow * band * rift * milky;
      col += vec3(.75, .8, 1.) * (stars(p * 260., .15, 3.) * .55 + stars(p * 170., .3, 2.) * .35) * band * rift * milky;
    }
    col += vec3(1.1, 1.2, 1.5) * meteor(d) * clear * high;
  }
  // phần lớn điểm ảnh ở xa đĩa: chỉ dựng khung đĩa khi nhìn gần
  float low = 1. - smoothstep(0., .25, skSun.y), disc = 0.; vec2 q;
  if (dot(d, skSun) > .998) {
    q = onDisc(d, skSun, .027, rt, up);
    disc = (1. - smoothstep(.93, 1.06, length(q * vec2(1., 1. + .3 * low)))) * skClear * smoothstep(-.004, .003, d.y);
    col = mix(col, mix(skSunC * vec3(3.2, 3.1, 2.8), vec3(2.6, .85, .25), low), disc);
  }
  // trăng: khối cầu được mặt trời chiếu nên tự khuyết đúng phía; phần tối mờ nhờ ánh đất
  if (r < 1.08 && d.y > -.002) {
    vec3 n = mr * qm.x + mu * qm.y - skMoon * sqrt(max(0., 1. - r * r));
    float lit = smoothstep(-.06, .14, dot(n, skSun));
    float sea = 1. - .2 * smoothstep(.45, .7, noise(vec3(qm * 3.2, 4.)));
    vec3 face = mix(col + vec3(.05, .065, .11) * uNight, mix(vec3(.9, .93, 1.05), vec3(1.5, 1.6, 1.9), uNight) * sea, lit * mix(.55, 1., uNight));
    col = mix(col, face, (1. - smoothstep(.94, 1.06, r)) * skClear);
  }
  // cầu vồng: vòng 42° quanh điểm đối mặt trời, đỏ ở ngoài
  if (uBow > 0. && d.y > -.05) {
    float x = (degrees(acos(clamp(-dot(d, skSun), -1., 1.))) - 40.4) / 2.2;
    if (x > 0. && x < 1.) col += clamp(vec3(1.5 - abs(x * 4. - 3.4), 1.5 - abs(x * 4. - 2.1), 1.5 - abs(x * 4. - .8)), 0., 1.) * sin(x * 3.14159) * uBow * .3;
  }
  col += aurora(atan(d.x, -d.z), d.y) * uAurora;
  col = mix(col, skFogC, skFog * (1. - smoothstep(0., .45, y)) * step(.001, disc + uAurora));
  q = vC.xy / vC.w;
  vec3 back = mix(da, db, smoothstep(-.9, .9, q.y)) * (1. + .1 * (1. - smoothstep(0., 1.1, length(q))));
  back += stars(vec3(q.x * 30., q.y * 17., 1.5), .4, 0.) * clear * .7;
  back += aurora(q.x * 1.3, (q.y - .45) * .55 + .12) * uAurora * step(.3, q.y);
  gl_FragColor = vec4(mix(col, back, smoothstep(0., .8, uK)), 1.);
}`,
  }));
  dome.frustumCulled = false; dome.renderOrder = 100; // sau cùng trong lượt vẽ vật đặc, nằm ở mặt cắt xa: chỉ tô chỗ còn trống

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
    uniforms: { lit: { value: ATMOS.cloudLit }, warm: { value: ATMOS.cloudWarm }, shade: { value: ATMOS.cloudShade }, skSun: SKY.skSun, skSunC: SKY.skSunC, skA: SKY.skA, skTw: SKY.skTw, skClear: SKY.skClear },
    // viền sáng khi mây ở gần hướng mặt trời; lúc hoàng hôn mặt dưới hứng màu chân trời phía đó
    vertexShader: `uniform vec3 lit, warm, shade, skSun, skSunC, skA; uniform float skTw, skClear; attribute vec3 color; varying vec3 vCol;
void main(){ float k = color.r; vCol = mix(mix(shade, warm, smoothstep(-.5, .25, k)), lit, smoothstep(.2, .9, k));
  mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.);
  vec3 v = normalize(w.xyz - cameraPosition), n = normalize(mat3(M) * normal);
  float near = max(dot(v, skSun), 0.), rim = 1. - abs(dot(n, v));
  vCol += skSunC * pow(near, 10.) * (.12 + .7 * rim * rim) * skClear * smoothstep(-.08, .03, skSun.y);
  vCol = mix(vCol, mix(skA, vec3(1., .5, .28), pow(near, 3.)), skTw * skClear * smoothstep(.1, -.6, n.y) * .6);
  gl_Position = projectionMatrix * viewMatrix * w; }`,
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
  // tàu lớn neo ngoài vùng thuyền người chơi đi tới được, lệch khỏi hướng quăng câu chính; chỉ ở vịnh
  const hull = merge([lod(assets.prop('shipBig~far'), 0.35), assets.prop('shipSails').clone()]);
  // hai ô cửa đuôi tàu: hộp xuyên ngang thân, lộ ra hai bên; màu > 1 là dấu để vật liệu biết chỗ phát sáng đêm
  const probe = new THREE.Mesh(hull), ray = new THREE.Raycaster(), windows = [3.4, 4.4].map((x) => {
    ray.set(new THREE.Vector3(x, 2.1, 10), new THREE.Vector3(0, 0, -1));
    const z = ray.intersectObject(probe)[0]?.point.z ?? 1.5;
    return place(paint(new THREE.BoxGeometry(0.34, 0.34, z * 2 + 0.08), 0xffffff), x, 2.1, 0);
  });
  for (const w of windows) { const c = w.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, 3, 1.9, 0.7); }
  // cùng shader với đồ tĩnh, thêm phần cửa sáng; vẫn là một draw
  const shipMat = (assets.solid as THREE.MeshStandardMaterial).clone();
  shipMat.onBeforeCompile = (s, r) => {
    assets.solid.onBeforeCompile(s, r);
    s.uniforms.uDusk = u.uNight;
    s.fragmentShader = 'uniform float uDusk;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vColor.r > 1.5) { diffuseColor.rgb = vec3(.05, .03, .02); totalEmissiveRadiance += vColor.rgb * uDusk * .8; }`);
  };
  shipMat.customProgramCacheKey = () => 'ship';
  const ship = new THREE.Mesh(merge([hull, ...windows]), shipMat);
  ship.position.set(36, 0, -68); ship.scale.setScalar(1.25);
  ship.rotation.order = 'YXZ'; ship.rotation.y = -1.43;
  let moored = false, wet = 0;
  const pole = new THREE.Vector3().copy(POLE as THREE.Vector3), turn = new THREE.Matrix4();
  // Ngân Hà: đặt theo trời lúc 23h (vắt chéo phía trước cầu, lõi ở cao bên phải) rồi gắn vào thiên cầu cho quay cùng sao
  const skyAt = (az: number, alt: number) => new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
  const at23 = turn.makeRotationAxis(pole, hourAngle(23)), left = skyAt(-1.1, 0.12), mid = skyAt(0.35, 0.75);
  u.uWay.value.crossVectors(left, mid).normalize().applyMatrix4(at23); u.uCore.value.copy(mid).applyMatrix4(at23);
  const buildIslets = (pal: Palette, bay: boolean) => {
    moored = bay;
    const far: THREE.BufferGeometry[] = [], tint = pal.islet.map((h) => new THREE.Color(h));
    /** đảo đá: model tô ba vùng đỏ = đá, lục = cỏ, lam = cát, nhuộm lại theo đảo */
    const stack = (name: string, x: number, z: number, r: number, h: number, ry: number, palms: number) => {
      const g = assets.prop(name).clone(), c = g.attributes.color;
      g.computeBoundingBox();
      const top = g.boundingBox!.max.y, s = r / 4.6, sy = (h * 1.2) / top;
      for (let i = 0; i < c.count; i++) {
        const R = c.getX(i), G = c.getY(i), B = c.getZ(i);
        c.setXYZ(i, tint[0].r * R + tint[1].r * G + tint[2].r * B, tint[0].g * R + tint[1].g * G + tint[2].g * B, tint[0].b * R + tint[1].b * G + tint[2].b * B);
      }
      far.push(place(g, x, -0.15, z, ry, [s, sy, s]));
      if (!pal.isletTrees) return;
      // cọ đứng trên đỉnh cao nhất
      const p = g.attributes.position;
      let at = 0;
      for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(at)) at = i;
      for (let i = 0; i < palms; i++) far.push(place(assets.prop('palm1~low').clone(), p.getX(at) + (i - (palms - 1) / 2) * 2.2, p.getY(at) - 0.7, p.getZ(at) + (i % 2) * 1.2, i * 2.4, 0.75 - i * 0.09));
    };
    stack('isletA', -42, -105, 7, 9, 0.4, 2); stack('isletB', -31, -112, 4, 4, 2, 0); stack('isletC', 34, -135, 10, 12, 1, 1);
    stack('isletB', 48, -126, 4.5, 5, 4, 0); stack('isletA', 8, -175, 6, 6, 3, 0);
    const ig = merge(far), p = ig.attributes.position, nn = ig.attributes.normal, c = ig.attributes.color;
    for (let i = 0; i < nn.count; i++) {
      if (p.getY(i) < -0.15) p.setY(i, -0.15); // không lộ chân đảo qua nước
      const s = 0.85 + 0.35 * Math.max(0, -nn.getX(i) * 0.55 + nn.getY(i) * 0.42 - nn.getZ(i) * 0.72);
      c.setXYZ(i, c.getX(i) * s, c.getY(i) * s, c.getZ(i) * s);
    }
    islets.geometry.dispose(); islets.geometry = ig;
  };

  return {
    dome, clouds, islets, ship, buildIslets,
    update(dt: number, t: number, aurora: number) {
      spin += dt * (0.0035 + ATMOS.wind * 0.012);
      syncSky();
      u.uT.value = t % 3600; u.uNight.value = ATMOS.night; u.uAurora.value = aurora * (1 - smooth(-12, -6, ATMOS.sunEl)); // trời còn sáng thì cực quang chìm mất
      u.uDark.value = ATMOS.night * (1 - ATMOS.overcast) * (1 - ATMOS.moonlight) * (1 - smooth(-9, -1, ATMOS.sunEl));
      u.uStar.value.setFromMatrix4(turn.makeRotationAxis(pole, hourAngle(ATMOS.hour)));
      // Ngân Hà chỉ hiện khi trời tối hẳn (mặt trời dưới -12°), trăng sáng thì mờ mất
      u.uMilky.value = ATMOS.night * (1 - ATMOS.overcast) * (1 - smooth(-16, -12, ATMOS.sunEl)) * (1 - smooth(0.05, 0.45, ATMOS.moonlight));
      // cầu vồng: còn hơi nước sau mưa (nhớ ~40 s) mà nắng đã hở, mặt trời dưới 42°
      wet = Math.max(ATMOS.rain, wet - dt * 0.015);
      u.uBow.value = smooth(0.1, 0.4, wet) * (1 - smooth(0.3, 0.7, ATMOS.rain)) * (1 - smooth(0.7, 0.9, ATMOS.cloud)) * smooth(0, 4, ATMOS.sunEl) * (1 - smooth(38, 42, ATMOS.sunEl));
      cover = ATMOS.overcast; clouds.count = cover > 0.01 ? N : BASE; layout();
      isletMat.color.copy(ATMOS.water);
      ship.position.y = -0.5 + Math.sin(t * 0.55) * 0.14;
      ship.rotation.z = Math.sin(t * 0.4) * 0.025; ship.rotation.x = Math.sin(t * 0.33 + 1) * 0.015;
    },
    set(k: number) {
      u.uK.value = k;
      mix = k; layout();
      islets.visible = k < 0.6; islets.position.y = -30 * k;
      ship.visible = moored && k < 0.6;
    },
  };
}
