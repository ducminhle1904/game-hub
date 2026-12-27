import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Actors } from '../client/src/render/actors.ts';
import { filterShake, IsoRig } from '../client/src/render/gfx.ts';
import { contactSpeed } from '../client/src/render/rigs.ts';
import { SeerGrid } from '../client/src/render/stage-grid.ts';

// core gắn nghe sự kiện trang ngay lúc import
vi.hoisted(() => { const g = globalThis as Record<string, unknown>; g.addEventListener ??= () => {}; g.screen ??= {}; g.document ??= { addEventListener: () => {} }; });

describe('phần hình', () => {
  it('sải chân chỉ đo lúc bàn chân sát đất, khung đang nhấc không kéo số xuống', () => {
    // 10 khung chạm đất lùi 3 m/s, 30 khung nhấc chân lùi chậm 0,5 m/s
    const foot: { y: number; z: number }[] = [];
    let z = 0;
    for (let i = 0; i < 40; i++) { foot.push({ y: i < 10 ? 0 : 0.3, z }); z -= (i < 9 ? 3 : 0.5) * 0.1; }
    expect(contactSpeed([foot], 0.1)).toBeCloseTo(3);
  });
  it('chông phòng tiên tri không bị cắt khi nhìn vào lưới, vẫn bị cắt khi ở phòng khác', () => {
    const grid = new SeerGrid({ kind: 'seer', x0: 40, z0: 40, nx: 4, nz: 5, size: 2, dir: 1 } as ConstructorParameters<typeof SeerGrid>[0]);
    const spikes = grid.root.children[2] as THREE.InstancedMesh;
    const sees = (x: number, z: number) => {
      const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
      cam.position.set(x, 20, z + 14); cam.lookAt(x, 0, z); cam.updateMatrixWorld();
      return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsObject(spikes);
    };
    expect([sees(44, 45), sees(-40, -40)]).toEqual([true, false]);
  });
  it('rung 0 thì camera đứng yên, rung 1 thì y như gọi thẳng, giảm chuyển động còn 30%', () => {
    const moved = (prefs: { shake: number; calm: boolean } | null, a: number) => {
      const rig = new IsoRig(), cam = new THREE.PerspectiveCamera(), at = { x: 0, z: 0 };
      rig.snap(at); rig.update(cam, at, 1 / 60);
      const rest = cam.position.clone();
      (prefs ? filterShake(rig, () => prefs) : rig).shake(a);
      let far = 0;
      for (let i = 0; i < 18; i++) { rig.update(cam, at, 1 / 60); far = Math.max(far, cam.position.distanceTo(rest)); }
      return far;
    };
    for (const a of [0.55, 0.15, 0.5]) {
      expect(moved({ shake: 0, calm: false }, a)).toBeLessThan(1e-9);
      expect(moved({ shake: 1, calm: false }, a)).toBeCloseTo(moved(null, a));
      expect(moved({ shake: 1, calm: true }, a)).toBeCloseTo(moved(null, a * 0.3));
    }
  });
  it('quái to bị đánh dồn chớp tối đa 2 lần một giây, quái thường vẫn chớp mỗi đòn', () => {
    const flashes = (scale: number) => {
      const fs = new Map<number, unknown>(), actors = Object.assign(Object.create(Actors.prototype) as object, { fs, ps: new Map(), snapF: new Map() }) as unknown as Actors, a = { def: { scale }, flash: 0, flashWait: 0, st: 0, busy: 1, x: 0, z: 0, kx: 0, kz: 0 };
      fs.set(1, a);
      let n = 0;
      // một giây, 8 đòn cách nhau 0,125 s
      for (let i = 0; i < 8; i++) {
        actors.event({ k: 'hit', id: 1, dmg: 12, by: 2, x: 1, z: 1 } as Parameters<Actors['event']>[0]);
        if (a.flash > 0) n++;
        expect(Math.hypot(a.kx, a.kz)).toBeGreaterThan(0);
        a.flash = 0; a.flashWait -= 0.125;
      }
      return n;
    };
    expect([flashes(2.5), flashes(1)]).toEqual([2, 8]);
  });
});
