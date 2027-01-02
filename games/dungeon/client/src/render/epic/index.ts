// Hình của bộ chiêu mới (Heracles, Medusa, Orpheus) và bốn phản ứng mới. `Fx` chỉ gọi đúng lớp này.
// Mỗi tướng một file, chỉ vẽ qua `FxPort`.
import * as THREE from 'three';
import type { GameEvent } from '../../../../shared/types.ts';
import type { FxCtx } from '../../contracts.ts';
import type { MomentName } from '../../feel.ts';
import { HeraclesFx } from './heracles.ts';
import { MedusaFx } from './medusa.ts';
import { OrpheusFx } from './orpheus.ts';
import { ReactsFx } from './reacts.ts';

/** vòng, dải, nón trên sàn: đặt `t = life` để bỏ sớm */
export interface Held { t: number; life: number }
/** Những gì lớp hình được dùng của `Fx`. */
export interface FxPort {
  puff(shape: number, x: number, y: number, z: number, n: number, spread: number, c0: number, c1: number, size: number, life: number, o?: { up?: number; out?: number; add?: boolean; a?: number; delay?: number; drag?: number }): void;
  sparks(x: number, y: number, z: number, n: number, speed: number, c0: number, c1: number, size?: number): void;
  mark(type: number, x: number, z: number, r0: number, r1: number, life: number, color: number, a?: number, add?: boolean, fade?: number, spin?: number): void;
  bolt(ax: number, ay: number, az: number, bx: number, by: number, bz: number, life: number, w: number, color?: number, jag?: number, forks?: number): void;
  after(s: number, fn: () => void): void;
  /** vệt chém cong */ slash(x: number, y: number, z: number, yaw: number, o: { r: number; arc: number; color: number; dur: number; flip?: 1 | -1 }): void;
  chips(x: number, y: number, z: number, n: number, speed: number, color: number, size: number): void;
  /** chỗ viên đạn `pid` đang bay, false = đã tắt */ shot(pid: number, out: THREE.Vector3): boolean;
  fire(name: MomentName, x: number, z: number, color?: number, k?: number): void;
  /** viền đúng bán kính r */ ring(x: number, z: number, r: number, color: number, life: number): Held;
  /** viền nón đúng tầm r, góc cả nón a (rad) */ cone(x: number, z: number, yaw: number, r: number, a: number, color: number, life: number): Held;
  /** viền dải dài l rộng w chạy từ (x,z) theo yaw */ strip(x: number, z: number, yaw: number, l: number, w: number, color: number, life: number): void;
}

export class Epic {
  readonly root = new THREE.Group();
  private parts: (HeraclesFx | MedusaFx | OrpheusFx | ReactsFx)[];
  constructor(fx: FxPort) {
    this.parts = [new HeraclesFx(fx), new MedusaFx(fx), new OrpheusFx(fx), new ReactsFx(fx)];
    for (const p of this.parts) this.root.add(p.root);
  }
  event(e: GameEvent, c: FxCtx): void { for (const p of this.parts) p.event(e, c); }
  update(dt: number, now: number, cam: THREE.PerspectiveCamera): void { for (const p of this.parts) p.update(dt, now, cam); }
  clear(): void { for (const p of this.parts) p.clear(); }
}
