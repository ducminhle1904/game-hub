import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseUi } from '@hub/core/pad/ui.ts';
import { padUi } from '../client/src/couch/pads.ts';
import { CHAPTERS, CHAPTER_IDS, endOf, lastFloor, nextChapter, openChapters, testEntry } from '../shared/chapters.ts';
import { CLASS_IDS, SOULS } from '../shared/config.ts';
import { EF, ENEMY_KINDS, PF } from '../shared/types.ts';
import type { ServerMsg } from '../shared/types.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { cloudSave, lastFate, progress, recordRun } from '../hub/progress.ts';
import { makeDungeon } from '../server/def.ts';
import { Player } from '../server/player.ts';
import { parseRaw } from '../server/protocol.ts';
import { Room } from '../server/room.ts';
import { play, setupRun } from '../tools/run.ts';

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

const enterBots = (force: string) => setupRun(['warrior'], 1000, 0, force);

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

/** chạy `fn` như thể chương 3 còn ẩn hay đã mở, rồi trả lại như cũ */
const withHidden = (on: boolean, fn: () => void) => {
  const was = CHAPTERS[3].hidden, set = (v?: true) => { if (v) CHAPTERS[3].hidden = v; else delete CHAPTERS[3].hidden; };
  set(on || undefined);
  try { fn(); } finally { set(was); }
};

describe('chương còn ẩn', () => {
  /** gửi chương 3 lên server bằng mọi đường một người chơi có: lúc tạo phòng, lúc đổi cài đặt, lúc bấm đi tiếp */
  const tries = () => {
    const { room, p } = enter({}, { chapter: 3, level: 2 }), made = room.settings.chapter;
    room.handle(p, parseRaw('{"t":"settings","settings":{"chapter":3}}')!);
    const set = room.settings.chapter, listed = room.listing().chapter;
    room.handle(p, { t: 'settings', settings: { chapter: 2 } });
    room.start(); room.game.enterFloor(lastFloor(2)); room.game.nextFloor();
    room.handle(p, { t: 'next' });
    return [made, set, listed, room.game.chapter];
  };
  it('người chơi thường không vào được bằng đường nào; bỏ cờ ẩn là mọi đường tự mở', () => {
    withHidden(true, () => {
      expect(openChapters()).toEqual([1, 2]);
      expect(tries()).toEqual([1, 1, 1, 2]);
    });
    withHidden(false, () => {
      expect([openChapters(), nextChapter(2)]).toEqual([[1, 2, 3], 3]);
      expect(tries()).toEqual([3, 3, 3, 3]);
    });
  });
  it('bản lưu đang ở chương ẩn chỉ phòng thử mới khôi phục', () => {
    const { room } = enter({ force: 'c3:2' });
    room.start();
    const saved = JSON.parse(JSON.stringify(room.save()));
    const back = (force?: string) => { const r = makeDungeon({ force }).room('TEST', { now: 0 }, {}); r.players.set(1, new Player(1, 'An', 0, false)); r.restore(saved); return [r.game.phase, r.game.chapter]; };
    withHidden(true, () => expect([back(), back('c3:2')]).toEqual([['lobby', 1], ['floor', 3]]));
    withHidden(false, () => expect(back()).toEqual(['floor', 3]));
  });
  it.each([1, 2, 3])('?thu=c3:%i: bot đi từ đó tới màn kết thắng, đi tiếp không ra chương nào', (n) => {
    const t = enterBots(`c3:${n}`);
    expect([t.g.chapter, t.g.n]).toEqual([3, n]);
    for (let i = 0; i < 60 * 60 * 15 && t.g.running; i++) { for (const b of t.bots) b.p.hp = b.p.mhp; t.tick(); t.events.length = 0; }
    expect([t.g.phase, t.g.won]).toEqual(['over', true]);
    t.room.handle(t.bots[0].p, { t: 'next' });
    expect(t.g.phase).toBe('over');
  }, 120_000);
  it('bot đi trọn chương 3 ở mọi cỡ nhóm, không kẹt', () => {
    for (const size of [1, 2, 3, 4]) { const r = play(CLASS_IDS.slice(0, size), 1000, 0, 30 * 60, false, 3); expect([r.stuck, r.win], `${size} người`).toEqual(['', true]); }
  }, 120_000);
});

