import { describe, expect, it } from 'vitest';
import { CHAPTER_IDS, lastFloor } from '../shared/chapters.ts';
import { BOSS, CLASS_IDS } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { newMove } from '../shared/world.ts';
import { setupRun } from '../tools/run.ts';

const couch = (size: number, seed: number, force?: string) => setupRun(CLASS_IDS.slice(0, size), seed, 1, force, true);

describe('chơi chung một màn hình: luật', () => {
  it('không tầng nào có câu đố phải giấu màn hình, kể cả khi ép', () => {
    for (const ch of CHAPTER_IDS) for (let seed = 1; seed <= 60; seed++) {
      const { g } = setupRun(['warrior'], seed, 1, ch === 2 ? 'chuong2' : undefined, true);
      for (let n = 1; n <= lastFloor(ch); n++) for (const size of [1, 2, 3, 4]) {
        const kinds = buildFloor(n, g.seed, size, ch).rooms.map((r) => r.puzzle?.kind);
        expect(kinds, `hạt ${seed} tầng ${n}`).not.toContain('veil');
        expect(kinds, `hạt ${seed} tầng ${n}`).not.toContain('realms');
      }
    }
  });
  it('đạo diễn chỉ ra quan tài, kể cả khi ép trò khác', () => {
    const seen = new Set<string>();
    for (const [seed, force] of [[1, undefined], [2, undefined], [3, 'blind'], [4, 'senses']] as const) {
      const t = couch(4, seed, force);
      for (let n = 1; n <= lastFloor(1); n++) {
        t.g.enterFloor(n);
        for (const r of t.g.floor.rooms.filter((x) => x.kind === 'fight')) {
          const at = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
          t.g.active = r;
          for (let i = 0; i < 60 * 40; i++) {
            for (const b of t.bots) { b.p.invulnUntil = 1e9; b.p.life = 'up'; b.p.hp = b.p.mhp; if (!b.p.mind.hold) b.p.m = newMove(at); }
            t.clock.now += 1 / 60; t.g.parts.list[6].tick(1 / 60);
            for (const part of t.g.parts.list.slice(7)) part.tick(1 / 60);
          }
          for (const part of t.g.parts.list) part.wiped?.();
          t.g.active = null; t.g.parts.list[6].tick(1 / 60);
        }
      }
      for (const q of (t.g as unknown as { events: { e: { k: string; what?: string; how?: string } }[] }).events) if (q.e.k === 'trick') seen.add(q.e.what!); else if (q.e.k === 'bell') seen.add(q.e.how!);
    }
    expect([...seen]).toEqual(['coffin']);
  });
  it('Vua Xương qua đoạn 2 mà không kéo ai xuống hầm', () => {
    const t = couch(4, 1), { g } = t;
    g.enterFloor(3);
    const r = g.floor.rooms.find((x) => x.kind === 'boss')!;
    for (const x of g.floor.rooms) if (x.id < r.id) g.done.add(x.id);
    t.bots.forEach((b, i) => { b.p.m = newMove({ x: (r.x0 + r.x1) / 2 - 1.5 + i, z: (r.z0 + r.z1) / 2 + 6 }); });
    const idle = (sec: number) => { for (let i = 0; i < sec * 60; i++) { for (const b of t.bots) b.p.invulnUntil = 1e9; t.clock.now += 1 / 60; t.room.tick(); } };
    const king = () => [...g.foes.values()].find((f) => f.kind === 'king')!, hit = (f: ReturnType<typeof king>, dmg: number) => g.hurtFoe(f, { by: t.bots[0].p, dmg });
    idle(5);
    const k = king();
    hit(k, k.mhp * 0.4); idle(0.1);
    for (const p of [...g.foes.values()].filter((f) => f.kind === 'pile')) hit(p, 9999);
    idle(8); // quá mốc hầm nến bình thường
    expect(t.bots.every((b) => b.p.realm === 0 && !b.p.mind.sight)).toBe(true);
    for (const o of [...g.objs.values()].filter((o) => o.kind === 'brazier').slice(0, BOSS.dark.need[3])) g.parts.list[3].struck!(o, t.bots[0].p, 'fire');
    idle(0.1);
    expect(k.immune).toBe(false);
    hit(k, k.mhp * 0.4); idle(0.1);
    hit(k, 99999); idle(0.2);
    expect(g.done.has(r.id)).toBe(true);
    expect(t.events.some((e) => e.k === 'bell')).toBe(false);
  });
});
