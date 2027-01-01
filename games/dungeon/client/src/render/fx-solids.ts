// Khối 3D của hiệu ứng: gai băng, mảnh vỡ, thiên thạch, mũi tên. Mỗi loại một InstancedMesh cố định.
import * as THREE from 'three';
import { inkOver, inkStd } from './tele.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface Body {
  on: boolean; t: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; grav: number;
  rx: number; ry: number; rz: number; spin: number; sx: number; sy: number; sz: number; /** mọc lên rồi thụt xuống */ grow: boolean;
  /** quay đầu theo vận tốc */ aim: boolean;
  /** tinh thể băng: màu mỗi khối mang (độ nứt, ánh lúc mọc) */ ice: boolean;
}
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), dir = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color();

export class Solids {
  readonly mesh: THREE.InstancedMesh;
  private list: Body[];
  private next = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, cap: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < cap; i++) this.mesh.setColorAt(i, col.set(0xffffff));
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.list = Array.from({ length: cap }, () => ({ on: false, t: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 0, rx: 0, ry: 0, rz: 0, spin: 0, sx: 1, sy: 1, sz: 1, grow: false, aim: false, ice: false }));
  }
  /** Lấy một khối (ghi đè cái cũ nhất nếu đầy) rồi chỉnh trường trên đó. */
  spawn(x: number, y: number, z: number, life: number, color = 0xffffff): Body {
    const i = this.next++ % this.list.length, b = this.list[i];
    b.on = true; b.t = 0; b.life = life; b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = b.grav = b.rx = b.ry = b.rz = b.spin = 0; b.sx = b.sy = b.sz = 1; b.grow = b.aim = b.ice = false;
    this.colors[i] = color;
    return b;
  }
  private colors: number[] = [];
  update(dt: number): void {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i];
      if (!b.on) continue;
      b.t += dt;
      if (b.t >= b.life) { b.on = false; continue; }
      if (b.t < 0) continue;
      b.vy -= b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.grav && b.y < 0.06 && b.vy < 0) { b.y = 0.06; b.vy *= -0.35; b.vx *= 0.55; b.vz *= 0.55; b.spin *= 0.5; }
      b.rx += b.spin * dt; b.rz += b.spin * 0.7 * dt;
      const left = b.life - b.t;
      const k = b.grow ? Math.min(1, b.t / 0.14) : 1, out = Math.min(1, left / 0.25);
      if (b.aim) q.setFromUnitVectors(Z, dir.set(b.vx, b.vy, b.vz).normalize()); else q.setFromEuler(e.set(b.rx, b.ry, b.rz, 'YXZ'));
      // gai băng bật quá đà một chút rồi mới đứng
      const pop = b.grow ? k * (1 + 0.35 * Math.sin(k * Math.PI)) : out;
      s.set(b.sx * out, b.sy * pop * (b.grow ? out : 1), b.sz * out);
      if (b.ice) {
        // bật lên trong 0,1 giây, đứng nguyên tới lúc vỡ
        const u = Math.min(1, b.t / 0.1), up = u * (1 + 0.5 * Math.sin(u * Math.PI));
        // sau 0,22 giây thụt còn cao tối đa 0,55 m và gầy đi, kẻo che quái
        const sink = Math.min(1, Math.max(0, (b.t - 0.22) / 0.08)), low = Math.min(1, 0.55 / b.sy), thin = Math.min(1, u * 2) * (1 - 0.3 * sink);
        s.set(b.sx * thin, b.sy * up * (1 - (1 - low) * sink), b.sz * thin);
        col.setRGB(Math.max(0, 1 - left / 0.3), Math.max(0, 1 - b.t / 0.18), 0);
      } else col.setHex(this.colors[i]);
      this.mesh.setMatrixAt(n, m.compose(p.set(b.x, b.y, b.z), q, s));
      this.mesh.setColorAt(n, col);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
  clear(): void { for (const b of this.list) b.on = false; this.mesh.count = 0; }
}

