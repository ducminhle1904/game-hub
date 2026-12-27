// Báo đòn của trùm không được nhấp nháy: màu phát sáng chỉ tăng theo warn, không phụ thuộc thời gian đã chơi.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Assets } from '../src/contracts.ts';
import type { GiantAction, GiantState } from '../shared/coop.ts';
import { warnFlash } from '../src/coop/boss.ts';
import { Squid } from '../src/coop/view-squid.ts';
import { Crab } from '../src/coop/view-crab.ts';
import { Narwhal } from '../src/coop/view-narwhal.ts';
import { Turtle } from '../src/coop/view-turtle.ts';

const assets = { solid: new THREE.MeshStandardMaterial(), prop: () => new THREE.BoxGeometry() } as unknown as Assets;
const BOSSES = [
  [Squid, ['lunge', 'dive', 'heave']], [Narwhal, ['lunge', 'dive', 'freeze']],
  [Crab, ['lunge', 'heave', 'heat']], [Turtle, ['dive', 'heave', 'turn']],
] as const;

describe('báo đòn của trùm', () => {
  it('cường độ đơn điệu theo warn', () => {
    for (let i = 1; i <= 100; i++) expect(warnFlash(i / 100, 0.7)).toBeGreaterThan(warnFlash((i - 1) / 100, 0.7));
  });
  it.each(BOSSES)('%o sáng dần, mọi đòn, mọi thời gian đã chơi', (Boss, acts) => {
    for (const action of acts as readonly GiantAction[]) {
      const at = (t0: number) => {
        const view = new Boss(assets), mat = (view as unknown as { mat: THREE.MeshStandardMaterial }).mat, out: number[] = [];
        // warn theo bậc 20 Hz của snapshot, vẽ 60 khung/giây
        for (let f = 0; f < 60; f++) {
          const g = { kind: 'squid', dir: 1, x: 0, y: 0, z: -38, h: 0, k: 1, hp: 1, phase: 1, action: 'roll', warn: { action, k: Math.floor(f / 3) / 20 }, target: 0, heave: 0, lines: [], left: 60 } as GiantState;
          view.update(1 / 60, t0 + f / 60, g, null, () => {});
          out.push(mat.emissive.r + mat.emissive.g + mat.emissive.b);
        }
        view.dispose();
        return out;
      };
      const base = at(0);
      for (let f = 1; f < base.length; f++) expect(base[f], `${action} khung ${f}`).toBeGreaterThanOrEqual(base[f - 1]);
      for (const t0 of [10, 60, 600]) expect(at(t0)).toEqual(base);
    }
  });
});
