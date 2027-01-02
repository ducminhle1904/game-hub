// Pháp tuyến nghiêng về mặt lớn: sai thì mặt phẳng lớn bị loang sáng như méo, hoặc cạnh vuông bị xoá.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { soften } from '../src/render/geometry.ts';

/** mọi pháp tuyến tại các đỉnh thoả điều kiện */
const normals = (g: THREE.BufferGeometry, when: (p: THREE.Vector3) => boolean) => {
  const p = g.attributes.position, n = g.attributes.normal, out: THREE.Vector3[] = [];
  for (let i = 0; i < p.count; i++) if (when(new THREE.Vector3().fromBufferAttribute(p, i))) out.push(new THREE.Vector3().fromBufferAttribute(n, i));
  return out;
};
const plate = () => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1, -1), new THREE.Vector2(1, -1), new THREE.Vector2(1, 1), new THREE.Vector2(-1, 1)]), { depth: 1, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });

it('tấm vát mép: mặt lớn vẫn phẳng, mép vát ngả dần sang mặt bên', () => {
  const g = soften(plate()), up = new THREE.Vector3(0, 0, 1), top = normals(g, (p) => p.z > 1.049), side = normals(g, (p) => p.z > 0.99 && p.z < 1.01);
  for (const n of top) expect(n.angleTo(up)).toBeLessThan(0.06);
  for (const n of side) expect(Math.abs(n.z)).toBeLessThan(0.06);
  expect(top.length * side.length).toBeGreaterThan(0);
});
it('hộp vuông giữ nguyên cạnh sắc, hình đưa vào không bị sửa', () => {
  const box = new THREE.BoxGeometry(1, 2, 3), before = [...box.attributes.normal.array];
  for (const n of normals(soften(box), () => true)) expect(Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z))).toBeCloseTo(1, 5);
  expect([...box.attributes.normal.array]).toEqual(before);
});
