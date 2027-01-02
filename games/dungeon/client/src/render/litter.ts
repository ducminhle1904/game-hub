// Kiệu hoa: thân, đèn bốn góc, hai cánh rèm, chóp đuôi cọp, lễ vật. Hội Cầu Đêm đặt nó đứng yên ở cuối tầng, Đèo Rước Dâu cho nó đi.
import * as THREE from 'three';
import { glow, MAT } from './materials.ts';

const LAMP = glow(0xffb050, 1.7);
export class Litter {
  readonly root = new THREE.Group(); readonly curtains: THREE.Mesh[] = []; readonly tail: THREE.Mesh; readonly lamps: THREE.Mesh;
  constructor(pass: Map<string, THREE.BufferGeometry>) {
    const add = (name: string, mat: THREE.Material, solid = true) => { const m = new THREE.Mesh(pass.get(name), mat); m.castShadow = m.receiveShadow = solid; this.root.add(m); return m; };
    add('kieu', MAT.solid); this.lamps = add('kieu_glow', LAMP, false);
    for (const s of [1, -1]) { const c = add('kieu_curtain', MAT.solid); c.position.set(s * 0.86, 2, 0.96); c.userData.s = s; this.curtains.push(c); }
    this.tail = add('kieu_tail', MAT.solid); this.tail.visible = false;
  }
  /** open: 0 rèm khép, 1 vén hết; sway: độ lay của rèm; tail: có chóp đuôi thò ra không */
  pose(t: number, open: number, tail: boolean, sway = Math.sin(t * 1.3) * 0.015): void {
    for (const c of this.curtains) { c.scale.x = c.userData.s * (1 - open * 0.78); c.rotation.z = sway * c.userData.s; }
    this.tail.visible = tail; this.tail.rotation.y = Math.sin(t * 1.7) * 0.12;
  }
}
