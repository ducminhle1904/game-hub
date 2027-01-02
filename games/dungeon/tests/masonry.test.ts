import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { floorMask, layout, masonry, pave } from '../client/src/render/masonry.ts';
import { stonePixels } from '../client/src/render/stone.ts';
import { buildFloor } from '../shared/floors/index.ts';

const floor = buildFloor(1, 7, 4, 1).floor;

describe('sàn lát phiến', () => {
  it('phủ kín mặt nạ, không chồng nhau', () => {
    const mask = floorMask(floor), seen = new Set<string>();
    for (const s of layout(mask, 3)) for (let i = s.x * 2; i < (s.x + s.w) * 2; i++) for (let j = s.z * 2; j < (s.z + s.d) * 2; j++) {
      const k = `${i},${j}`;
      expect(mask.has(k) && !seen.has(k)).toBe(true);
      seen.add(k);
    }
    expect(seen.size).toBe(mask.size);
  });
  it('không điểm nào cao quá 0,015 m, cùng hạt ra cùng hình', () => {
    const a = pave(floor, 3), b = pave(floor, 3);
    for (const g of a) { g.computeBoundingBox(); expect(g.boundingBox!.max.y).toBeLessThanOrEqual(0.015 + 1e-6); }
    expect(a.map((g) => [...g.attributes.position.array])).toEqual(b.map((g) => [...g.attributes.position.array]));
    const tris = a.reduce((s, g) => s + g.index!.count / 3, 0), slabs = layout(floorMask(floor), 3).length, cells = floorMask(floor).size;
    expect((tris - cells * 2) / slabs).toBeLessThan(35);
  });
});

describe('tường xếp đá', () => {
  it('không tràn vào lỗ cửa sổ, không nhô quá z 0,33', () => {
    // vữa hai mặt quanh lỗ x −0,7..0,7, y 1,2..2,7
    const wall = new THREE.Shape([new THREE.Vector2(-2, 0.5), new THREE.Vector2(2, 0.5), new THREE.Vector2(2, 3.2), new THREE.Vector2(-2, 3.2)]);
    wall.holes.push(new THREE.Path([new THREE.Vector2(-0.7, 1.2), new THREE.Vector2(-0.7, 2.7), new THREE.Vector2(0.7, 2.7), new THREE.Vector2(0.7, 1.2)]));
    const front = new THREE.ShapeGeometry(wall).translate(0, 0, 0.25), { stones } = masonry(front, 4);
    expect(stones).toHaveLength(4);
    for (const g of stones) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        expect(Math.abs(p.getZ(i))).toBeLessThanOrEqual(0.33 + 1e-6);
        expect(p.getX(i) > -0.69 && p.getX(i) < 0.69 && p.getY(i) > 1.21 && p.getY(i) < 2.69).toBe(false);
      }
    }
  });
});

describe('ảnh vân đá', () => {
  it('lặp liền mép: chỗ nối hai ô ảnh không gắt hơn bên trong', () => {
    const d = stonePixels(), S = Math.sqrt(d.length / 4), at = (x: number, y: number) => d[((y % S) * S + (x % S)) * 4];
    const step = (x: number) => { let s = 0; for (let y = 0; y < S; y++) s += Math.abs(at(x, y) - at(x + 1, y)) + Math.abs(at(y, x) - at(y, x + 1)); return s / S; };
    const inside = Array.from({ length: 20 }, (_, i) => step(7 + i * 25));
    expect(step(S - 1)).toBeLessThan(Math.max(...inside) * 1.3);
  });
});
