import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAPTERS, lastFloor } from '../shared/chapters.ts';
import { SOULS } from '../shared/config.ts';
import type { ServerMsg } from '../shared/types.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { cloudSave, progress, recordRun } from '../hub/progress.ts';
import { makeDungeon } from '../server/def.ts';
import { Player } from '../server/player.ts';
import { parseRaw } from '../server/protocol.ts';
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
  it('chủ phòng chọn chương, mọi người trong phòng thấy ngay; khách không đổi được', () => {
    const { room, p } = enter();
    const got: string[] = [], q = new Player(2, 'Bình', 0, false, (s) => got.push(s));
    room.join(q);
    room.handle(q, { t: 'settings', settings: { chapter: 2 } });
    expect(room.settings.chapter).toBe(1);
    room.handle(p, { t: 'settings', settings: { chapter: 2 } });
    room.tick();
    expect(JSON.parse(got.at(-1)!).room.settings.chapter).toBe(2);
    expect(room.listing().chapter).toBe(2);
  });
  it('?thu=c2:<tầng> vào thẳng tầng đó của chương 2, dù máy người chơi nhớ chương 1', () => {
    const { room, p } = enter({ force: `c2:${lastFloor(2)}` }, { chapter: 1 });
    room.handle(p, { t: 'settings', settings: { chapter: 1, level: 2 } });
    room.start();
    expect([room.game.chapter, room.game.n, room.settings.level]).toEqual([2, lastFloor(2), 2]);
  });
  it('bản lưu chương 2 đánh số tầng kiểu cũ (4 tầng) không làm sập', () => {
    for (const floor of [1, 2, 3, 4]) {
      const g = reload(1, (run) => { run.chapter = 2; run.floor = floor; });
      expect([g.phase, g.phase === 'floor' ? g.n : 0]).toEqual(floor <= lastFloor(2) ? ['floor', floor] : ['lobby', 0]);
    }
  });
});

describe('đi tiếp sang chương sau', () => {
  /** phòng hai người, thắng hoặc thua ở cuối chương `ch`; lượt đã tiêu phép, lửa hồn và thời gian */
  const ended = (win: boolean, ch: 1 | 2 = 1) => {
    const clock = { now: 0 }, room = makeDungeon().room('TEST', clock, { level: 2, chapter: ch });
    const got: ServerMsg[][] = [[], []];
    const [host, guest] = got.map((list, i) => new Player(i + 1, `P${i + 1}`, 0, false, (s) => list.push(JSON.parse(s))));
    room.join(host); room.join(guest);
    room.handle(guest, { t: 'cls', c: 'archer' });
    room.start();
    const g = room.game;
    clock.now = 500;
    g.enterFloor(lastFloor(ch));
    host.boons = ['vigor']; guest.stats.kills = 9; g.souls = 1;
    if (win) g.nextFloor();
    else { g.souls = 0; (g as unknown as { finish(win: boolean): void }).finish(false); }
    return { room, g, clock, host, guest, got };
  };
  const last = (list: ServerMsg[], t: ServerMsg['t']) => [...list].reverse().find((m) => m.t === t) as any;

  it('chủ phòng đi tiếp: tầng 1 chương 2, cùng người, class và mức khó, phép, lửa hồn và đồng hồ làm mới', () => {
    const { room, g, clock, host, guest, got } = ended(true);
    const before = [host.cls, guest.cls];
    room.handle(host, { t: 'next' });
    clock.now += 3;
    expect([g.phase, g.chapter, g.n, g.souls, room.settings.level]).toEqual(['floor', 2, 1, SOULS.start, 2]);
    expect([...room.players.keys()]).toEqual([1, 2]);
    expect([host.cls, guest.cls]).toEqual(before);
    expect([host.boons, guest.boons, guest.stats.kills]).toEqual([[], [], 0]);
    expect(g.elapsed).toBe(3);
    expect(last(got[1], 'floor')).toMatchObject({ ch: 2, n: 1 });
  });
  it('về sảnh sau khi đi tiếp thì giữ chương vừa chơi', () => {
    const { room, host } = ended(true);
    room.handle(host, { t: 'next' });
    room.handle(host, { t: 'stop' });
    expect([room.game.phase, room.settings.chapter, room.info().chapter]).toEqual(['lobby', 2, 2]);
  });
  it('khách không đi tiếp được', () => {
    const { room, guest } = ended(true);
    room.handle(guest, { t: 'next' });
    expect([room.game.phase, room.settings.chapter]).toEqual(['over', 1]);
  });
  it('thua thì không đi tiếp được', () => {
    const { room, host } = ended(false);
    room.handle(host, { t: 'next' });
    expect([room.game.phase, room.settings.chapter]).toEqual(['over', 1]);
  });
  it('thắng chương 2 là hết, không đi tiếp được', () => {
    const { room, g, host } = ended(true, 2);
    room.handle(host, { t: 'next' });
    expect([g.phase, g.chapter]).toEqual(['over', 2]);
  });
  it('nối lại ở màn kết vẫn nhận tổng kết thắng chương 1 và đi tiếp được', () => {
    const { room, g, host, got } = ended(true);
    got[0].length = 0;
    host.resumed(); room.resume(host);
    expect(last(got[0], 'over')).toMatchObject({ win: true, chapter: 1 });
    room.handle(host, { t: 'next' });
    expect([g.phase, g.chapter]).toEqual(['floor', 2]);
  });
  it('tin đi tiếp từ máy người chơi đọc được', () => {
    expect(parseRaw('{"t":"next"}')).toEqual({ t: 'next' });
  });
});

