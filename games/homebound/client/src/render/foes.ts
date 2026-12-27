// Quái Gai: cả đàn là một InstancedMesh (dáng nghỉ của foe_spiky), chuyển động phóng đại bằng code.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { clamp } from '@hub/core/math.ts';
import { FOE } from '../../../shared/config.ts';
import type { SnapFoe } from '../../../shared/types.ts';
import { bend } from './bend.ts';
import { block, solid } from './materials.ts';
import { wrap } from './crew.ts';
import { Drape, patchGrid, type Height } from './drape.ts';

const MAX = 10, BITS = 96, BURST = 0.22;
const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

interface Slot { id: number; yaw: number; t: number; st: number; since: number; flash: number; hop: number; x: number; z: number; seen: number; burst: boolean }

/** Đóng băng dáng nghỉ thành một hình, kèm aSpike (hướng gai dựng) và aEye. */
function bakeFoe(scene: THREE.Object3D): THREE.BufferGeometry {
  scene.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh) meshes.push(o); });
  const eyes = meshes.reduce((a, b) => (a.geometry.attributes.position.count < b.geometry.attributes.position.count ? a : b));
  const pos: number[] = [], nor: number[] = [], col: number[] = [], spike: number[] = [], eye: number[] = [], idx: number[] = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const m of meshes) {
    const g = m.geometry, base = pos.length / 3, N = g.attributes.normal, c = g.attributes.color;
    nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < g.attributes.position.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      // gai là phần xám nhô khỏi thân; thân xanh lá
      const out = m !== eyes && c.getZ(i) > c.getY(i);
      S.copy(v).sub(P.set(0, 0.45, 0));
      const far = out ? clamp((S.length() - 0.4) * 3, 0, 1) : 0;
      S.normalize().multiplyScalar(far);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); spike.push(S.x, S.y, S.z); eye.push(m === eyes ? 1 : 0);
      // màu gốc tối quá, nhìn từ 12 m chìm vào đất
      const k = out ? 1.5 : m === eyes ? 2.4 : 2.1;
      col.push(c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    for (let i = 0; i < g.index!.count; i++) idx.push(base + g.index!.getX(i));
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aSpike', spike, 3], ['aEye', eye, 1]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
  out.setIndex(idx);
  return out;
}

