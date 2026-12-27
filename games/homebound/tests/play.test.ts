import { describe, expect, it } from 'vitest';
import { BODY, CORE, DT, FOE } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import type { SnapCore, SnapFoe, SnapPlayer } from '../shared/types.ts';
import { newMove, World } from '../shared/world.ts';
import { aimAngles, aimPoint, bearing, modeFor, nightAt, predictUse, shotPath, stepPlanned, task } from '../client/src/play.ts';
import { bendPoint } from '../client/src/render/bend.ts';
import { flat, input } from './helpers.ts';

const core: SnapCore = { x: 30, y: 0, z: 0, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: 0 };
const player = (id: number, x: number, z: number, f = 0): SnapPlayer => ({ id, x, y: 0, z, yaw: 0, pit: 0, vx: 0, vz: 0, f, hp: 100, o2: 100, en: 100 });
const names = (id: number) => `bạn ${id}`;

describe('phần thuần của client', () => {
  it('điểm ngắm trùng với chỗ tâm màn hình trên thế giới cong, đạn tính từ nòng trúng đúng đó', () => {
    const w = new World(flat()), me = { x: 0, y: 0, z: 0 };
    const foe: SnapFoe = { id: 1, x: 0, y: 0, z: 30, yaw: 0, st: 0, hp: 1 };
    const eye = { x: 0, y: 2.5, z: -4 };
    // nhìn thẳng vào chỗ con quái HIỆN RA (đã uốn cong), không phải chỗ phẳng
    const seen = bendPoint({ x: 0, y: FOE.h / 2, z: 30 }, eye), l = Math.hypot(seen.y - eye.y, seen.z - eye.z);
    const at = aimPoint(w, eye, { x: 0, y: (seen.y - eye.y) / l, z: (seen.z - eye.z) / l }, 4, [foe]);
    expect(Math.hypot(at.x - foe.x, at.z - foe.z)).toBeLessThan(FOE.r + 0.05);
    const a = aimAngles(me, at), path = shotPath(w, me, a.yaw, a.pit, [foe]);
    expect(path.hit).toBe('foe');
    expect(Math.hypot(path.to.x - at.x, path.to.y - at.y, path.to.z - at.z)).toBeLessThan(0.1);
    expect(a.dist).toBeCloseTo(Math.hypot(at.z, at.y - BODY.muzzle), 2);
  });
  it('cầm, đỡ đầu kia, thả đổi cách đi ngay ở input sau cú bấm', () => {
    const at = { x: 29, y: 0, z: 0 };
    expect(predictUse(core, 1, at, false)).toBe('drag');
    expect(predictUse({ ...core, a: 2 }, 1, at, false)).toBe('duo');
    expect(predictUse({ ...core, a: 1 }, 1, at, false)).toBe('free');
    expect(predictUse(core, 1, at, true)).toBeNull();
    expect(predictUse(core, 1, { x: 30 - CORE.grab - 0.1, y: 0, z: 0 }, false)).toBeNull();
    expect(modeFor({ ...core, a: 1, b: 2 }, 2, false)).toBe('duo');
    expect(modeFor({ ...core, a: 1 }, 1, true)).toBe('down');
    const w = new World(flat()), plan = { opts: { mode: 'free' as const, px: 0, pz: 0 }, next: { q: 5, mode: 'drag' as const } };
    const speed = (q: number) => { const m = newMove({ x: 0, z: 0 }); for (let k = 0; k < 40; k++) stepPlanned(w, m, input(q, { mz: 1 }), plan); return m.vz / DT; };
    expect(speed(6)).toBeLessThan(speed(5) * 0.6);
  });
  it('câu việc tiếp theo theo tình hình, lời nhắc E đúng ngữ cảnh', () => {
    const me = player(1, 0, -3), start = { x: 30, z: 0 };
    expect(task(core, me, [me], names, start, false).goal).toContain('khoang rơi');
    expect(task(core, player(1, 29, 0), [me], names, start, false).prompt).toBe('Cầm lõi');
    expect(task({ ...core, a: 1 }, me, [me], names, start, false)).toMatchObject({ goal: 'Đưa lõi lò về trại', prompt: 'Thả lõi', to: { x: 0, z: 0 } });
    expect(task(core, me, [me, player(2, 1, -3, 8)], names, start, false)).toMatchObject({ goal: 'Cứu bạn 2', prompt: 'Giữ để kéo bạn 2 dậy', help: 2 });
    expect(task({ ...core, docked: 1 }, me, [me], names, start, false).to).toBeNull();
  });
  it('hướng đích và độ tối', () => {
    expect(bearing({ x: 0, z: 0 }, { x: -5, z: 0 }, 0)).toBeCloseTo(Math.PI / 2);
    expect(nightAt(0)).toBe(0.15);
    expect(nightAt(480)).toBeCloseTo(0.75);
    expect(nightAt(9999)).toBeCloseTo(0.75);
    expect(BTN.USE).toBe(16);
  });
});
