// Bão bào tử: hạt bay xiên theo gió quanh camera (một draw call, chạy trong shader) và mép vòm trại để còn biết chỗ trú.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { CAMP_R, type MapData } from '../../../shared/map.ts';
import { U, patch } from './materials.ts';
import { bend } from './bend.ts';

export interface Weather { root: THREE.Group; update(storm: number): void; dispose(): void }
const N = 2600, BOX = 34;

export function buildWeather(map: MapData): Weather {
  const root = new THREE.Group(), rand = rng(map.seed + 41), seed = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) seed[i] = rand();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const spores = bend(patch(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: U.t, uStorm: U.storm, uNight: U.night },
    vertexShader: `attribute vec4 seed; uniform float uT, uStorm; varying float vA, vK;
void main(){ vec3 p = seed.xyz * vec3(${BOX}., 13., ${BOX}.) + vec3(9., -1.1, 6.2) * uT * (.6 + seed.w * .8);
  p.x += sin(uT * 2. + seed.w * 40.) * .5; p.y += sin(uT * 1.3 + seed.w * 23.) * .6;
  vec3 transformed = vec3(cameraPosition.x, cameraPosition.y - 4., cameraPosition.z) + mod(p - cameraPosition + vec3(${BOX / 2}., 0., ${BOX / 2}.), vec3(${BOX}., 13., ${BOX}.)) - vec3(${BOX / 2}., 0., ${BOX / 2}.);
  vK = seed.w;
  // trong vòm trại thì lặng
  float inside = 1. - smoothstep(${(CAMP_R - 1).toFixed(1)}, ${(CAMP_R + 0.5).toFixed(1)}, length(vec3(transformed.x, transformed.y * 1.6, transformed.z)));
  #include <project_vertex>
  vA = uStorm * (1. - inside) * smoothstep(1., 3., -mvPosition.z);
  gl_PointSize = min(22., (.07 + .12 * seed.w * seed.w) * projectionMatrix[1][1] * 450. / -mvPosition.z); }`,
    fragmentShader: `uniform float uNight; varying float vA, vK;
void main(){ vec2 q = gl_PointCoord - .5; float d = length(vec2(q.x + q.y * .6, q.y * 1.6)) * 2.; if (d > 1. || vA < .01) discard;
  vec3 c = mix(vec3(.55, .62, .12), vec3(1., .95, .5), step(.82, vK)) * (1. - .55 * uNight * step(vK, .82));
  gl_FragColor = vec4(c * 1.3, vA * (1. - d * d) * .9); }`,
  }), 'homeSpores', () => {}));
  const pts = new THREE.Points(geo, spores);
  pts.frustumCulled = false; pts.renderOrder = 3; pts.userData.quick = 'true'; // bào tử bay nhanh: gộp khung tưởng là nhiễu rồi xoá mất

  const domeGeo = new THREE.SphereGeometry(CAMP_R, 64, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  domeGeo.scale(1, 0.55, 1); domeGeo.deleteAttribute('uv');
  const shell = bend(patch(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: U.t, uStorm: U.storm },
    vertexShader: `varying vec3 vW, vN;
void main(){ vec3 transformed = position; vW = position; vN = normal;
  #include <project_vertex>
}`,
    fragmentShader: `uniform float uT, uStorm; varying vec3 vW, vN;
void main(){ float rim = pow(1. - abs(dot(normalize(cameraPosition - vW), normalize(vN))), 3.);
  // chân vòm sáng thành vạch, thân mờ có vân trôi
  float foot = exp(-abs(vW.y - .15) * 3.5), vein = pow(.5 + .5 * sin(atan(vW.z, vW.x) * 60. + sin(vW.y * 1.4 - uT * 2.) * 3.), 8.);
  gl_FragColor = vec4(vec3(.25, .95, .85) * (rim * .25 + foot * .9 + vein * .012) * uStorm, 1.); }`,
  }), 'homeShell', () => {}));
  const dome = new THREE.Mesh(domeGeo, shell);
  dome.frustumCulled = false; dome.renderOrder = 2;
  root.add(pts, dome);
  return {
    root,
    update(storm) { pts.visible = dome.visible = storm > 0.01; },
    dispose() { geo.dispose(); spores.dispose(); domeGeo.dispose(); shell.dispose(); },
  };
}
