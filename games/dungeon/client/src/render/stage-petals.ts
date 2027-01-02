// Cánh hoa anh đào rơi: một lưới bám camera, làm trọn trong shader, một lệnh vẽ, có mặt từ lúc nạp tầng. Cùng cách với mưa ở stage-rain.ts.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import type { Drift } from '@hub/core/render/motion.ts';
import { U } from './cutaway.ts';

const COUNT = 150, BOX = 34, TOP = 7;
/** chỗ của một đỉnh lúc `time`; k: đã rơi được bao nhiêu phần, h: đang lật tới đâu */
const PATH = /* glsl */ `attribute vec4 aSeed; uniform float uTime, uGo; uniform vec2 uAt; varying float vA;
vec3 petal(float time, out float k, out float h){ float t = time * (.055 + .035 * aSeed.z) + aSeed.w, a = time * (1.3 + aSeed.x) + aSeed.y * 40.; k = fract(t);
  // ô ${BOX} m lặp lại quanh người, nên cánh hoa đứng yên trong thế giới khi camera đi; gió đưa chéo và lượn qua lại
  vec2 o = aSeed.xy * ${BOX}. + vec2(k * 3.2 + sin(a) * .35, k * 1.1 + cos(a * .8) * .35); vec3 p; p.xz = uAt + mod(o - uAt, ${BOX}.) - ${BOX / 2}.; p.y = .06 + ${TOP}. * (1. - k);
  float s = .09 + .05 * aSeed.z, c = cos(a), n = sin(a); h = cos(a * 1.7); return p + s * (uv.x * vec3(c, n * .5, n) + uv.y * vec3(-n, h * .8, c)); }
// thưa ở giữa sân để không lẫn với đòn đánh
float dim(vec3 p, float k){ return smoothstep(0., .08, k) * smoothstep(1., .9, k) * mix(.22, .8, smoothstep(4., 11., distance(p.xz, uAt))); }`;
/** không khai thì gộp khung coi cánh hoa là nhiễu và làm mờ đi */
const GO: Drift = {
  vertex: `${PATH}\nvoid main(){ float k, h; vec3 was = petal(uTime - uGo, k, h), p = petal(uTime, k, h); vA = dim(p, k); vNow = uEye * vec4(p, 1.); vOld = uEyeWas * vec4(was, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  on: 'varying float vA; bool on(){ return vA > .1; }',
};

export class Petals {
  readonly mesh: THREE.Mesh;
  private at = { value: new THREE.Vector2() }; /** giây từ khung trước */ private go = { value: 0 }; private last = 0;
  constructor() {
    const rand = rng(41), seed: number[] = [], uv: number[] = [];
    for (let i = 0; i < COUNT; i++) { const s = [rand(), rand(), rand(), rand()]; for (const [a, b] of [[-1, 0], [0, -0.62], [1, 0], [-1, 0], [1, 0], [0, 0.62]]) { seed.push(...s); uv.push(a, b); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(COUNT * 18), 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uAt: this.at, uGo: this.go }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `${PATH}\nvarying float vK;
void main(){ float k, h; vec3 p = petal(uTime, k, h); vK = .5 + .5 * h; vA = dim(p, k); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float vA, vK; void main(){ gl_FragColor = vec4(mix(vec3(.5, .16, .3), vec3(1., .5, .7), vK), vA); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.name = 'cánh hoa'; this.mesh.userData.drift = GO;
  }
  update(at: { x: number; z: number }): void { this.at.value.set(at.x, at.z); this.go.value = Math.min(0.1, Math.max(0, U.time.value - this.last)); this.last = U.time.value; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
