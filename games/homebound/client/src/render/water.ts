// Mặt nước đầm: phẳng, gợn, viền bọt, phản màu trời, sâu thì đục; lá sen và bèo ở chỗ nông.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import type { MapData } from '../../../shared/map.ts';
import { U, patch } from './materials.ts';
import { bend } from './bend.ts';
import { SKY } from './sky.ts';
import { meshHeight } from './terrain.ts';

export interface Water { root: THREE.Group; dispose(): void }

export function buildWater(map: MapData): Water {
  const root = new THREE.Group(), w = map.water!;
  // lưới tròn đủ dày để uốn cong mượt và có độ sâu từng đỉnh
  const geo = new THREE.RingGeometry(0.01, w.r, 96, 36).rotateX(-Math.PI / 2).translate(w.x, w.y, w.z);
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  const pos = geo.attributes.position, deep = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) deep[i] = w.y - meshHeight(map, pos.getX(i), pos.getZ(i));
  geo.setAttribute('aDeep', new THREE.BufferAttribute(deep, 1));
  const mat = bend(patch(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), horizon: SKY.horizon, mid: SKY.mid, sun: SKY.sun, dir: SKY.dir, uT: U.t, uNight: U.night, uStorm: U.storm },
    vertexShader: `attribute float aDeep; varying float vDeep; varying vec3 vW;
#include <fog_pars_vertex>
void main(){ vDeep = aDeep; vec3 transformed = position; vW = position;
  #include <project_vertex>
  #include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 horizon, mid, sun, dir; uniform float uT, uNight, uStorm; varying float vDeep; varying vec3 vW;
#include <fog_pars_fragment>
float hn(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hn(i), hn(i+vec2(1,0)), f.x), mix(hn(i+vec2(0,1)), hn(i+vec2(1,1)), f.x), f.y); }
float wave(vec2 p){ return vn(p * 1.1 + vec2(uT * .35, uT * .2)) + .5 * vn(p * 2.7 - vec2(uT * .5, -uT * .4)); }
void main(){
  if (vDeep < -.02) discard;
  float e = .12, h = wave(vW.xz), k = .12 + .25 * uStorm;
  vec3 n = normalize(vec3((h - wave(vW.xz + vec2(e, 0.))) * k, e, (h - wave(vW.xz + vec2(0., e))) * k));
  vec3 v = normalize(cameraPosition - vW), r = reflect(-v, n);
  float fres = .08 + .92 * pow(1. - max(dot(v, n), 0.), 3.), thick = smoothstep(0., .8, vDeep);
  vec3 body = mix(vec3(.11, .3, .36), vec3(.055, .02, .17), thick) * (1. - .5 * uNight);
  vec3 refl = mix(horizon, mid, smoothstep(0., .5, r.y));
  vec3 c = mix(body, refl, fres) + sun * pow(max(dot(r, dir), 0.), 90.) * 1.4 * (1. - uStorm);
  // viền bọt đứt quãng, nhịp vỗ vào bờ
  float foam = (1. - smoothstep(.03, .13, vDeep + .05 * sin(uT * 1.5 + vn(vW.xz * 1.7) * 6.))) * smoothstep(.3, .55, vn(vW.xz * 3.2 + uT * .15));
  c = mix(c, mix(vec3(.85, .9, 1.), vec3(.35, .45, .8), uNight), foam * .8);
  // đêm: đốm lân tinh
  c += vec3(.1, .9, .7) * uNight * step(.985, hn(floor(vW.xz * 5.))) * smoothstep(.5, .3, length(fract(vW.xz * 5.) - .5)) * (.5 + .5 * sin(uT * 2. + hn(floor(vW.xz * 5.) + 3.) * 20.));
  gl_FragColor = vec4(c, max(mix(.45, .95, thick), foam));
  #include <tonemapping_fragment>
  #include <fog_fragment>
}`,
  }), 'homeWater', () => {}));
  const surface = new THREE.Mesh(geo, mat);
  surface.frustumCulled = false; surface.renderOrder = 1;
  root.add(surface);

  // lá sen khía một miếng; bèo là lá tí hon tụ thành mảng
  const rand = rng(map.seed + 31), leaf = new THREE.CircleGeometry(1, 11, 0.35, Math.PI * 2 - 0.35).rotateX(-Math.PI / 2);
  leaf.deleteAttribute('uv');
  const lm = bend(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }));
  const N = 620, pads = new THREE.InstancedMesh(leaf, lm, N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  let n = 0;
  for (let tries = 0; n < N && tries < 6000; tries++) {
    const a = rand() * Math.PI * 2, d = 4 + rand() * (w.r - 4), cx = w.x + Math.cos(a) * d, cz = w.z + Math.sin(a) * d, depth = w.y - meshHeight(map, cx, cz);
    if (depth < 0.08 || depth > 0.75) continue;
    const big = rand() < 0.3, count = big ? 1 : 9;
    for (let i = 0; i < count && n < N; i++) {
      const x = cx + (big ? 0 : (rand() - 0.5) * 1.1), z = cz + (big ? 0 : (rand() - 0.5) * 1.1), r = big ? 0.3 + rand() * 0.45 : 0.04 + rand() * 0.05;
      pads.setMatrixAt(n, m.compose(p.set(x, w.y + 0.015 + rand() * 0.01, z), q.setFromAxisAngle(up, rand() * 7), s.set(r, 1, r)));
      pads.setColorAt(n++, c.set(big ? (rand() < 0.5 ? 0x3f8f6a : 0x5a7a9a) : 0x8fbc4c).multiplyScalar(0.8 + rand() * 0.4));
    }
  }
  pads.count = n; pads.receiveShadow = true; pads.frustumCulled = false;
  root.add(pads);
  return { root, dispose() { geo.dispose(); mat.dispose(); leaf.dispose(); lm.dispose(); pads.dispose(); } };
}
