// Hé Mắt: hai dải sáng hẹp từ mắt xuống tới tầm của luật. Một lệnh vẽ cho mọi người đang nhìn.
import * as THREE from 'three';
import { fadeOver } from '../tele.ts';

const CAP = 8, m = new THREE.Matrix4(), a = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class GazeBeams {
  readonly mesh: THREE.InstancedMesh; private n = 0; private time = { value: 0 };
  constructor(private width = 0.34) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    this.mesh = new THREE.InstancedMesh(g, fadeOver(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.time },
      vertexShader: 'varying vec2 u; varying vec3 vW; void main(){ u = vec2(position.x * 2., position.z); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform float t; varying vec2 u; void main(){ float x = abs(u.x), k = smoothstep(1., .1, x) * .35 + smoothstep(.3, 0., x) * .65; k *= (1. - .55 * u.y) * (.85 + .15 * sin(u.y * 24. - t * 12.)); gl_FragColor = vec4(mix(vec3(.65, .95, .1), vec3(1., 1., .75), smoothstep(.4, 0., x)), k * .85); }',
    }), 'vW'), CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  begin(t: number): void { this.n = 0; this.time.value = t; }
  add(x: number, y: number, z: number, tx: number, ty: number, tz: number, k = 1): void {
    if (this.n >= CAP) return;
    d.set(tx - x, ty - y, tz - z);
    const l = d.length();
    d.divideScalar(l); side.crossVectors(UP, d).normalize(); up.crossVectors(d, side);
    this.mesh.setMatrixAt(this.n++, m.makeBasis(side.multiplyScalar(this.width * k), up, d.multiplyScalar(l)).setPosition(a.set(x, y, z)));
  }
  end(): void { this.mesh.count = this.n; if (this.n) this.mesh.instanceMatrix.needsUpdate = true; }
}