const paint = (g: THREE.BufferGeometry, c: number) => {
  const n = g.toNonIndexed(), a = new Float32Array(n.attributes.position.count * 3);
  col.set(c);
  for (let i = 0; i < a.length; i += 3) col.toArray(a, i);
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  n.deleteAttribute('uv');
  return n;
};
/** lăng trụ sáu cạnh vát nhọn; aB là toạ độ trọng tâm để kẻ sáng cạnh thật, không kẻ đường chéo */
function crystal(): THREE.BufferGeometry {
  const pos: number[] = [], bary: number[] = [];
  const ring = (i: number, r: number, y: number) => [Math.cos((i * Math.PI) / 3) * r, y, Math.sin((i * Math.PI) / 3) * r];
  const tri = (a: number[], b: number[], c: number[], hide: number) => {
    pos.push(...a, ...b, ...c);
    for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) bary.push(k === hide || k === v ? 1 : 0);
  };
  for (let i = 0; i < 6; i++) {
    const a = ring(i, 0.34, 0), b = ring(i + 1, 0.34, 0), c = ring(i, 0.5, 0.66), d = ring(i + 1, 0.5, 0.66), tip = [0.06, 1, 0];
    tri(a, c, b, 0); tri(b, c, d, 2); tri(c, tip, d, -1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(bary, 3));
  return g;
}
const ICE_VERT = /* glsl */ `
attribute vec3 aB;
varying vec3 vB, vW, vState; varying float vH;
void main(){
  vB = aB; vH = position.y; vState = instanceColor;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const ICE_FRAG = /* glsl */ `
varying vec3 vB, vW, vState; varying float vH;
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), v = normalize(cameraPosition - vW);
  float rim = pow(1. - abs(dot(n, v)), 2.), lit = max(dot(n, normalize(vec3(-.5, .65, .55))), 0.);
  vec3 c = mix(vec3(.002, .012, .09), vec3(.01, .16, .55), smoothstep(.05, .6, vH));
  c = mix(c, vec3(.45, .82, 1.1), smoothstep(.55, 1., vH));
  c *= .3 + 1.4 * lit * lit + .25 * lit;
  c += vec3(.1, .45, .8) * rim;
  float edge = 1. - smoothstep(.01, .05, min(vB.x, min(vB.y, vB.z)));
  c = mix(c, vec3(.75, 1.05, 1.3), edge * (.05 + .65 * vH * vH));
  if (vState.x > 0.) c = mix(c, vec3(1.5, 1.7, 1.9), step(abs(n3(vW * 6.) - .5), .07 * vState.x));
  c += vec3(.35, .6, .8) * vState.y * vState.y;
  gl_FragColor = vec4(c, 1.);
}`;

export function makeSolids() {
  const arrow = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.028, 0.028, 0.8, 5).rotateX(Math.PI / 2), 0x8a5a34),
    paint(new THREE.ConeGeometry(0.085, 0.24, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), 0xdfe6f2),
    paint(new THREE.BoxGeometry(0.19, 0.012, 0.22).translate(0, 0, -0.34), 0xf4efe2),
    paint(new THREE.BoxGeometry(0.012, 0.19, 0.22).translate(0, 0, -0.34), 0xd8574a),
  ]);
  return {
    spikes: new Solids(crystal(), inkOver(new THREE.ShaderMaterial({ vertexShader: ICE_VERT, fragmentShader: ICE_FRAG }), 'vW'), 96),
    shards: new Solids(new THREE.TetrahedronGeometry(1), inkStd(new THREE.MeshStandardMaterial({ roughness: 0.25, flatShading: true, emissive: 0x333333 })), 160),
    rocks: new Solids(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x4a2a22, emissive: 0xff5a10, emissiveIntensity: 1.1, flatShading: true }), 12),
    arrows: new Solids(arrow, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x2a2418 }), 96),
  };
}
