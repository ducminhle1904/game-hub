// Kỳ Lân Biển (Đảo Băng Tâm). Hình tạm.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import type { GiantState } from '../../shared/coop.ts';
import type { Assets } from '../contracts.ts';
import { waveY } from '../sim/island.ts';
import { BossFx, WARN_COLOR, type BossView, type Foam } from './boss.ts';

export class Narwhal implements BossView {
  readonly group = new THREE.Group();
  readonly anchor = new THREE.Vector3();
  private mat = new THREE.MeshStandardMaterial({ color: 0x8fb6d8, roughness: 0.6 });
  private body = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 16), this.mat);
  private fx = new BossFx();
  private sink = 0;
  constructor(_assets: Assets) { this.group.add(this.body, this.fx.group); }
  update(dt: number, t: number, g: GiantState, target: THREE.Vector3 | null, foam: Foam): void {
    const act = g.warn?.action ?? g.action, water = waveY(g.x, g.z, t);
    this.sink += ((g.action === 'dive' ? 3.6 : 0) - this.sink) * damp(3, dt);
    this.body.position.set(g.x, water + 0.6 - this.sink - (1 - g.k) * 4, g.z);
    this.mat.emissive.copy(WARN_COLOR[act]).multiplyScalar(g.warn ? 0.3 + g.warn.k * 0.5 : 0);
    this.anchor.set(g.x, Math.max(water + 0.15, this.body.position.y + 1), g.z + 2);
    this.fx.update(t, g, target, water, foam);
  }
  dispose(): void { this.body.geometry.dispose(); this.mat.dispose(); this.fx.dispose(); this.group.removeFromParent(); }
}
