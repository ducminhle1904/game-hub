import { describe, expect, it } from 'vitest';
import { foesLeft } from '../client/src/foes-left.ts';
import type { ChapterId } from '../shared/chapters.ts';
import { ENEMY_KINDS } from '../shared/types.ts';
import type { SnapEnemy } from '../shared/types.ts';
import { setupRun } from '../tools/run.ts';

describe('số quái báo trên màn hình', () => {
  /** tầng có quái đứng ngoài phòng đang đánh: lính mẫu chương 3, phòng ngủ kế tiếp ở Điện Ngủ, trò tách người ở chương 1; tầng bè để chắc không đếm thiếu con đang nhảy từ bờ. Hạt quyết định chương 1 có bốc trúng trò tách người lúc đang đánh không */
  const floors: [string, ChapterId, boolean, number][] = [['c3:1', 3, true, 21], ['c3:3', 3, true, 21], ['c3:2', 3, false, 21], ['c2:2', 2, true, 21], ['c1:3', 1, true, 42]];
  it.each(floors)('%s: đúng bằng số quái của phòng đang đánh, từ lúc vào tới lúc sạch', (force, chapter, strays, seed) => {
    const t = setupRun(['warrior', 'archer'], seed, 1, force, false, chapter), g = t.g, n = g.n;
    let looked = 0, outside = 0, step = 0;
    while (g.running && g.n === n && g.phase === 'floor' && t.clock.now < 240) {
      // người mới hay bỏ qua lính mẫu: giữ nó sống suốt tầng
      for (const f of g.foes.values()) if (f.ai.hold && f.room !== g.active?.id) f.hp = f.mhp;
      t.tick(); t.events.length = 0;
      const r = g.active, live = [...g.foes.values()].filter((f) => !f.dead);
      if (!r || ++step % 10) continue;
      const mine = live.filter((f) => f.room === r.id).length;
      looked++; if (mine !== live.length) outside++;
      expect(foesLeft(r, g.floor.rooms, live.map((f): SnapEnemy => [f.id, ENEMY_KINDS.indexOf(f.kind), f.x, f.z, 0, 0, 0, 0, 0]))).toBe(mine);
    }
    expect(looked).toBeGreaterThan(50);
    expect(outside > 0).toBe(strays);
  });
});
