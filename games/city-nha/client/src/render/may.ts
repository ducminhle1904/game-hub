// Phần cử động của công trình biểu tượng: vòng quay, cánh cối xay, buồng Cột Thang Trời. Chung kho với nhà nên không thêm lệnh vẽ.
import * as THREE from 'three';
import type { Marks } from '../build/landmarks.ts';
import type { NhaView, Dat } from './nha.ts';

/** cao trục bánh và cánh so với đáy, mét */ const HUB = 23.2, MILL = 10, CABS = 20, RIM = 20, TOP = 214;
/** `list`: chỗ đứng của từng công trình đang có, theo tên */
export function createMay(nha: NhaView, marks: Marks, list: ReadonlyMap<string, Dat>) {
  const O = new THREE.Object3D(), M = new THREE.Matrix4(), run: ((t: number) => void)[] = [], base = (d: Dat) => new THREE.Matrix4().makeRotationY(d.yaw).setPosition(d.x, d.y, d.z);
  const w = list.get('wheel'), a = list.get('mill'), l = list.get('ladder');
  if (w && marks.has('wheelRing')) { const B = base(w), ring = nha.them(marks.get('wheelRing')!), cab = Array.from({ length: CABS }, () => nha.them(marks.get('wheelCabin')!)); run.push((t) => { const s = t * 0.05; O.rotation.set(0, 0, s); O.position.set(0, HUB, 0); O.updateMatrix(); ring(M.multiplyMatrices(B, O.matrix)); cab.forEach((c, i) => { const q = s + (i / CABS) * Math.PI * 2; O.rotation.set(0, 0, Math.sin(t * 0.9 + i) * 0.03); O.position.set(Math.cos(q) * RIM, HUB + Math.sin(q) * RIM, 0); O.updateMatrix(); c(M.multiplyMatrices(B, O.matrix)); }); }); }
  if (a && marks.has('millArm')) { const B = base(a), arm = nha.them(marks.get('millArm')!); run.push((t) => { O.rotation.set(0, 0, -t * 0.55 - Math.sin(t * 0.21) * 0.6); O.position.set(0, MILL, 3.75); O.updateMatrix(); arm(M.multiplyMatrices(B, O.matrix)); }); }
  if (l && marks.has('ladderCar')) { const B = base(l), car = nha.them(marks.get('ladderCar')!); run.push((t) => { const u = (t / 90) % 1, k = u < 0.5 ? u * 2 : 2 - u * 2, s = k * k * (3 - 2 * k); O.rotation.set(0, t * 0.1, 0); O.position.set(0, 9.6 + (TOP - 9.6) * s, 0); O.updateMatrix(); car(M.multiplyMatrices(B, O.matrix)); }); }
  return { update(t: number): void { for (const f of run) f(t); } };
}
