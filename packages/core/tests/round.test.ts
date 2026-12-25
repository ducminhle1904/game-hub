// Làm tròn viền: không hở mép, đúng ngân sách, giữ cạnh sắc, không phồng, không hàn nhầm vật nhỏ.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { round } from '../src/render/round.ts';

/** số cạnh (theo vị trí) không được đúng hai mặt dùng chung */
function open(g: THREE.BufferGeometry, step: number): number {
  const p = g.getAttribute('position'), edges = new Map<string, number>();
  const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v / step)).join();
  for (let f = 0; f < p.count; f += 3) for (let c = 0; c < 3; c++) {
    const e = [key(f + c), key(f + ((c + 1) % 3))].sort().join('|');
    edges.set(e, (edges.get(e) ?? 0) + 1);
  }
  return [...edges.values()].filter((n) => n !== 2).length;
}
const tris = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;

describe('round', () => {
  it('tròn thêm trong ngân sách, kín, phồng không quá 3%, kể cả vật cỡ 1 cm', () => {
    for (const r of [1, 0.005]) {
      const src = new THREE.IcosahedronGeometry(r, 1), g = round(src, { budget: 200 });
      expect(tris(g)).toBeGreaterThan(tris(src));
      expect(tris(g) - tris(src)).toBeLessThanOrEqual(200);
      expect(open(g, r * 1e-4)).toBe(0);
      const p = g.getAttribute('position'), v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) expect(v.fromBufferAttribute(p, i).length()).toBeLessThanOrEqual(r + 2 * r * 0.03);
    }
  });
  it('cạnh gập giữ thẳng', () => {
    const src = new THREE.BoxGeometry(1, 1, 1);
    expect(tris(round(src, { budget: 1000 }))).toBe(12);
  });
  it('nội suy trọng số xương theo chỉ số, không trung bình chỉ số', () => {
    const src = new THREE.IcosahedronGeometry(1, 0), n = src.getAttribute('position').count;
    const bone = Array.from({ length: n }, (_, i) => [i % 2 ? 7 : 3, 0, 0, 0]).flat();
    src.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4));
    src.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
    const g = round(src, { budget: 100 }), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i++) {
      for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > 0) expect([3, 7]).toContain(si.getComponent(i, c));
      expect(sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i)).toBeCloseTo(1);
    }
  });
});
