// Mưa / tuyết (một draw call) và vòng gợn mưa trên nước (một draw call), tất cả chạy trong shader.
import * as THREE from 'three';
import { ATMOS } from './atmos.ts';
import { rng } from '@hub/core/math.ts';
import { WATER_COMMON, type Water } from './water.ts';

const NDROP = 1100, NRING = 140;
const quad = (n: number, flat: boolean) => {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2);
  if (flat) p.rotateX(-Math.PI / 2);
  g.index = p.index; g.setAttribute('position', p.attributes.position);
  const r = rng(91), seed = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) seed[i] = r();
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(seed, 3));
  g.instanceCount = n;
  return g;
};

export function buildWeather(water: Water) {
  const u = { uT: { value: 0 }, uFall: { value: 0 }, uDrift: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(34, 18, 34) }, uSnow: { value: 0 }, uWind: { value: 0 }, uA: { value: 0 }, uCol: { value: ATMOS.cloudLit }, uSize: { value: 1 }, uDisc: { value: 0 } };
  const drops = new THREE.Mesh(quad(NDROP, false), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uFall, uSnow, uWind, uSize, uDisc; uniform vec2 uDrift; uniform vec3 uC, uBox; attribute vec3 aS; varying vec2 vQ; varying float vF;
void main(){
  float k = .8 + .1 * floor(fract(aS.x * 13.) * 5.); // 5 nấc tốc độ, để quãng rơi quấn vòng được
  vec3 vel = vec3(uWind * mix(7., 3., uSnow), -mix(17., 1.6, uSnow) * k, uWind * 2.);
  vec3 p = aS * uBox + vec3(uDrift.x, -uFall * k, uDrift.y);
  p.x += sin(uT * 1.3 + aS.y * 30.) * .5 * uSnow; p.z += cos(uT + aS.x * 30.) * .4 * uSnow;
  p = mod(p - uC + uBox * .5, uBox) - uBox * .5 + uC;
  vec3 axis = normalize(mix(-vel, vec3(0., 1., 0.), uSnow));
  vec3 side = normalize(cross(axis, cameraPosition - p));
  vec3 up = mix(axis, normalize(cross(cameraPosition - p, side)), uSnow);
  float w = mix(.008, .035 * (.6 + aS.z), uSnow) * uSize, h = mix(.32, .035 * (.6 + aS.z), uSnow) * uSize;
  vQ = position.xy; vF = smoothstep(.6, 2.5, distance(p, cameraPosition));
  if (p.y < 0. || (uDisc > .5 && length(p.xz) > 52.)) vF = 0.;
  gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.x * w + up * position.y * h, 1.);
}`,
    fragmentShader: `uniform float uSnow, uA; uniform vec3 uCol; varying vec2 vQ; varying float vF;
void main(){
  float a = mix((1. - abs(vQ.x)) * (1. - vQ.y * vQ.y) * .55, smoothstep(1., .55, abs(vQ.x) + abs(vQ.y) * .7) * .95, uSnow);
  gl_FragColor = vec4(mix(uCol * 1.1 + .12, uCol * .6 + .55, uSnow), a * uA * vF);
}`,
  }));
  const ru = { ...water.uniforms, uR: u.uA, uC: u.uC, uBox: u.uBox, uDisc: u.uDisc, uCol: u.uCol };
  const rings = new THREE.Mesh(quad(NRING, true), new THREE.ShaderMaterial({
    uniforms: ru, transparent: true, depthWrite: false,
    vertexShader: `${WATER_COMMON}
uniform vec3 uC, uBox; uniform float uDisc; attribute vec3 aS; varying vec2 vQ; varying float vK;
void main(){
  float t = uT * 1.5 + aS.z * 7., cyc = floor(t); vK = fract(t);
  vec2 h = fract(aS.xy + cyc * vec2(.3719, .6173));
  vec2 c = uC.xz + (h - .5) * mix(vec2(26.), vec2(90.), uDisc);
  float s = (.08 + .3 * vK) * mix(1., 3., uDisc);
  vec3 p = vec3(c.x + position.x * s, 0., c.y + position.z * s);
  p.y = waveY(p.xz) + .03;
  vQ = position.xz;
  if (depthAt(c) < .15 || (uDisc > .5 && length(c) > 50.)) vK = 1.;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `uniform float uR; uniform vec3 uCol; varying vec2 vQ; varying float vK;
void main(){ float r = length(vQ); gl_FragColor = vec4(uCol * .9 + .15, smoothstep(.2, .02, abs(r - .8)) * (1. - vK) * uR * .7); }`,
  }));
  drops.userData.quick = 'uSnow < .5'; // giọt mưa mảnh và rơi nhanh: gộp khung tưởng là nhiễu rồi xoá mất
  drops.frustumCulled = rings.frustumCulled = false; drops.renderOrder = 5; rings.renderOrder = 3;
  drops.visible = rings.visible = false;
  let last = 0;
  return {
    meshes: [drops, rings],
    update(t: number, camera: THREE.Camera, snow: boolean, diorama: number) {
      const rain = ATMOS.rain, disc = diorama > 0.5, dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      drops.visible = rain > 0.02; rings.visible = drops.visible && !snow;
      if (!drops.visible) return;
      const box = u.uBox.value, wind = ATMOS.wind;
      u.uFall.value = (u.uFall.value + dt * (snow ? 1.6 : 17)) % (box.y * 10);
      u.uDrift.value.set((u.uDrift.value.x + dt * wind * (snow ? 3 : 7)) % box.x, (u.uDrift.value.y + dt * wind * 2) % box.z);
      u.uT.value = t % 600; u.uSnow.value = snow ? 1 : 0; u.uWind.value = ATMOS.wind; u.uA.value = Math.min(1, rain * 1.6); u.uDisc.value = disc ? 1 : 0;
      u.uSize.value = disc ? 3.2 : 1;
      if (disc) { u.uC.value.set(0, 17, 0); u.uBox.value.set(104, 34, 104); }
      else { camera.getWorldPosition(u.uC.value); u.uBox.value.set(30, 18, 30); u.uC.value.y += 3; }
      (drops.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(NDROP * Math.min(1, 0.25 + rain * 0.75) * (ATMOS.lowFx ? 0.45 : 1));
    },
  };
}