describe('?thu=c<chương>:<tầng>', () => {
  it('đọc chương, tầng và số phận con cọp; chuỗi khác không phải phòng thử', () => {
    expect(testEntry('c2')).toMatchObject({ chapter: 2, floor: 1 });
    expect(testEntry('c2:3')).toEqual({ chapter: 2, floor: 3, fate: undefined });
    expect(testEntry('c1:9')).toMatchObject({ chapter: 1, floor: lastFloor(1) });
    expect(testEntry('c3:1')).toEqual({ chapter: 3, floor: 1, fate: undefined });
    expect([testEntry('c3:3')!.fate, testEntry('c3:3:slain')!.fate]).toEqual(['saved', 'slain']);
    for (const s of [undefined, '', 'blind', 'crypt', 'c9:1', 'c3:3:x']) expect(testEntry(s), s).toBeUndefined();
  });
  it('số phận con cọp theo lượt qua sang tầng, lưu và khôi phục; bản lưu cũ không có thì coi như chưa chọn', () => {
    const { room } = enter({ force: 'c3:2:slain' });
    room.start(); room.game.enterFloor(3);
    const load = (saved: unknown) => { const r = makeDungeon({ force: 'c3:1' }).room('TEST', { now: 0 }, {}); r.players.set(1, new Player(1, 'An', 0, false)); r.restore(saved); return r.game.fate; };
    const saved = JSON.parse(JSON.stringify(room.save()));
    expect([room.game.fate, load(saved)]).toEqual(['slain', 'slain']);
    delete saved.run.fate;
    expect(load(saved)).toBeUndefined();
  });
});

describe('lửa hồn đầu lượt theo chương và mức', () => {
  it.each([[1, 2, 3], [2, 2, 3], [3, 0, 3], [3, 1, 3], [3, 2, 2]] as const)('chương %i mức %i: %i lửa, lưu rồi khôi phục vẫn đúng', (ch, level, souls) => {
    const { room } = enter({ force: `c${ch}:1` }, { level });
    room.start();
    expect(room.game.souls).toBe(souls);
    const load = (left: number) => {
      const saved = JSON.parse(JSON.stringify(room.save())); saved.run.souls = left;
      const r = makeDungeon({ force: `c${ch}:1` }).room('TEST', { now: 0 }, {}); r.players.set(1, new Player(1, 'An', 0, false)); r.restore(saved);
      return r.game.souls;
    };
    expect([load(souls), load(1), load(99)]).toEqual([souls, 1, souls]);
  });
});

