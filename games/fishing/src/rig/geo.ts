// Tiện ích dựng hình: tô màu đỉnh + gộp mảnh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function paint(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const o = g.index ? g.toNonIndexed() : g;
  o.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = o.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  o.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return o;
}
/** gộp, giữ pháp tuyến sẵn của từng mảnh: khối tròn mượt, mảnh chạm nhau không bị hàn dính */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(parts)!;
}
const Y = new THREE.Vector3(0, 1, 0);
/** đốt trụ đầu tròn nối a → b */
export function bone(a: THREE.Vector3, b: THREE.Vector3, r: number, hex: number, cap = 3, radial = 10): THREE.BufferGeometry {
  const d = b.clone().sub(a), g = new THREE.CapsuleGeometry(r, d.length(), cap, radial);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, hex);
}
