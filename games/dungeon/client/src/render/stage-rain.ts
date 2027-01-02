// Mưa: một lưới vệt rơi bám camera và vòng gợn trên đất, làm trọn trong shader, một lệnh vẽ. Có mặt từ lúc nạp tầng, tạnh bằng `U.rain` về 0.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { U } from './cutaway.ts';

const DROPS = 760, RINGS = 170, BOX = 34, TOP = 13;

export class Rain {
  readonly mesh: THREE.Mesh;
  private at = { value: new THREE.Vector2() };
  constructor() {
    const rand = rng(99), seed: number[] = [], uv: number[] = [], kind: number[] = [];
    for (let i = 0; i < DROPS + RINGS; i++) {
      const s = [rand(), rand(), rand(), rand()];
      for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { seed.push(...s); uv.push(a, b); kind.push(i < DROPS ? 0 : 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(kind.length * 3), 3));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uRain: U.rain, uAt: this.at }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aSeed; attribute float aKind; uniform float uTime, uRain; uniform vec2 uAt; varying vec2 vUv; varying float vA, vKind;
void main(){ vUv = uv; vKind = aKind; float on = step(aSeed.w, uRain);
  // ô ${BOX} m lặp lại quanh người, nên hạt đứng yên trong thế giới khi camera đi
  vec2 o = aSeed.xy * ${BOX}.; vec3 p;
  if (aKind < .5) {
    float speed = 15. + 5. * aSeed.z, fall = fract(aSeed.z + uTime * speed / ${TOP}.); p.xz = uAt + mod(o - uAt, ${BOX}.) - ${BOX / 2}.; p.y = ${TOP}. * (1. - fall);
    float len = .55 + .5 * aSeed.w; vec3 dir = normalize(vec3(.1, -1., .05)), eye = normalize(cameraPosition - p), side = normalize(cross(dir, eye));
    p += dir * uv.y * len + side * uv.x * .019; // nửa bề rộng chừng một điểm ảnh: hẹp hơn thì vạch đứt đoạn
    // thưa ở giữa sân, dày ở rìa khung để không che vòng báo đòn
    vA = on * mix(.13, .34, smoothstep(4., 13., distance(p.xz, uAt)));
  } else {
    float t = uTime * 1.5 + aSeed.z * 7., n = floor(t), k = fract(t); vec2 j = fract(aSeed.xy + vec2(n * .37, n * .61)) * ${BOX}.;
    p.xz = uAt + mod(j - uAt, ${BOX}.) - ${BOX / 2}.; p.y = .035; float r = .07 + .26 * k;
    p.xz += vec2(uv.x, uv.y * 2. - 1.) * r; vA = on * (1. - k) * .34;
  }
  gl_Position = on > 0. ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec2 vUv; varying float vA, vKind;
void main(){ float a = vKind < .5 ? (1. - abs(vUv.x)) * vUv.y : smoothstep(.22, 0., abs(length(vec2(vUv.x, vUv.y * 2. - 1.)) - .74)); gl_FragColor = vec4(vec3(.62, .7, .78), a * vA); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.name = 'mưa'; this.mesh.userData.quick = 'true';
  }
  update(at: { x: number; z: number }): void { this.at.value.set(at.x, at.z); }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
