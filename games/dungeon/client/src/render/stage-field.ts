// Bản đồ sáng nhìn từ trên: r = phòng đã vào hay chưa (làm sáng dần), g = tối chân tường và chân đồ.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import type { FloorData } from '../../../shared/types.ts';
import { U } from './cutaway.ts';

const CELL = 0.5, DARK = 0.2, HALL = 0.8;

export class Field {
  private tex: THREE.DataTexture;
  private data: Uint8Array;
  private a: Int16Array;
  private b: Int16Array;
  private level: number[];
  private target: number[];
  private dirty = true;
  constructor(f: FloorData) {
    const { x0, z0, x1, z1 } = f.bounds, w = Math.ceil((x1 - x0) / CELL), h = Math.ceil((z1 - z0) / CELL);
    this.data = new Uint8Array(w * h * 4);
    this.a = new Int16Array(w * h).fill(-1); this.b = new Int16Array(w * h).fill(-1);
    this.level = f.rooms.map(() => DARK); this.target = [...this.level];
    f.rooms.forEach((r) => {
      const octagon = r.kind === 'boss', cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, cut = (r.x1 - r.x0) / 2 + (r.z1 - r.z0) / 2 - 7;
      for (let j = Math.max(0, Math.floor((r.z0 - 1.1 - z0) / CELL)); j < Math.min(h, Math.ceil((r.z1 + 1.1 - z0) / CELL)); j++)
        for (let i = Math.max(0, Math.floor((r.x0 - 1.1 - x0) / CELL)); i < Math.min(w, Math.ceil((r.x1 + 1.1 - x0) / CELL)); i++) {
          if (octagon && Math.abs(x0 + (i + 0.5) * CELL - cx) + Math.abs(z0 + (j + 0.5) * CELL - cz) > cut + 1.5) continue;
          const k = j * w + i;
          if (this.a[k] < 0) this.a[k] = r.id; else this.b[k] = r.id;
        }
    });
    for (const s of f.solids) {
      if (s.obj !== undefined && (s.low || f.objs[s.obj]?.kind === 'door')) continue;
      const reach = s.low ? 0.8 : 1.7, max = s.low ? 200 : 255, a = (s.r * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
      const ext = Math.hypot(s.hx, s.hz) + reach;
      for (let j = Math.max(0, Math.floor((s.z - ext - z0) / CELL)); j < Math.min(h, Math.ceil((s.z + ext - z0) / CELL)); j++)
        for (let i = Math.max(0, Math.floor((s.x - ext - x0) / CELL)); i < Math.min(w, Math.ceil((s.x + ext - x0) / CELL)); i++) {
          const rx = x0 + (i + 0.5) * CELL - s.x, rz = z0 + (j + 0.5) * CELL - s.z;
          const d = Math.hypot(Math.max(0, Math.abs(rx * c - rz * sn) - s.hx), Math.max(0, Math.abs(rx * sn + rz * c) - s.hz));
          const k = (j * w + i) * 4 + 1, v = max * Math.max(0, 1 - d / reach);
          if (v > this.data[k]) this.data[k] = v;
        }
    }
    this.tex = new THREE.DataTexture(this.data, w, h);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    U.field.value = this.tex;
    U.fieldBox.value.set(x0, z0, 1 / (w * CELL), 1 / (h * CELL));
    this.write();
  }
  reveal(room: number, snap: boolean): void {
    if (room < 0 || room >= this.target.length) return;
    this.target[room] = 1;
    if (snap) this.level[room] = 1;
    this.dirty = true;
  }
  private write(): void {
    for (let k = 0; k < this.a.length; k++) {
      const a = this.a[k], b = this.b[k];
      const v = a < 0 ? HALL : b < 0 ? this.level[a] : Math.max(this.level[a], this.level[b]);
      this.data[k * 4] = v * 255;
    }
    this.tex.needsUpdate = true;
  }
  update(dt: number): void {
    if (!this.dirty) return;
    let moving = false;
    for (let i = 0; i < this.level.length; i++) {
      const d = this.target[i] - this.level[i];
      if (Math.abs(d) < 0.01) this.level[i] = this.target[i];
      else { this.level[i] += d * damp(4, dt); moving = true; }
    }
    this.write();
    this.dirty = moving;
  }
  /** Tầng mới dựng xong rồi tầng cũ mới bị bỏ: chỉ gỡ khi bản đồ đang dùng còn là của mình. */
  dispose(): void { this.tex.dispose(); if (U.field.value === this.tex) U.field.value = null; }
}
