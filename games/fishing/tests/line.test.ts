import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DECKS, ISLE_IDS, onDeck, setIsle } from '../src/sim/island.ts';
import { dockEdge, FishLine } from '../src/rig/line.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
afterEach(() => setIsle('bay'));

describe('dây câu và sàn cầu', () => {
  it('đứng lùi trên cầu, cá ở sát mép: dây vắt qua gỗ chứ không xuyên sàn, ở mọi đảo và mọi hướng', () => {
    const line = new FishLine();
    for (const id of ISLE_IDS) {
      setIsle(id); const k = DECKS[1], cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2; let bent = 0;
      for (let a = 0; a < 48; a++) {
        const th = (a / 48) * Math.PI * 2, b = V(cx + Math.sin(th) * 6.5, 0, cz - Math.cos(th) * 6.5);
        if (onDeck(b.x, b.z)) continue; // cá không bao giờ ở dưới gầm cầu
        line.lay(V(cx, 2.3, cz), b, 0.3); if (line.bent) bent++;
        expect(line.points[0].distanceTo(V(cx, 2.3, cz))).toBeLessThan(1e-6); expect(line.points[24].distanceTo(b)).toBeLessThan(1e-6);
        for (let i = 0; i < 24; i++) for (const u of [0, 0.5]) { // cả điểm lẫn giữa hai điểm
          const p = line.points[i].clone().lerp(line.points[i + 1], u);
          if (DECKS.some((d) => p.x > d.x0 && p.x < d.x1 && p.z > d.z0 && p.z < d.z1)) expect(p.y).toBeGreaterThan(k.y);
        }
      }
      expect(bent).toBeGreaterThan(0);
    }
  });
  it('dây cao hơn mép thì thẳng, và chỗ chạm đầu tiên không làm dây giật', () => {
    const k = DECKS[1], a = V(0, 2.5, k.z0 + 0.5), c = V(0, 0, 0); let prev = false;
    for (let z = k.z0 - 20; z < k.z0 - 0.3; z += 0.02) {
      const b = V(0, 0, z), hit = dockEdge(a, b, c) > 0;
      if (hit && !prev) expect(Math.abs(c.y - THREE.MathUtils.lerp(a.y, b.y, (c.z - a.z) / (b.z - a.z)))).toBeLessThan(0.02);
      if (z < k.z0 - 5) expect(hit).toBe(false);
      prev = hit;
    }
    expect(prev).toBe(true);
  });
});
