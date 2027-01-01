// Trần sát thương: một đòn không quá 70% máu class yếu nhất ở Vừa, 50% ở Dễ. Tự đi qua mọi loài có ở mọi tầng của mọi chương, thêm loài hay chương mới không phải sửa file này.
import { describe, expect, it } from 'vitest';
import { CHAPTER_IDS, CHAPTERS, lastFloor } from '../shared/chapters.ts';
import type { ChapterId } from '../shared/chapters.ts';
import { CLASSES, CLASS_IDS, DT, ENEMIES, LEVEL, SCALE } from '../shared/config.ts';
import { ENEMY_KINDS } from '../shared/types.ts';
import type { EnemyKind, FloorData } from '../shared/types.ts';
import { setupRun } from '../tools/run.ts';

const WEAKEST = Math.min(...CLASS_IDS.map((c) => CLASSES[c].hp));
const CAPS = [[0, 0.5], [1, 0.7]] as const;
/** phần máu class yếu nhất mất khi ăn đòn `dmg` ở mức này, nhóm đông nhất */
const share = (dmg: number, level: 0 | 1) => (dmg * LEVEL.dmg[level] * Math.max(...SCALE.dmg)) / WEAKEST;
/** hai loài có từ trước luật này đã vượt trần ở Vừa: chương 1 và 2 giữ nguyên số, chỉ không cho tăng thêm; chương sau thì theo đúng trần */
const BEFORE: Partial<Record<EnemyKind, number>> = { brute: 0.737, king: 0.746 };
const capOf = (kind: EnemyKind, ch: ChapterId, level: 0 | 1, cap: number) => (level === 1 && ch <= 2 && BEFORE[kind]) || cap;

const kindsOn = (f: FloorData) => new Set(f.rooms.flatMap((r) => [...Object.keys(Object.assign({}, ...(r.waves ?? []))) as EnemyKind[], ...(r.sleep?.groups.flatMap((g) => g.kinds) ?? []), ...(r.boss ? [r.boss] : [])]).concat(f.extra ?? []));

/** Thả `kind` cạnh nhóm đứng yên không chết ở đúng tầng của nó, ghi sát thương gốc nặng nhất của từng loài. */
function worst(ch: ChapterId, n: number, size: number, kind: EnemyKind, out: Map<EnemyKind, number>): void {
  const t = setupRun(CLASS_IDS.slice(0, size), 7, 1, undefined, false, ch), g = t.g;
  g.enterFloor(n);
  const boss = !!ENEMIES[kind].boss, r = g.floor.rooms.find((q) => (boss ? q.boss === kind : q.kind === 'fight'))!;
  for (const q of g.floor.rooms) if (q.id !== r.id) g.done.add(q.id);
  const note = (k: EnemyKind | undefined, dmg: number) => { const by = k ?? kind; out.set(by, Math.max(out.get(by) ?? 0, dmg)); };
  const { tele, shoot, hurtPlayer } = g;
  // vòng chụm lại thì sát thương chia đều cho người đứng trong, không phải đòn lên một người
  g.tele = (o) => { if (o.kind !== 'stack') note(o.foe?.kind, o.dmg); return tele.call(g, o); };
  g.shoot = (f, o) => { note(f.kind, o.dmg); shoot.call(g, f, o); };
  g.hurtPlayer = (p, dmg, o) => { note(o?.foe?.kind, dmg); return hurtPlayer.call(g, p, dmg, o); };
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const sec = boss ? 80 : 10;
  for (let i = 0; i < sec / DT; i++) {
    g.players().forEach((p, k) => { p.invulnUntil = Infinity; if (!p.mind.hold && !p.realm) { p.m.x = cx - 1.5 + k; p.m.z = cz + 3; } });
    if (!boss && i === 10) { g.active = r; g.spawn(kind, cx, cz + 0.5, r.id); }
    // ép trùm qua hết các đoạn, dọn lính nó gọi
    if (boss && i % 300 === 0) for (const f of g.foes.values()) if (f.kind === kind) f.hp = Math.min(f.hp, f.mhp * Math.max(0.05, 1 - (i * DT) / 60)); else f.dead = true;
    t.clock.now += DT; t.room.tick();
  }
}

describe('trần sát thương', () => {
  it('số ghi ở ENEMIES của mọi loài', () => {
    for (const kind of ENEMY_KINDS) for (const [level, cap] of CAPS) expect(share(ENEMIES[kind].dmg, level), `${kind} mức ${level}`).toBeLessThanOrEqual(cap);
  });
  for (const ch of CHAPTER_IDS) it(`đòn thật của mọi loài ở chương ${ch}, ${CHAPTERS[ch].name}`, () => {
    const seen = new Map<EnemyKind, number>();
    for (let n = 1; n <= lastFloor(ch); n++) for (const size of [1, 4]) {
      const probe = setupRun(CLASS_IDS.slice(0, size), 7, 1, undefined, false, ch).g;
      probe.enterFloor(n);
      for (const kind of kindsOn(probe.floor)) worst(ch, n, size, kind, seen);
    }
    for (const [kind, dmg] of seen) for (const [level, cap] of CAPS) expect(share(dmg, level), `${kind} mức ${level}`).toBeLessThanOrEqual(capOf(kind, ch, level, cap));
    // phép đo có tác dụng: các loài cơ bản đều đã ra đòn
    expect([...seen].filter(([, dmg]) => dmg > 0).length).toBeGreaterThanOrEqual(4);
    console.log(`chương ${ch}:`, [...seen].map(([k, d]) => `${k} ${Math.round(share(d, 1) * 100)}%`).join(', '));
  }, 120_000);
});
