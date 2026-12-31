import { afterEach, describe, expect, it, vi } from 'vitest';
import { lastFloor } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { progress, recordRun } from '../hub/progress.ts';
import { makeDungeon } from '../server/def.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';

const enter = (opts: { force?: string } = {}, settings: unknown = {}) => {
  const room = makeDungeon(opts).room('TEST', { now: 0 }, settings), p = new Player(1, 'An', 0, false);
  room.join(p);
  return { room, p };
};
/** phòng đang chơi tầng `n` của chương 1, đem lưu rồi khôi phục ở phòng mới */
const reload = (n: number, change: (run: Record<string, unknown>) => void) => {
  const { room, p } = enter();
  room.start(); room.game.enterFloor(n);
  const saved = JSON.parse(JSON.stringify(room.save()));
  change(saved.run);
  const r = new Room('TEST', buildFloor, { now: 0 }), q = new Player(p.id, 'An', 0, false);
  r.players.set(q.id, q);
  r.restore(saved);
  return r.game;
};

describe('chương', () => {
  it('bản lưu chưa có chương khôi phục thành chương 1', () => {
    const g = reload(2, (run) => { delete run.chapter; });
    expect([g.phase, g.chapter, g.n]).toEqual(['floor', 1, 2]);
  });
  it('bản lưu ở tầng cuối khôi phục được', () => {
    const g = reload(lastFloor(1), () => {});
    expect([g.phase, g.chapter, g.n]).toEqual(['floor', 1, lastFloor(1)]);
  });
  it('bản lưu có tầng ngoài chương thì bỏ', () => {
    expect(reload(1, (run) => { run.chapter = 2; run.floor = lastFloor(2) + 1; }).phase).toBe('lobby');
  });
  it('tin từ máy người chơi không chọn được chương chưa mở', () => {
    const { room, p } = enter({}, { chapter: 2 });
    expect(room.settings.chapter).toBe(1);
    room.handle(p, { t: 'settings', settings: { chapter: 2 } });
    expect(room.settings.chapter).toBe(1);
  });
  it('tin chỉ đổi mức khó giữ nguyên chương của phòng thử', () => {
    const { room, p } = enter({ force: 'chuong2' });
    room.handle(p, { t: 'settings', settings: { level: 2 } });
    expect(room.settings).toEqual({ level: 2, chapter: 2 });
  });
  it('?thu=c2:1 vào thẳng tầng giữ chỗ của chương 2', () => {
    const { room } = enter({ force: 'c2:1' });
    room.start();
    expect([room.game.chapter, room.game.floor.ch, room.game.n, room.info().chapter, room.listing().chapter]).toEqual([2, 2, 1, 2, 2]);
    expect(room.game.floor.rooms.map((r) => r.kind)).toEqual(['start', 'fight', 'exit']);
  });
});

describe('thành tích theo chương', () => {
  const stats = [{ id: 1, name: 'An', cls: 'mage' as const, dmg: 0, heal: 0, taken: 0, kills: 0, downs: 0, revives: 0, combos: 0 }];
  const store = (init?: object) => {
    const m = new Map<string, string>(init ? [['dungeon.stats', JSON.stringify(init)]] : []);
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  };
  const badge = () => progress()!.badges!.find((b) => b.name === 'Hạ Vua Xương')!.got;
  afterEach(() => vi.unstubAllGlobals());

  it('bản lưu cũ giữ nguyên số liệu và huy hiệu', () => {
    store({ runs: 5, wins: 2, deepest: 3, combos: 7, kills: 90, revives: 1, last: '' });
    expect(progress()!.stats.map((s) => s.value)).toEqual(['5', '2', '3', '7']);
    expect(badge()).toBe(true);
  });
  it('thắng chương 2 tính là lượt thắng nhưng không ra huy hiệu Hạ Vua Xương', () => {
    store();
    recordRun({ chapter: 2, win: true, floor: 1, time: 9, stats }, 1);
    expect(progress()!.stats[1].value).toBe('1');
    expect(badge()).toBe(false);
    recordRun({ win: true, floor: 3, time: 10, stats }, 1);
    expect(badge()).toBe(true);
  });
});
