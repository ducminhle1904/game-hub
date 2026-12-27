import { describe, expect, it } from 'vitest';
import { rng } from '@hub/core/math.ts';
import { BODY, CORE, DT, MOVE } from '../shared/config.ts';
import { buildMap } from '../shared/map.ts';
import { BTN } from '../shared/types.ts';
import { newMove, step, World } from '../shared/world.ts';
import { flat, input } from './helpers.ts';

const free = { mode: 'free' as const, px: 0, pz: 0 };

describe('bước đi', () => {
  it('cùng input ra cùng kết quả từng bit, kể cả nối tiếp từ bản gửi qua mạng, và không xuyên vật', () => {
    const map = buildMap(7), a = new World(map), b = new World(buildMap(7)), r = rng(3);
    const m = newMove({ x: 0, z: -3 });
    let n = newMove({ x: 0, z: -3 });
    const solids = map.solids.map((s) => ({ ...s, top: map.height(s.x, s.z) + s.h - 0.1 }));
    let yaw = 0, buttons = 0, gap = Infinity;
    for (let k = 0; k < 6000; k++) {
      if (k % 90 === 0) { yaw = r() * 6.28 - 3.14; buttons = (r() < 0.6 ? BTN.RUN : 0) | (r() < 0.3 ? BTN.JUMP : 0); }
      const i = input(k, { mx: Math.sin(yaw), mz: Math.cos(yaw), yaw, b: buttons });
      const y0 = m.y;
      step(a, m, i, free);
      step(b, n, i, free);
      expect(n).toEqual(m);
      n = JSON.parse(JSON.stringify(n));
      for (const s of solids) if (Math.max(y0, m.y) < s.top) gap = Math.min(gap, Math.hypot(m.x - s.x, m.z - s.z) - s.r - BODY.r);
    }
    expect(gap).toBeGreaterThan(-0.03);
  });
  it('đi thẳng đúng tốc độ: đi, chạy, ngắm, kéo lõi', () => {
    const w = new World(flat());
    const speed = (b: number, mode: 'free' | 'drag' = 'free') => {
      const m = newMove({ x: 0, z: 0 });
      for (let k = 0; k < 60; k++) step(w, m, input(k, { mz: 1, b }), { mode, px: 0, pz: 0 });
      const z = m.z;
      for (let k = 0; k < 60; k++) step(w, m, input(k, { mz: 1, b }), { mode, px: 0, pz: 0 });
      return m.z - z;
    };
    expect(speed(0)).toBeCloseTo(MOVE.walk, 2);
    expect(speed(BTN.RUN)).toBeCloseTo(MOVE.run, 2);
    expect(speed(BTN.AIM | BTN.RUN)).toBeCloseTo(MOVE.aim, 2);
    expect(speed(BTN.RUN, 'drag')).toBeCloseTo(MOVE.walk * CORE.drag, 2);
  });
  it('nhảy lên được thùng thấp rồi đứng trên đó, tia đạn bị vật và đất chặn', () => {
    const w = new World(flat([{ x: 0, z: 3, r: 0.8, h: 0.9 }])), m = newMove({ x: 0, z: 0 });
    for (let k = 0; k < 200 && m.z < 3; k++) step(w, m, input(k, { mz: 1, b: m.z > 1 && m.y < 0.01 && k < 60 ? BTN.JUMP : 0 }), free);
    for (let k = 0; k < 1 / DT / 2; k++) step(w, m, input(k), free);
    expect(m.y).toBeCloseTo(0.9, 3);
    expect(w.rayGround({ x: 0, y: 0.5, z: 0 }, { x: 0, y: 0, z: 1 }, 50)).toBeCloseTo(2.2, 3);
    expect(w.rayGround({ x: 0, y: 1.2, z: 0 }, { x: 0, y: 0, z: 1 }, 50)).toBe(50);
    expect(w.rayGround({ x: 0, y: 1, z: 0 }, { x: 0.6, y: -0.8, z: 0 }, 50)).toBeCloseTo(1.25, 2);
  });
  it('lõi nằm đất cản đường, nhảy lên đứng được, bị chồng thì dạt ra từ từ, đang cầm thì không cản', () => {
    const w = new World(flat()), core = { x: 0, z: 3 }, opts = { ...free, cores: [core] };
    const m = newMove({ x: 0, z: 0 });
    for (let k = 0; k < 120; k++) step(w, m, input(k, { mz: 1, b: BTN.RUN }), opts);
    expect(m.z).toBeCloseTo(3 - CORE.r - BODY.r, 2);
    const t = newMove(core);
    step(w, t, input(1), opts);
    expect(Math.hypot(t.x - core.x, t.z - core.z)).toBeCloseTo(0.12, 4);
    for (let k = 0; k < 30; k++) step(w, t, input(k), opts);
    expect(Math.hypot(t.x - core.x, t.z - core.z)).toBeCloseTo(CORE.r + BODY.r, 3);
    const j = newMove({ x: 0, z: 1.4 });
    for (let k = 0; k < 200 && j.z < core.z; k++) step(w, j, input(k, { mz: 1, b: k < 2 ? BTN.JUMP : 0 }), opts);
    for (let k = 0; k < 40; k++) step(w, j, input(k), opts);
    expect(j.y).toBeCloseTo(1, 3);
    const c = newMove({ x: 0, z: 0 });
    for (let k = 0; k < 120; k++) step(w, c, input(k, { mz: 1 }), free);
    expect(c.z).toBeGreaterThan(5);
  });
});