describe('thành tích theo chương', () => {
  const stats = [{ id: 1, name: 'An', cls: 'mage' as const, dmg: 0, heal: 0, taken: 0, kills: 0, downs: 0, revives: 0, combos: 0 }];
  const store = (init?: object) => {
    const m = new Map<string, string>(init ? [['dungeon.stats', JSON.stringify(init)]] : []);
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  };
  const badge = (name = 'Hạ Vua Xương') => progress()!.badges!.find((b) => b.name === name)!.got;
  afterEach(() => vi.unstubAllGlobals());

  it('bản lưu cũ giữ nguyên số liệu và huy hiệu', () => {
    store({ runs: 5, wins: 2, deepest: 3, combos: 7, kills: 90, revives: 1, last: '' });
    expect(progress()!.stats.map((s) => s.value)).toEqual(['5', '2', '3', '7']);
    expect(badge()).toBe(true);
  });
  it('thắng chương 2 ra huy hiệu Hạ Kẻ Dắt Hồn, không ra Hạ Vua Xương', () => {
    store();
    recordRun({ chapter: 2, win: true, floor: 3, time: 9, stats }, 1);
    expect(progress()!.stats[1].value).toBe('1');
    expect([badge(), badge('Hạ Kẻ Dắt Hồn')]).toEqual([false, true]);
    recordRun({ chapter: 1, win: true, floor: 3, time: 10, stats }, 1);
    expect(badge()).toBe(true);
  });
  it('tầng sâu nhất ghi riêng từng chương', () => {
    store();
    recordRun({ chapter: 1, win: false, floor: 2, time: 9, stats }, 1);
    recordRun({ chapter: 2, win: false, floor: 3, time: 9, stats }, 1);
    expect(progress()!.stats.slice(2, 4)).toEqual([{ label: 'Sâu nhất chương 1', value: '2' }, { label: 'Sâu nhất chương 2', value: '3' }]);
  });
  it('lượt gần nhất nói rõ chương', () => {
    store();
    recordRun({ chapter: 2, win: false, floor: 2, time: 9, stats }, 1);
    expect(progress()!.resume).toBe(`Lượt gần nhất: ${CHAPTERS[2].name}, tầng 2`);
    recordRun({ chapter: 1, win: true, floor: 3, time: 9, stats }, 1);
    expect(progress()!.resume).toBe(`Lượt gần nhất: ${CHAPTERS[1].name}, thắng`);
  });
  it('save bản mới qua game bản cũ rồi quay lại không mất tầng sâu nhất chương 2', () => {
    store();
    recordRun({ chapter: 2, win: false, floor: 3, time: 9, stats }, 1);
    // bản cũ chỉ giữ những trường nó biết
    const { deepest2: _, ...old } = JSON.parse(cloudSave.read()!);
    expect(cloudSave.write({ ...old, runs: 4 })).toBe(true);
    expect([JSON.parse(cloudSave.read()!).runs, JSON.parse(cloudSave.read()!).deepest2]).toEqual([4, 3]);
  });
  it('save bản cũ chưa chơi chương 2 có chữ ký y như trước', () => {
    const old = { runs: 5, wins: 2, wins2: 0, deepest: 3, combos: 7, kills: 90, revives: 1, last: 'x' };
    const { last: _, ...rest } = old;
    expect(cloudSave.sig(JSON.stringify(old))).toBe(JSON.stringify(rest));
  });
});
