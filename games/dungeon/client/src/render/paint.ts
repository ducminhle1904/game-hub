// Tô một màu vào đỉnh của khối dựng bằng code, để gộp nhiều khối thành một lưới.
import * as THREE from 'three';

const col = new THREE.Color();
export const paint = (g: THREE.BufferGeometry, c: number): THREE.BufferGeometry => {
  const n = g.index ? g.toNonIndexed() : g, a = new Float32Array(n.attributes.position.count * 3);
  col.set(c);
  for (let i = 0; i < a.length; i += 3) col.toArray(a, i);
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  n.deleteAttribute('uv');
  return n;
};
