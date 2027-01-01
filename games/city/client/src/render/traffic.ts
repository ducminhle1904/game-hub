// Xe Kenney: mười kiểu x ba bậc, mỗi cặp một lưới lặp. Vị trí nội suy giữa hai ảnh chụp cách nhau 0,2 giây mô phỏng bằng đường Hermite, nên cua vẫn tròn.
// Đèn pha, đèn ưu tiên hắt xuống đường là mảng sáng cộng dồn, không phải đèn thật.
import * as THREE from 'three';
import type { Car, Sim } from '../sim.ts';
import { paint } from './paint.ts';
import { U, type Kit } from './gfx.ts';

/** thứ tự là `kind` của xe trong sim.ts */ export const MODELS = ['sedan', 'suv', 'van', 'hatchback', 'truck', 'delivery', 'taxi', 'police', 'ambulance', 'firetruck'];
const STRIDE = 8, PX = [120, 34], PAINT = [0xc23b34, 0x2f5f9e, 0xe9e7e1, 0x2c2f36, 0x9aa3ab, 0x3f7f5a, 0xd98f34, 0x6d3f52, 0x7fb2c8, 0x8a6b4d].map((h) => new THREE.Color(h));
const TURN = 'vec3 turn(vec3 v) { float c = cos(iA.w), s = sin(iA.w); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }';

/** vệt đèn pha trên mặt đường, quầng đỏ xanh của xe hú còi; `iB.w` từ 2 là hú còi */
/** `real`: xe cỡ thật, hai chùm đèn chiếu gần xoè dần tới 16 m; không thì một vệt như bản cũ */
export const beamMaterial = (real = false) => new THREE.ShaderMaterial({
  /* tấm nằm úp mặt xuống đất: để một mặt thì GPU bỏ hết, bản cũ chưa bao giờ hiện đèn pha */ side: real ? THREE.DoubleSide : THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { uNight: U.uNight, uTime: U.uTime },
  vertexShader: `attribute vec4 iA, iB; uniform float uTime; varying vec2 vP; varying vec4 vS; ${TURN} void main() { float siren = step(1.5, iB.w), beat = sin(uTime * 9.4 + iA.x); vP = position.xy; vS = vec4(beat > 0. ? vec3(1., .08, .06) : vec3(.1, .22, 1.), siren * abs(beat)); vec3 p = siren > .5 ? vec3(position.x * 9., .06, position.y * 9.) : ${real ? 'vec3(position.x * 4.5, .06, 2.2 + (position.y + 1.) * 8.)' : 'vec3(position.x * 2.6, .06, 2. + (position.y + 1.) * 5.)'}; gl_Position = projectionMatrix * viewMatrix * vec4(iA.xyz + turn(p), 1.); }`,
  fragmentShader: `uniform float uNight; varying vec2 vP; varying vec4 vS; void main() { float y = vP.y * .5 + .5, w = mix(.3, 1., y), a = (1. - smoothstep(.2, 1., abs(vP.x) / w)) * smoothstep(0., .08, y) * pow(1. - y, 1.6); vec3 c = vec3(1., .86, .62) * a * .34; ${real ? 'float z = (vP.y + 1.) * 8., b = .55 + z * .13; vec2 q = (vec2(vP.x * 4.5) + vec2(-.62, .62)) / b; c = vec3(1., .9, .72) * dot(exp(-q * q * 1.6), vec2(1.)) * smoothstep(0., 2.2, z) * exp(-z * .13) * (1. - smoothstep(9., 16., z)) * (1. - smoothstep(.7, 1., abs(vP.x))) * .15;' : ''} if (vS.w > 0.) { float r = length(vP); c = vS.rgb * vS.w * pow(max(0., 1. - r), 2.) * ${real ? '.42' : '.8'}; } gl_FragColor = vec4(c * uNight, 1.); }`,
});

