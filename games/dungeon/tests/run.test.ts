import { describe, expect, it } from 'vitest';
import { CLASS_IDS, MAX_FOES } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import type { ClassId } from '../shared/types.ts';
import { play, setupRun } from '../tools/run.ts';

const team = (size: number, k: number): ClassId[] => Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i) % 4]);

describe('bot đi hết lượt', () => {
  it.each([1, 2, 3, 4])('%i người, 10 seed, không kẹt quá 60 giây', (size) => {
    // mức Dễ để hầu hết lượt đi tới tầng cuối; mức Vừa chỉ xét chuyện kẹt, tỉ lệ thắng đo bằng balance.ts
    const runs = (level: 0 | 1) => Array.from({ length: 10 }, (_, k) => play(team(size, k), 1000 + k, level));
    const easy = runs(0);
    expect([...easy, ...runs(1)].map((r) => r.stuck).filter(Boolean)).toEqual([]);
    expect(easy.filter((r) => r.win).length).toBeGreaterThanOrEqual(8);
  }, 300_000);

  it.each(['fight', 'puzzle', 'boss'] as const)('rớt mạng giữa phòng %s vẫn đi tiếp', (kind) => {
    for (const [size, gone] of [[2, 0], [3, 2], [4, 1]]) {
      const t = setupRun(team(size, size), 11);
      let left = false;
      const target = kind === 'boss' ? 3 : 1;
      if (target === 3) t.g.enterFloor(3);
      // chỉ xét chuyện kẹt, không để thua giữa chừng
      t.g.souls = 99;
      for (let i = 0; i < 600 * 60 && t.g.n === target; i++) {
        // chỉ xét chuyện kẹt: đỡ máu để không chết dọc đường hay vì gánh phần người vắng
        for (const b of t.bots) b.p.hp = b.p.mhp;
        t.tick();
        t.events.length = 0;
        if (!left && t.g.active?.kind === kind) { left = true; t.bots[gone].p.awaySince = t.clock.now; }
        if (!t.g.running) break;
      }
      expect([left, t.g.n > target || t.g.phase === 'over'], `${size} người`).toEqual([true, true]);
    }
  }, 300_000);

  it('một tick với 4 người và 24 quái dưới 1,2 ms', () => {
    const t = setupRun(team(4, 0), 3);
    const r = t.g.floor.rooms.find((x) => x.kind === 'fight')!;
    for (const b of t.bots) { b.p.m.x = (r.x0 + r.x1) / 2 + b.p.id - 2; b.p.m.z = (r.z0 + r.z1) / 2; }
    let ms = 0;
    const kinds = ['minion', 'minion', 'shooter', 'guard', 'caster', 'skull'] as const;
    for (let k = -120; k < 1800; k++) {
      for (let n = 0; t.g.active && t.g.foes.size < MAX_FOES; n++) t.g.spawn(kinds[(k + n + 120) % kinds.length], r.x0 + 3 + (n % 8) * 2, r.z0 + 3, r.id);
      for (const b of t.bots) { b.p.hp = b.p.mhp; t.room.handle(b.p, { t: 'in', i: [{ q: k + 200, mx: Math.sin(k / 40), mz: Math.cos(k / 40), yaw: k / 30, b: BTN.A, ax: r.x0 + 4, az: r.z0 + 4 }] }); }
      for (const f of t.g.foes.values()) f.hp = f.mhp;
      t.clock.now += 1 / 60;
      const at = performance.now();
      t.room.tick();
      if (k >= 0) ms += performance.now() - at;
      t.events.length = 0;
    }
    console.log(`tick trung bình ${(ms / 1800).toFixed(3)} ms`);
    expect(ms / 1800).toBeLessThan(1.2);
  });
});
