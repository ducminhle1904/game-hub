// Cánh hoa anh đào rơi: một lưới bám camera, làm trọn trong shader, một lệnh vẽ, có mặt từ lúc nạp tầng. Cùng cách với mưa ở stage-rain.ts.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { U } from './cutaway.ts';

const COUNT = 150, BOX = 34, TOP = 7;

export class Petals {
  readonly mesh: THREE.Mesh;
  private at = { value: new THREE.Vector2() };
  constructor() {
    const rand = rng(41), seed: number[] = [], uv: number[] = [];
    for (let i = 0; i < COUNT; i++) { const s = [rand(), rand(), rand(), rand()]; for (const [a, b] of [[-1, 0], [0, -0.62], [1, 0], [-1, 0], [1, 0], [0, 0.62]]) { seed.push(...s); uv.push(a, b); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(COUNT * 18), 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uAt: this.at }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aSeed; uniform float uTime; uniform vec2 uAt; varying float vA, vK;
void main(){ float t = uTime * (.055 + .035 * aSeed.z) + aSeed.w, k = fract(t), a = uTime * (1.3 + aSeed.x) + aSeed.y * 40.;
  // ô ${BOX} m lặp lại quanh người, nên cánh hoa đứng yên trong thế giới khi camera đi; gió đưa chéo và lượn qua lại
  vec2 o = aSeed.xy * ${BOX}. + vec2(k * 3.2 + sin(a) * .35, k * 1.1 + cos(a * .8) * .35); vec3 p; p.xz = uAt + mod(o - uAt, ${BOX}.) - ${BOX / 2}.; p.y = .06 + ${TOP}. * (1. - k);
  float s = .09 + .05 * aSeed.z, c = cos(a), n = sin(a), h = cos(a * 1.7);
  p += s * (uv.x * vec3(c, n * .5, n) + uv.y * vec3(-n, h * .8, c)); vK = .5 + .5 * h;
  // thưa ở giữa sân để không lẫn với đòn đánh
  vA = smoothstep(0., .08, k) * smoothstep(1., .9, k) * mix(.22, .8, smoothstep(4., 11., distance(p.xz, uAt)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float vA, vK; void main(){ gl_FragColor = vec4(mix(vec3(.5, .16, .3), vec3(1., .5, .7), vK), vA); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.name = 'cánh hoa';
  }
  update(at: { x: number; z: number }): void { this.at.value.set(at.x, at.z); }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
