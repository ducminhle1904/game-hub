import { describe, expect, it } from 'vitest';
import { RaftTrack } from '../client/src/render/raft-track.ts';
import { shoreAt } from '../client/src/render/stage-raft.ts';
import { RAFT } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { course, GATES } from '../shared/raft.ts';

describe('hình của bè', () => {
  it('hai máy thấy cùng một vị trí bờ, lệch dưới 0,3 m: máy kia mất một phần năm số gói và đồng hồ lệch 40 ms', () => {
    const a = new RaftTrack(), b = new RaftTrack(), off = (t: number) => Math.sin(t * 0.7) * (RAFT.fork.steer / 0.7), round = (n: number) => Math.round(n * 100) / 100;
    let worst = 0;
    for (let i = 0; i < 1200; i++) {
      const t = i / 20, r = [round(t * RAFT.speed), round(off(t)), 0] as const;
      a.push(t, r); if (i % 5 !== 3) b.push(t, r);
      // cả hai vẽ trễ hơn gói mới nhất 0,1 giây
      if (i > 10) for (const k of [0, 0.5]) { const v = t - 0.1 + k / 20; a.read(v); b.read(v - 0.04); worst = Math.max(worst, Math.hypot(a.now.dist - b.now.dist, a.now.off - b.now.off)); }
    }
    expect(worst).toBeGreaterThan(0.05); expect(worst).toBeLessThan(0.3);
  });
  it('hụt gói thì đi tiếp theo đà nhưng không quá 0,2 giây, và không vượt quá bến', () => {
    const a = new RaftTrack();
    a.push(0, [0, 0, 0]); a.push(0.05, [0.1, 0, 0]); a.read(5);
    expect(a.now.dist).toBeCloseTo(0.1 + 0.2 * RAFT.speed, 5);
    a.push(0.1, [0.2, 0, 0.25]); a.read(5);
    expect(a.now.dist).toBe(0.25);
  });
  it('bờ Ngã Ba Hạc không bao giờ đè lên bè, lái sớm hay muộn', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const f = buildFloor(2, seed, 1, 3), c = course(f, f.raft!.rooms[0]);
      for (let dist = 0; dist < 92; dist += 0.5) {
        const i = c.forks.filter((k) => dist >= k.at).length, mid = c.forks[i]?.mid ?? c.end;
        // qua hết ba ngã thì bè chỉ còn về giữa dòng từ cửa vừa qua
        const reach = i < 3 ? GATES.map((g) => mid + g) : [mid];
        for (const side of [-1, 1]) for (const x of reach) for (let d = dist - RAFT.d; d <= dist; d += 1.5) expect(side * shoreAt(c, side, d) - side * x).toBeGreaterThan(RAFT.w / 2 + 0.7);
      }
    }
  });
});