export function buildTraffic(kit: Kit, count: number) {
  const group = new THREE.Group();
  const body = paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }), {
    key: 'car', pars: `attribute vec4 iA, iB; uniform float uTime; ${TURN} varying vec4 vLamp;`, normal: 'vec3 objectNormal = turn(normal);',
    vertex: `transformed = iA.xyz + turn(position); if (_tag.x > .5 && _tag.x < 1.5) vColor.rgb = iB.rgb * (.55 + 1.5 * dot(color.rgb, vec3(.3, .59, .11)));
  { float brake = mod(iB.w, 2.), siren = step(1.5, iB.w), beat = sin(uTime * 9.4 + iA.x); vLamp = vec4(0.);
    if (_tag.x > 1.5 && _tag.x < 2.5) vLamp = vec4(1., .93, .78, 2.6); else if (_tag.x > 2.5 && _tag.x < 3.5) vLamp = vec4(1., .06, .03, .8 + brake * 1.8);
    else if (_tag.x > 3.5) { vLamp = position.x > 0. ? vec4(1., .05, .04, max(beat, 0.)) : vec4(.08, .2, 1., max(-beat, 0.)); vLamp.w *= siren * 7.; } }`,
    fragPars: 'varying vec4 vLamp;', glow: 'totalEmissiveRadiance += vLamp.rgb * vLamp.w * (vLamp.w > 2.9 ? 1. : max(uNight, .04));',
  });
  const depth = new THREE.MeshDepthMaterial(); depth.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iA; ${TURN}`).replace('#include <begin_vertex>', 'vec3 transformed = iA.xyz + turn(position);'); }; depth.customProgramCacheKey = () => 'city-depth-car';
  const make = (name: string, base: THREE.BufferGeometry, m: THREE.Material) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(count * STRIDE), STRIDE); buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, m); mesh.name = name; mesh.frustumCulled = false; group.add(mesh); return { mesh, g, buf, a: buf.array as Float32Array, n: 0 };
  };
  const sets = [0, 1, 2].map((l) => MODELS.map((k) => { const o = make(`xe bậc ${l} ${k}`, kit.get(`${k}~${l}`)!, body); o.mesh.castShadow = o.mesh.receiveShadow = true; o.mesh.customDepthMaterial = depth; return o; }));
  // vệt đèn pha trên mặt đường; xe hú còi thêm một quầng đỏ xanh quanh xe
  const quad = new THREE.PlaneGeometry(2, 2); quad.deleteAttribute('uv'); quad.deleteAttribute('normal');
  const beam = make('đèn pha trên đường', quad, beamMaterial()); beam.mesh.renderOrder = 4;

  const vp = new THREE.Matrix4(), stats = { drawn: 0, lod: [0, 0, 0], ms: 0 }, at = new Float32Array(count * 3), lod = new Int8Array(count).fill(2);
  return {
    group, stats, at,
    update(sim: Sim, t: number, camera: THREE.PerspectiveCamera, px: number, near: number, big: number) {
      const t0 = performance.now(), e = vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, u = Math.min(1, Math.max(0, 1 - (sim.carTime - t) / sim.DT)), u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2;
      for (const l of sets) for (const o of l) o.n = 0; beam.n = 0; stats.lod.fill(0); const night = U.uNight.value > 0.02; void big;
      const put = (o: { a: Float32Array; n: number }, x: number, z: number, yaw: number, c: Car) => { const k = o.n++ * STRIDE, a = o.a, p = PAINT[Math.floor(c.paint * PAINT.length)]; a[k] = x; a[k + 1] = 0; a[k + 2] = z; a[k + 3] = yaw; a[k + 4] = p.r; a[k + 5] = p.g; a[k + 6] = p.b; a[k + 7] = (c.brake ? 1 : 0) + (c.siren ? 2 : 0); };
      for (const c of sim.fleet) {
        const s0 = c.pv * sim.DT, s1 = c.v * sim.DT, x = h0 * c.px + h1 * Math.sin(c.pyaw) * s0 + h2 * c.x + h3 * Math.sin(c.yaw) * s1, z = h0 * c.pz + h1 * Math.cos(c.pyaw) * s0 + h2 * c.z + h3 * Math.cos(c.yaw) * s1, yaw = c.pyaw + Math.atan2(Math.sin(c.yaw - c.pyaw), Math.cos(c.yaw - c.pyaw)) * u; at[c.id * 3] = x; at[c.id * 3 + 2] = z;
        const w = e[3] * x + e[11] * z + e[15], cx = e[0] * x + e[8] * z + e[12], cy = e[1] * x + e[9] * z + e[13], pad = 22;
        if (w < 0.1 || Math.abs(cx) > w + pad || Math.abs(cy) > w + pad) continue;
        const h = (4.6 * px) / w; let l = 0; while (l < 2 && h < (PX[l] / near) * (lod[c.id] > l ? 1.04 : 0.96)) l++; lod[c.id] = l; stats.lod[l]++; put(sets[l][c.kind], x, z, yaw, c); if (night) put(beam, x, z, yaw, c);
      }
      stats.drawn = 0; for (const o of [...sets.flat(), beam]) { stats.drawn += o === beam ? 0 : o.n; o.g.instanceCount = o.n; if (o.n) { o.buf.clearUpdateRanges(); o.buf.addUpdateRange(0, o.n * STRIDE); o.buf.needsUpdate = true; } }
      stats.ms = performance.now() - t0;
    },
  };
}
export type Traffic = ReturnType<typeof buildTraffic>;
