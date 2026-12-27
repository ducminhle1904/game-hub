// Lưới câu đố nhìn hộ: phiến khắc hoa văn cổ, ô an toàn sáng xanh dịu, ô sai thì chông bật lên.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { damp } from '@hub/core/math.ts';
import { merge, paint, place } from '@hub/core/render/geometry.ts';
import type { Puzzle } from '../../../shared/types.ts';
import { glow, MAT } from './materials.ts';

type Seer = Extract<Puzzle, { kind: 'seer' }>;
let geos: { tile: THREE.BufferGeometry; rune: THREE.BufferGeometry; spikes: THREE.BufferGeometry } | null = null;
function shapes() {
  if (geos) return geos;
  const tile = merge([paint(new RoundedBoxGeometry(1.84, 0.12, 1.84, 2, 0.05), 0x6a6488), place(paint(new RoundedBoxGeometry(1.4, 0.04, 1.4, 1, 0.02), 0x534d70), 0, 0.06, 0)]);
  const ring = (r0: number, r1: number, seg: number) => { const g = new THREE.RingGeometry(r0, r1, seg); g.rotateX(-Math.PI / 2); return paint(g, 0xffffff); };
  const dot = (x: number, z: number) => place(ring(0, 0.07, 8), x, 0, z);
  const rune = merge([ring(0.46, 0.53, 4), ring(0.2, 0.25, 16), dot(0.55, 0.55), dot(-0.55, 0.55), dot(0.55, -0.55), dot(-0.55, -0.55)]);
  const spikes: THREE.BufferGeometry[] = [];
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) spikes.push(place(paint(new THREE.ConeGeometry(0.14, 0.95, 8), 0xc9cbe0), x * 0.5, 0.47, z * 0.5));
  return (geos = { tile, rune, spikes: merge(spikes) });
}
const OFF = new THREE.Color(0x4a4478), SAFE = new THREE.Color(0x3cf0c0).multiplyScalar(1.6), HIT = new THREE.Color(0xff4a3a).multiplyScalar(2);

export class SeerGrid {
  readonly root = new THREE.Group();
  private tiles: THREE.InstancedMesh;
  private runes: THREE.InstancedMesh;
  private spikes: THREE.InstancedMesh;
  private up: number[];
  private lit: number[];
  private on = new Set<number>();
  private pos: THREE.Vector3[] = [];
  constructor(p: Seer) {
    const g = shapes(), n = p.nx * p.nz;
    this.tiles = new THREE.InstancedMesh(g.tile, MAT.solid, n);
    this.runes = new THREE.InstancedMesh(g.rune, glow(0xffffff, 1), n);
    this.spikes = new THREE.InstancedMesh(g.spikes, MAT.metal, n);
    this.up = new Array(n).fill(0); this.lit = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      // ô i = hàng * nx + cột, hàng 0 ở phía lối vào
      const col = i % p.nx, row = Math.floor(i / p.nx);
      const v = new THREE.Vector3(p.x0 + (col + 0.5) * p.size, 0, p.z0 + ((p.dir === 1 ? row : p.nz - 1 - row) + 0.5) * p.size);
      this.pos.push(v);
      this.tiles.setMatrixAt(i, M.makeTranslation(v.x, 0, v.z));
      this.runes.setMatrixAt(i, M.makeTranslation(v.x, 0.09, v.z));
      this.runes.setColorAt(i, OFF);
      this.spikes.setMatrixAt(i, M.makeScale(0, 0, 0));
    }
    // chông bắt đầu cỡ 0 nên three tính ra khối bao rỗng rồi cắt mất: lấy khối bao của cả lưới, nới theo chiều cao chông
    this.tiles.computeBoundingSphere();
    this.spikes.boundingSphere = this.tiles.boundingSphere!.clone();
    this.spikes.boundingSphere.radius += 1;
    this.tiles.receiveShadow = true; this.spikes.castShadow = true;
    this.root.add(this.tiles, this.runes, this.spikes);
  }
  safe(tiles: number[] | null): void { this.on.clear(); for (const i of tiles ?? []) this.on.add(i); }
  spike(i: number): void { if (i >= 0 && i < this.up.length) this.up[i] = 1.1; }
  update(dt: number, t: number): void {
    let moved = false;
    for (let i = 0; i < this.up.length; i++) {
      this.lit[i] += ((this.on.has(i) ? 1 : 0) - this.lit[i]) * damp(8, dt);
      C.copy(OFF).lerp(SAFE, this.lit[i] * (0.85 + 0.15 * Math.sin(t * 4 + i)));
      if (this.up[i] > 0) {
        this.up[i] = Math.max(0, this.up[i] - dt);
        const left = this.up[i], h = Math.min(1, (1.1 - left) * 14, left * 4);
        const p = this.pos[i];
        this.spikes.setMatrixAt(i, left > 0 ? M.makeScale(1, Math.max(0.001, h), 1).setPosition(p.x, 0.05, p.z) : M.makeScale(0, 0, 0));
        C.lerp(HIT, Math.min(1, left));
        moved = true;
      }
      this.runes.setColorAt(i, C);
    }
    this.runes.instanceColor!.needsUpdate = true;
    if (moved) this.spikes.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.tiles.dispose(); this.runes.dispose(); this.spikes.dispose(); }
}
const M = new THREE.Matrix4(), C = new THREE.Color();

const BRIDGE = new THREE.MeshBasicMaterial({ color: 0x2ee6a0, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
type Veil = Extract<Puzzle, { kind: 'veil' }>;
/** Cầu ánh sáng trên vực tối: chỉ hiện những ô được thấy. */
export class VeilGrid {
  readonly root = new THREE.Group();
  private slabs: THREE.InstancedMesh;
  private orbs: THREE.InstancedMesh;
  private pos: { x: number; z: number }[] = [];
  private lit: number[];
  private on = new Set<number>();
  private warm = 3;
  constructor(p: Veil) {
    const n = p.nx * p.nz;
    this.slabs = new THREE.InstancedMesh(new RoundedBoxGeometry(p.size * 0.88, 0.1, p.size * 0.88, 2, 0.04), BRIDGE, n);
    this.orbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 1), glow(0x9affc8, 2.2), n);
    this.lit = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const col = i % p.nx, row = Math.floor(i / p.nx);
      this.pos.push({ x: p.x0 + (col + 0.5) * p.size, z: p.z0 + ((p.dir === 1 ? row : p.nz - 1 - row) + 0.5) * p.size });
    }
    this.slabs.frustumCulled = this.orbs.frustumCulled = false;
    this.root.add(this.slabs, this.orbs);
  }
  safe(tiles: number[] | null): void { this.on.clear(); for (const i of tiles ?? []) this.on.add(i); }
  update(dt: number, t: number): void {
    const warming = this.warm > 0 && this.warm--;
    for (let i = 0; i < this.lit.length; i++) {
      this.lit[i] += ((this.on.has(i) ? 1 : 0) - this.lit[i]) * damp(8, dt);
      const p = this.pos[i], k = warming ? 0.001 : this.lit[i] < 0.02 ? 0 : this.lit[i];
      this.slabs.setMatrixAt(i, M.makeScale(k, k, k).setPosition(p.x, -0.09, p.z));
      this.orbs.setMatrixAt(i, M.makeScale(k, k, k).setPosition(p.x, 0.28 + Math.sin(t * 2.5 + i) * 0.07, p.z));
    }
    this.slabs.instanceMatrix.needsUpdate = this.orbs.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.slabs.geometry.dispose(); this.orbs.geometry.dispose(); this.slabs.dispose(); this.orbs.dispose(); }
}