export class Foes {
  readonly root = new THREE.Group();
  private mesh!: THREE.InstancedMesh;
  /** mỗi con: độ báo đòn, chớp trắng */
  private readonly fx = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
  private readonly warn: Drape;
  private readonly shade: Drape;
  private readonly bits: THREE.InstancedMesh;
  private readonly bit = Array.from({ length: BITS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, s: 1 }));
  private nextBit = 0; private stamp = 0;
  private readonly slots: Slot[] = Array.from({ length: MAX }, () => ({ id: 0, yaw: 0, t: 0, st: 0, since: 0, flash: 0, hop: 0, x: 0, z: 0, seen: 0, burst: false }));

  constructor() {
    // vòng quanh chân và mũi tên chỉ hướng lao, dài đúng quãng lao
    const reach = FOE.lunge * FOE.lungeSpeed;
    // ô lưới cỡ 0,3 m trở xuống để ôm được sườn dốc
    const shape = patchGrid(28, 1, (u, v) => [Math.cos(u * Math.PI * 2) * (0.72 + 0.2 * v), Math.sin(u * Math.PI * 2) * (0.72 + 0.2 * v)]);
    patchGrid(2, 8, (u, v) => [(u - 0.5) * 0.44, 0.95 + (reach - 0.95) * v], shape.xz, shape.idx);
    patchGrid(4, 3, (u, v) => [(u - 0.5) * 1.2 * (1 - v), reach + 0.8 * v], shape.xz, shape.idx);
    this.warn = new Drape(shape, MAX, { opacity: 0.82, toneMapped: false });
    this.shade = new Drape(patchGrid(12, 2, (u, v) => [Math.cos(u * Math.PI * 2) * 0.6 * v, -Math.sin(u * Math.PI * 2) * 0.6 * v]), MAX, { color: 0x160c28, opacity: 0.4 });
    this.bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.11), bend(new THREE.MeshBasicMaterial({ toneMapped: false })), BITS);
    this.bits.setColorAt(0, C.set(0x8dff6a)); this.bits.frustumCulled = false;
    this.root.add(this.warn.mesh, this.shade.mesh, this.bits);
  }

  ground(h: Height): void { this.warn.height = this.shade.height = h; }

  async load(): Promise<void> {
    const gltf = await loadGltf('/models/homebound/foe_spiky.glb').catch(() => null);
    const geo = gltf ? bakeFoe(gltf.scene) : block(1, 1.1, 0x3a7a3a);
    if (!gltf) for (const [n, s] of [['aSpike', 3], ['aEye', 1]] as const) geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * s), s));
    geo.setAttribute('aFx', this.fx);
    this.fx.setUsage(THREE.DynamicDrawUsage);
    const mat = solid({ roughness: 0.6 }), inner = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.onBeforeCompile = (s, r) => {
      inner.call(mat, s, r);
      s.vertexShader = `attribute vec3 aSpike; attribute float aEye; attribute vec2 aFx; varying vec4 vFoe;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
transformed += aSpike * aFx.x * .3;
vFoe = vec4(aFx, aEye, position.y);`)}`;
      s.fragmentShader = `varying vec4 vFoe;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float band = 1. - smoothstep(.05, .13, abs(vFoe.w - .3));
  totalEmissiveRadiance += vec3(3.2, .55, .08) * vFoe.x * max(band, vFoe.z) + vec3(.5, .08, .02) * vFoe.x + vec3(2.2) * vFoe.y + vec3(.14, .1, .02) * vFoe.z; }`)}`;
    };
    mat.customProgramCacheKey = () => `${key}|spiky`;
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.root.add(this.mesh);
    this.clear();
  }
  clear(): void {
    for (const s of this.slots) s.id = 0;
    for (const b of this.bit) b.t = 0;
    for (let i = 0; i < MAX; i++) { this.mesh?.setMatrixAt(i, ZERO); this.warn.hide(i); this.shade.hide(i); }
    this.warn.show(0); this.shade.show(0);
    for (let i = 0; i < BITS; i++) this.bits.setMatrixAt(i, ZERO);
    for (const m of [this.mesh, this.bits]) if (m) m.instanceMatrix.needsUpdate = true;
  }
  hit(id: number): void { for (const s of this.slots) if (s.id === id) s.flash = 1; }

  private burst(x: number, y: number, z: number): void {
    for (let i = 0; i < 24; i++) {
      const b = this.bit[this.nextBit], a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 3;
      b.p.set(x, y + 0.6, z); b.v.set(Math.cos(a) * r, 2 + Math.random() * 3.5, Math.sin(a) * r); b.t = 0.8; b.s = 0.6 + Math.random();
      // hai phần ba là mảnh lá, còn lại là hạt sáng
      this.bits.setColorAt(this.nextBit, i % 3 ? C.set(i % 2 ? 0x4fae3e : 0x8ed05a) : C.setRGB(3, 2.6, 1.2));
      this.nextBit = (this.nextBit + 1) % BITS;
    }
    this.bits.instanceColor!.needsUpdate = true;
  }

  update(foes: readonly SnapFoe[], dt: number): void {
    if (!this.mesh) return;
    const stamp = ++this.stamp;
    for (const f of foes) {
      let i = -1, free = -1;
      for (let k = 0; k < MAX; k++) { if (this.slots[k].id === f.id) i = k; else if (!this.slots[k].id && free < 0) free = k; }
      const born = i < 0;
      if (born) i = free;
      if (i < 0) continue;
      const s = this.slots[i];
      if (born) { s.id = f.id; s.yaw = f.yaw; s.t = f.id * 0.37; s.st = f.st; s.since = 0; s.flash = 0; s.hop = f.id; s.x = f.x; s.z = f.z; s.burst = f.st === 5; }
      if (s.st !== f.st) { s.st = f.st; s.since = 0; if (f.st === 4) s.flash = 1; }
      s.seen = stamp; s.t += dt; s.since += dt; s.flash = Math.max(0, s.flash - dt * 6);
      s.yaw = wrap(s.yaw + wrap(f.yaw - s.yaw) * Math.min(1, 14 * dt));
      s.hop += Math.hypot(f.x - s.x, f.z - s.z) * 1.9; s.x = f.x; s.z = f.z;
      let sx = 1, sy = 1, sz = 1, y = 0, tilt = 0, tele = 0, shake = 0;
      if (f.st === 0) { sy = 1 + Math.sin(s.t * 3) * 0.05; sx = sz = 1 - Math.sin(s.t * 3) * 0.03; }
      else if (f.st === 1) { const h = Math.abs(Math.sin(s.hop)); y = h * 0.3; sy = 0.82 + h * 0.3; sx = sz = 1.12 - h * 0.18; tilt = 0.12; }
      else if (f.st === 2) {
        const k = clamp(s.since / FOE.tele, 0, 1), e = Math.min(1, k * 2.2);
        sy = 1 - 0.38 * e; sx = sz = 1 + 0.3 * e; tele = 0.25 + 0.75 * k; shake = 0.04 * k; tilt = -0.08;
      } else if (f.st === 3) { sz = 1.55; sx = 0.82; sy = 0.82; y = 0.25 * Math.sin(Math.PI * clamp(s.since / FOE.lunge, 0, 1)); tilt = 0.25; tele = 0.7; }
      else if (f.st === 4) { tilt = -0.55 * (1 - clamp(s.since / FOE.stagger, 0, 1) * 0.6); sy = 0.9; }
      else {
        const k = clamp(s.since / BURST, 0, 1);
        sx = sy = sz = 1 + 0.55 * k; tele = 0; s.flash = k;
        if (k >= 1 && !s.burst) { s.burst = true; this.burst(f.x, f.y, f.z); }
        if (s.burst) sx = sy = sz = 0;
      }
      P.set(f.x + Math.sin(s.t * 70) * shake, f.y + y, f.z);
      this.mesh.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(tilt, s.yaw, 0, 'YXZ')), S.set(sx, sy, sz)));
      this.fx.setXY(i, tele, s.flash);
      const gone = f.st === 5 && s.burst;
      if (gone) this.shade.hide(i); else this.shade.place(i, f.x, f.y, f.z, s.yaw, sx, sz);
      if (f.st === 2) {
        const k = clamp(s.since / FOE.tele, 0, 1);
        const grow = 0.85 + 0.15 * Math.min(1, k * 3);
        this.warn.place(i, f.x, f.y, f.z, f.yaw, grow, grow);
        this.warn.tint(i, C.set(0xffa12a).lerp(COL, k));
      } else this.warn.hide(i);
    }
    for (let i = 0; i < MAX; i++) {
      const s = this.slots[i];
      if (!s.id || s.seen === stamp) continue;
      s.id = 0; this.mesh.setMatrixAt(i, ZERO); this.warn.hide(i); this.shade.hide(i);
    }
    for (let i = 0; i < BITS; i++) {
      const b = this.bit[i];
      if (b.t <= 0) continue;
      b.t -= dt; b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt);
      this.bits.setMatrixAt(i, b.t <= 0 ? ZERO : M.compose(b.p, Q.setFromEuler(E.set(b.t * 9, b.t * 7, 0)), S.setScalar(b.s * Math.min(1, b.t * 2.5))));
    }
    // chỉ vẽ tới ô cuối đang dùng
    let top = 0;
    for (let i = 0; i < MAX; i++) if (this.slots[i].id) top = i + 1;
    this.mesh.count = top;
    this.warn.show(top); this.shade.show(top);
    this.bits.visible = this.bit.some((b) => b.t > -0.1);
    this.mesh.instanceMatrix.needsUpdate = this.bits.instanceMatrix.needsUpdate = true;
    this.fx.needsUpdate = true;
  }
}
const COL = new THREE.Color(0xff1e12);