describe('mã dùng chung', () => {
  it('bit trạng thái, loài quái và tên bộ dựng tầng không trùng nhau', () => {
    for (const bits of [EF, PF]) {
      const list = Object.values(bits) as number[];
      expect(list.every((b) => b > 0 && Number.isInteger(Math.log2(b)))).toBe(true);
      expect(new Set(list).size).toBe(list.length);
    }
    expect(new Set(ENEMY_KINDS).size).toBe(ENEMY_KINDS.length);
    // snapshot gửi loài bằng chỉ số: chèn vào giữa là bản cũ và bản mới hiểu lệch nhau
    expect(ENEMY_KINDS.slice(20)).toEqual(['keeper', 'boar', 'tranh', 'tiger', 'frog', 'poler', 'drummer', 'root', 'treant']);
    const builds = CHAPTER_IDS.flatMap((c) => CHAPTERS[c].floors.map((f) => f.build));
    expect(new Set(builds).size).toBe(builds.length);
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
  it('hết lượt ở phòng thử thì tổng kết nói rõ là thử, để máy người chơi không ghi vào thành tích; lượt thường thì không', () => {
    const list: ServerMsg[] = [], room = makeDungeon({ force: 'c3:3:slain' }).room('TEST', { now: 0 }, {});
    room.join(new Player(1, 'An', 0, false, (m) => list.push(JSON.parse(m))));
    room.start();
    (room.game as unknown as { finish(win: boolean): void }).finish(false);
    expect(last(list, 'over')).toMatchObject({ trial: true, fate: 'slain' });
    const { got } = ended(true);
    expect(last(got[0], 'over')).not.toHaveProperty('trial');
  });
  it('lời kết theo số phận con cọp: chỉ chương 3 và chỉ khi đã chọn; bốn đường bốn lời khác nhau', () => {
    const all = (chapter: 1 | 2 | 3) => (['saved', 'slain'] as const).flatMap((fate) => [true, false].map((win) => endOf({ chapter, win, fate })?.text));
    expect([...all(1), ...all(2)].every((t) => t === undefined)).toBe(true);
    expect([true, false].map((win) => endOf({ chapter: 3, win }))).toEqual([undefined, undefined]);
    expect(new Set(all(3)).size).toBe(4);
    expect(all(3)).not.toContain(undefined);
  });
  it('điện thoại khi chơi chung nhận trọn lời kết, cả chủ phòng lẫn khách; không có lời kết thì y như trước', () => {
    const ui = (host: boolean, win: boolean, end?: ReturnType<typeof endOf>, next = false) => parseUi(JSON.parse(JSON.stringify(padUi({ seat: 0, name: 'An', phase: 'over', host, paused: false, chosen: true, cls: 'mage', ready: false, now: 0, hurt: false, title: 'Người sống sót', win, next, end }))));
    for (const fate of ['saved', 'slain'] as const) for (const win of [true, false]) for (const next of [false, true]) {
      const end = endOf({ chapter: 3, win, fate })!;
      expect(ui(true, win, end, next)).toMatchObject({ v: 'play', aside: { text: end.text } });
      expect(ui(false, win, end, next)).toMatchObject({ v: 'note', text: `${end.text}\nChờ chủ phòng ${next ? 'bấm đi tiếp' : 'bấm chơi lại'}` });
    }
    expect(ui(true, true)).not.toHaveProperty('aside');
    expect(ui(false, true)).toMatchObject({ title: 'Người sống sót', text: 'Thắng rồi. Chờ chủ phòng bấm chơi lại' });
  });
  it('nối lại ở màn kết chương 3 vẫn nhận số phận con cọp của lượt đó', () => {
    for (const fate of ['saved', 'slain'] as const) {
      const list: ServerMsg[] = [], room = makeDungeon({ force: `c3:3:${fate}` }).room('TEST', { now: 0 }, {}), p = new Player(1, 'An', 0, false, (m) => list.push(JSON.parse(m)));
      room.join(p); room.start();
      (room.game as unknown as { finish(win: boolean): void }).finish(true);
      list.length = 0; p.resumed(); room.resume(p);
      expect(last(list, 'over')).toMatchObject({ win: true, chapter: 3, fate });
    }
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
  // ghi bằng đúng mã của bản trước khi có chương 3 (main ở 24d0f76): bản lưu, chữ ký, lời tóm tắt và những gì sảnh hiện
  const REAL = [
    { save: '{"runs":1,"wins":1,"wins2":0,"deepest":3,"deepest2":0,"combos":20,"kills":101,"revives":2,"last":"[true,3,600,[]]"}', sig: '{"runs":1,"wins":1,"wins2":0,"deepest":3,"combos":20,"kills":101,"revives":2}', summary: '1 lượt, thắng 1', stats: ['1', '1', '3', '20'], got: ['Hạ Vua Xương'] },
    { save: '{"runs":3,"wins":2,"wins2":1,"deepest":3,"deepest2":3,"combos":61,"kills":309,"revives":3,"last":"[true,3,700,[],2]"}', sig: '{"runs":3,"wins":2,"wins2":1,"deepest":3,"combos":61,"kills":309,"revives":3,"deepest2":3}', summary: '3 lượt, thắng 2', stats: ['3', '2', '3', '3', '61'], got: ['Hạ Vua Xương', 'Hạ Kẻ Dắt Hồn', 'Ăn ý'] },
  ];
  it.each(REAL)('bản lưu cũ thật ($summary): huy hiệu, số liệu, chữ ký y như trước, kể cả sau khi ghi lại', ({ save, sig, summary, stats: want, got }) => {
    store(JSON.parse(save));
    const check = () => expect([cloudSave.sig(cloudSave.read()!), cloudSave.summary(cloudSave.read()!), progress()!.stats.map((s) => s.value), progress()!.badges!.filter((b) => b.got).map((b) => b.name)]).toEqual([sig, summary, want, got]);
    check();
    expect(cloudSave.write(JSON.parse(save))).toBe(true);
    check();
    expect(progress()!.badges).toHaveLength(5);
  });
  it('huy hiệu chương 3 chỉ hiện ở sảnh khi chương đã mở, dù đã thắng ở chương ẩn', () => {
    store();
    recordRun({ chapter: 3, win: true, floor: 3, time: 9, stats, fate: 'saved' }, 1);
    const own = ['Hạ Mộc Tinh', 'Con hổ có nghĩa', 'Nợ của rừng'], shown = () => progress()!.badges!.filter((b) => own.includes(b.name)).map((b) => [b.name, b.got]);
    withHidden(true, () => expect(shown()).toEqual([]));
    withHidden(false, () => expect(shown()).toEqual([['Hạ Mộc Tinh', true], ['Con hổ có nghĩa', true], ['Nợ của rừng', false]]));
  });
  it('thắng chương 3 không ra huy hiệu chương 1, 2; bản cũ ghi lên cloud không làm mất', () => {
    store();
    recordRun({ chapter: 3, win: true, floor: 3, time: 9, stats, fate: 'slain' }, 1);
    const now = () => JSON.parse(cloudSave.read()!);
    expect([badge(), badge('Hạ Kẻ Dắt Hồn'), progress()!.stats[1].value]).toEqual([false, false, '1']);
    expect(now()).toMatchObject({ wins: 0, wins2: 0, deepest: 0, deepest2: 0, treant: 1, treantDeep: 3, tigerSaved: 0, tigerSlain: 1 });
    // bản cũ chỉ giữ những trường nó biết
    const { treant: _a, treantDeep: _b, tigerSaved: _c, tigerSlain: _d, ...old } = now();
    expect(cloudSave.write({ ...old, runs: 4 })).toBe(true);
    expect(now()).toMatchObject({ runs: 4, treant: 1, treantDeep: 3, tigerSlain: 1 });
  });
  describe('nhớ lựa chọn gần nhất với con cọp', () => {
    const now = () => JSON.parse(cloudSave.read()!);
    /** mỗi lượt một giờ khác nhau: trùng cả giờ thì bị coi là cùng một lượt */ let time = 0;
    const run = (win: boolean, fate?: 'saved' | 'slain', more = {}) => recordRun({ chapter: 3, win, floor: fate ? 3 : 1, time: ++time, stats, fate, ...more }, 1);

    it('cứu rồi thua Mộc Tinh vẫn nhớ, nhưng không tính vào số lần thắng của huy hiệu', () => {
      store();
      expect(lastFate()).toBeUndefined();
      run(false, 'saved');
      expect([lastFate(), now().tigerSaved]).toEqual(['saved', 0]);
    });
    it('lượt sau ghi đè lượt trước; lượt gục trước khi chọn, lượt chương khác và lượt thử thì không đụng tới', () => {
      store();
      run(true, 'saved'); run(false, 'slain');
      expect(lastFate()).toBe('slain');
      run(false); run(true, undefined, { chapter: 1 }); run(true, 'saved', { trial: true });
      expect([lastFate(), now().tigerSaved, now().runs]).toEqual(['slain', 1, 4]);
    });
    it('đồng bộ: đổi lựa chọn thì chữ ký đổi, máy khác nhận đúng, bản cũ của game ghi đè thì giữ số ở máy', () => {
      store();
      run(false, 'saved');
      const saved = cloudSave.read()!, { tigerLast: _, ...old } = JSON.parse(saved);
      run(false, 'slain');
      const slain = cloudSave.read()!;
      expect(cloudSave.sig(JSON.stringify({ ...JSON.parse(slain), tigerLast: 1 }))).not.toBe(cloudSave.sig(slain));
      expect(cloudSave.sig(JSON.stringify({ ...old, tigerLast: 0 }))).toBe(cloudSave.sig(JSON.stringify(old)));
      expect([cloudSave.write(old), lastFate()]).toEqual([true, 'slain']);
      expect([cloudSave.write(JSON.parse(saved)), lastFate(), cloudSave.sig(cloudSave.read()!) === cloudSave.sig(saved)]).toEqual([true, 'saved', true]);
    });
    it('bản lưu cũ hay số lạ thì coi như chưa chọn', () => {
      store({ runs: 5, wins: 2, last: '' });
      expect(lastFate()).toBeUndefined();
      store({ runs: 5, wins: 2, last: '', tigerLast: 7 });
      expect(lastFate()).toBeUndefined();
    });
  });
  it('mở chương 3 thì sảnh có thêm huy hiệu hạ Mộc Tinh, cứu và giết cọp', () => {
    store();
    recordRun({ chapter: 3, win: true, floor: 3, time: 9, stats, fate: 'saved' }, 1);
    withHidden(false, () => expect([badge('Hạ Mộc Tinh'), badge('Con hổ có nghĩa'), badge('Nợ của rừng')]).toEqual([true, true, false]));
  });
  it('save bản cũ chưa chơi chương 2 có chữ ký y như trước', () => {
    const old = { runs: 5, wins: 2, wins2: 0, deepest: 3, combos: 7, kills: 90, revives: 1, last: 'x' };
    const { last: _, ...rest } = old;
    expect(cloudSave.sig(JSON.stringify(old))).toBe(JSON.stringify(rest));
  });
});
