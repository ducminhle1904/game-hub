// Nền của Chương 4: chương ẩn, số phận con cọp đi từ hồ sơ vào phòng, phần thưởng và thành tích không lẫn với Chương 3.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Pad, PadHost } from '@hub/core/pad/screen.ts';
import { lane } from '@hub/core/server/lane.ts';
import { PadView } from '@hub/core/pad/wire.ts';
import { CouchNet } from '../client/src/couch/net.ts';
import { BOSS_UI } from '../client/src/ui/bosses.ts';
import { PICS } from '../client/src/ui/pics.ts';
import { cloudSave, lastFate, padCard, progress, recordRun } from '../hub/progress.ts';
import { makeDungeon } from '../server/def.ts';
import { fangOf } from '../server/fate.ts';
import type { Game } from '../server/game.ts';
import { Player } from '../server/player.ts';
import { parseRaw } from '../server/protocol.ts';
import type { Room } from '../server/room.ts';
import { CHAPTERS, endOf, lastFloor, nextChapter, openChapters, testEntry } from '../shared/chapters.ts';
import { CLASSES, CLASS_IDS, FOX, TIGER } from '../shared/config.ts';
import type { ChapterId } from '../shared/chapters.ts';
import type { Fate, ServerMsg } from '../shared/types.ts';
import { play, setupRun } from '../tools/run.ts';

/** chạy `fn` như thể chương 4 đã mở, rồi trả lại như cũ */
const opened = <T>(fn: () => T): T => {
  const was = CHAPTERS[4].hidden;
  delete CHAPTERS[4].hidden;
  try { return fn(); } finally { if (was) CHAPTERS[4].hidden = was; }
};
const FATES = ['saved', 'slain', undefined] as const;
const last = <K extends ServerMsg['t']>(list: ServerMsg[], t: K) => list.findLast((m) => m.t === t) as Extract<ServerMsg, { t: K }>;

/** phòng có từng này người, mỗi người gửi hồ sơ của mình bằng đúng tin máy họ gửi; `tigers` là giá trị thô của `fate` */
function party(tigers: readonly unknown[], chapter: ChapterId = 4, force?: string) {
  const clock = { now: 0 }, room = makeDungeon({ force, seed: () => 7 }).room('TEST', clock, { chapter }), got: ServerMsg[][] = [];
  const add = (tiger: unknown) => {
    const id = got.length + 1, list: ServerMsg[] = [], p = new Player(id, `P${id}`, 0, false, (s) => list.push(JSON.parse(s)));
    got.push(list); room.join(p);
    const m = parseRaw(JSON.stringify({ t: 'cls', c: p.cls, fate: tiger }));
    if (m) room.handle(p, m);
    return p;
  };
  const players = tigers.map(add);
  return { clock, room, g: room.game as Game, got, players, add, run: (sec: number) => { for (let i = 0; i < sec * 60; i++) { clock.now += 1 / 60; room.tick(); } } };
}
const finish = (g: Game, win: boolean) => (g as unknown as { finish(win: boolean): void }).finish(win);

describe('chương 4 còn ẩn', () => {
  /** mọi đường một người chơi có: lúc tạo phòng, lúc đổi cài đặt, danh sách phòng, bấm đi tiếp từ chương 3, bản lưu */
  const tries = () => {
    const room = makeDungeon().room('TEST', { now: 0 }, { chapter: 4 }), p = new Player(1, 'An', 0, false), made = room.settings.chapter;
    room.join(p);
    room.handle(p, parseRaw('{"t":"settings","settings":{"chapter":4}}')!);
    const set = room.settings.chapter, listed = room.listing().chapter;
    room.handle(p, { t: 'settings', settings: { chapter: 3 } });
    room.start(); room.game.enterFloor(lastFloor(3)); room.game.nextFloor();
    room.handle(p, { t: 'next' });
    const t = party(['saved'], 4, 'c4:2'); t.room.start();
    const back = makeDungeon().room('TEST', { now: 0 }, {});
    back.players.set(1, new Player(1, 'An', 0, false)); back.restore(JSON.parse(JSON.stringify(t.room.save())));
    return [made, set, listed, room.game.chapter, back.game.phase];
  };
  it('người chơi thường không vào được bằng đường nào; bỏ cờ ẩn là mọi đường tự mở', () => {
    expect(openChapters()).not.toContain(4);
    expect(nextChapter(3)).toBeUndefined();
    expect(tries()).toEqual([1, 1, 1, 3, 'lobby']);
    opened(() => { expect([openChapters().includes(4), nextChapter(3)]).toEqual([true, 4]); expect(tries()).toEqual([4, 4, 4, 4, 'floor']); });
  });
  it('?thu=c4: không nói gì thì cọp đã được cứu ở mọi tầng, none là chưa từng gặp', () => {
    for (const n of [1, 2, 3]) expect([`c4:${n}`, `c4:${n}:slain`, `c4:${n}:none`].map((s) => testEntry(s))).toEqual([{ chapter: 4, floor: n, fate: 'saved' }, { chapter: 4, floor: n, fate: 'slain' }, { chapter: 4, floor: n, fate: undefined }]);
    expect(testEntry('c4')).toEqual({ chapter: 4, floor: 1, fate: 'saved' });
  });
  it.each([1, 2, 3].flatMap((n) => FATES.map((f) => [n, f ?? 'none'] as const)))('?thu=c4:%i:%s: bot đi từ đó tới màn kết thắng, số phận còn nguyên', (n, f) => {
    const t = setupRun(['warrior'], 1000, 0, `c4:${n}:${f}`), fate = f === 'none' ? undefined : f;
    expect([t.g.chapter, t.g.n, t.g.fate]).toEqual([4, n, fate]);
    for (let i = 0; i < 60 * 60 * 15 && t.g.running; i++) { for (const b of t.bots) b.p.hp = b.p.mhp; t.tick(); t.events.length = 0; }
    expect([t.g.phase, t.g.won, t.g.fate]).toEqual(['over', true, fate]);
  }, 120_000);
  it('bot đi trọn chương 4 ở mọi cỡ nhóm, không kẹt', () => {
    for (const size of [1, 2, 3, 4]) { const r = play(CLASS_IDS.slice(0, size), 1000, 0, 30 * 60, false, 4); expect([r.stuck, r.win], `${size} người`).toEqual(['', true]); }
  }, 120_000);
});

describe('số phận con cọp lúc bắt đầu chương 4', () => {
  /** phòng thường, chương 4 đã mở; trả số phận và tên người từng cứu */
  const settle = (tigers: readonly unknown[]) => opened(() => { const t = party(tigers); t.room.start(); return [t.g.chapter, t.g.fate, t.g.savers]; });
  it.each([
    ['một mình, đã cứu', ['saved'], 'saved', ['P1']],
    ['một mình, đã giết', ['slain'], 'slain', []],
    ['số đông người từng chọn', ['slain', 'slain', 'saved'], 'slain', ['P3']],
    ['người chưa chọn không tính', [undefined, 'slain', undefined, undefined], 'slain', []],
    ['hoà thì cứu', ['slain', 'saved'], 'saved', ['P2']],
    ['hoà hai hai', ['slain', 'saved', 'saved', 'slain'], 'saved', ['P2', 'P3']],
    ['không ai từng gặp', [undefined, undefined], undefined, []],
    ['giá trị rác', ['SAVED', 1, { fate: 'slain' }, ['slain']], undefined, []],
  ] as const)('%s', (_name, tigers, fate, savers) => { expect(settle(tigers)).toEqual([4, fate, savers]); });

  it('đi tiếp từ chương 3 thì lấy số phận của lượt vừa xong, không theo hồ sơ cũ', () => {
    opened(() => {
      const t = party(['slain', 'slain', undefined], 3);
      t.room.start(); t.g.enterFloor(3); t.g.fate = 'saved'; finish(t.g, true);
      t.room.handle(t.players[0], { t: 'next' });
      expect([t.g.chapter, t.g.n, t.g.fate, t.g.savers]).toEqual([4, 1, 'saved', ['P1', 'P2', 'P3']]);
    });
  });
  it('xong chương 3 rồi về sảnh chọn chương 4 trong cùng phòng: theo lựa chọn mới nhất', () => {
    opened(() => {
      const t = party(['saved'], 3);
      t.room.start(); t.g.enterFloor(3); t.g.fate = 'slain'; finish(t.g, false);
      t.room.handle(t.players[0], { t: 'again' });
      t.room.handle(t.players[0], { t: 'settings', settings: { chapter: 4 } });
      t.room.start();
      expect([t.g.chapter, t.g.fate]).toEqual([4, 'slain']);
    });
  });
  it('tin không kèm hồ sơ (chọn tướng trên điện thoại) không xoá hồ sơ đã gửi; chương khác không nhận số phận từ hồ sơ', () => {
    opened(() => {
      const t = party(['slain']);
      t.room.handle(t.players[0], { t: 'cls', c: 'mage' }); t.room.start();
      expect([t.players[0].cls, t.g.fate]).toEqual(['mage', 'slain']);
    });
    for (const ch of [1, 2, 3] as const) { const t = party(['slain'], ch); t.room.start(); expect([t.g.chapter, t.g.fate, t.g.savers], `chương ${ch}`).toEqual([ch, undefined, []]); }
  });
  it('người vào muộn hay gửi lại hồ sơ giữa lượt không làm đổi, nhưng tính cho lượt sau', () => {
    opened(() => {
      const t = party(['slain']); t.room.start();
      const late = t.add('saved'), cls = late.cls;
      t.room.handle(t.players[0], { t: 'cls', c: 'circe', fate: 'saved' });
      expect([t.g.fate, t.g.savers, late.cls, t.players[0].cls]).toEqual(['slain', [], cls, 'warrior']);
      t.g.enterFloor(2);
      expect(t.g.fate).toBe('slain');
      t.room.stop(); t.room.start();
      expect([t.g.fate, t.g.savers]).toEqual(['saved', ['P1', 'P2']]);
    });
  });
  it.each(FATES)('%s: còn nguyên sau sang tầng, vào lại, cả nhóm gục, lưu rồi khôi phục', (fate) => {
    opened(() => {
      const t = party([fate, undefined]), savers = fate === 'saved' ? ['P1'] : [];
      t.room.start();
      const now = (r: Room) => [r.game.chapter, r.game.n, r.game.fate, r.game.savers];
      t.g.nextFloor(); t.g.enterFloor(2);
      expect(now(t.room)).toEqual([4, 2, fate, savers]);
      // cả nhóm gục: mất một lửa hồn rồi đứng dậy ở cửa phòng
      const souls = t.g.souls;
      for (const p of t.players) { p.hp = 0; p.life = 'ghost'; }
      t.run(3);
      expect([t.g.souls, t.players.map((p) => p.life), ...now(t.room)]).toEqual([souls - 1, ['up', 'up'], 4, 2, fate, savers]);
      // vào lại: máy nhận đủ để vẽ
      t.got[1].length = 0; t.players[1].resumed(); t.room.resume(t.players[1]);
      const m = last(t.got[1], 'floor');
      expect([m.ch, m.n, m.fate, m.savers]).toEqual([4, 2, fate, fate === 'saved' ? savers : undefined]);
      // tiến trình khởi động lại: người chơi mới tinh, chưa ai gửi lại hồ sơ
      const r = makeDungeon().room('TEST', { now: 0 }, {});
      for (const p of t.players) r.players.set(p.id, new Player(p.id, p.name, 0, false));
      r.restore(JSON.parse(JSON.stringify(t.room.save())));
      expect(now(r)).toEqual([4, 2, fate, savers]);
      r.stop(); r.start();
      expect(r.game.fate).toBe(fate);
    });
  });
  it('qua lane như máy thật: hồ sơ gửi lên bằng chuỗi JSON, mã số phận đi tới tin dựng tầng', () => {
    opened(() => {
      const got: ServerMsg[] = [], l = lane(makeDungeon()), c = l.connect({ send: (s) => got.push(JSON.parse(s)), close: () => {}, open: true, backlog: () => 0 });
      const send = (m: object) => c.message(JSON.stringify(m));
      send({ t: 'hello', name: 'An', skin: 0 }); send({ t: 'create', settings: { chapter: 4 } });
      send({ t: 'cls', c: 'archer', fate: 'saved' }); send({ t: 'start' });
      expect(last(got, 'floor')).toMatchObject({ ch: 4, n: 1, fate: 'saved', savers: ['An'] });
    });
  });
});

describe('số phận con cọp khi chơi chung một màn hình', () => {
  afterEach(() => vi.unstubAllGlobals());
  /** hồ sơ của máy làm màn hình, và thẻ từng điện thoại gửi lên (undefined = điện thoại không trả lời) */
  const couch = (tv: Fate | undefined, cards: readonly unknown[]) => opened(() => {
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'dungeon.stats' && tv ? JSON.stringify({ runs: 1, tigerLast: tv === 'saved' ? 1 : 2 }) : null), setItem: () => {} });
    const pads = new Map<number, Pad>(), asked: unknown[] = [], host: PadHost = { code: 'ABCD', url: 'x', pads, onChange: () => {}, onMsg: () => {}, close: () => {} };
    const net = new CouchNet(() => host, { seed: () => 7 });
    net.settings.chapter = 4; net.open(); net.settings.chapter = 4;
    cards.forEach((card, i) => {
      const pad: Pad = { id: i + 1, name: `M${i + 1}`, skin: 0, route: 'direct', view: new PadView(), send: (m) => { if (m.t === 'card?') asked.push(m); }, show: () => {}, stats: () => ({ got: 0, lost: 0, rtt: null }) };
      pads.set(pad.id, pad); host.onChange();
      if (card !== undefined) host.onMsg(pad, { t: 'card', ...{ card } });
    });
    const cls = net.info!.players.map((p) => p.cls);
    net.send({ t: 'start' });
    const g = (net as unknown as { lane: { rooms: Map<string, { game: Game }> } }).lane.rooms.values().next().value!.game;
    expect(asked).toEqual(cards.map(() => ({ t: 'card?', game: 'dungeon' })));
    expect([g.chapter, g.players().map((p) => p.cls)]).toEqual([4, cls]);
    return [g.fate, g.savers];
  });
  it.each([
    ['điện thoại không có hồ sơ thì theo máy làm màn hình', 'slain', [undefined, {}], 'slain', []],
    ['điện thoại có hồ sơ riêng thì dùng hồ sơ đó', 'slain', [{ fate: 'saved' }, { fate: 'saved' }, undefined], 'saved', ['M1', 'M2']],
    ['thẻ rác thì bỏ qua', 'saved', [{ fate: 'x' }, null, 5], 'saved', ['M1', 'M2', 'M3']],
    ['không máy nào có hồ sơ', undefined, [undefined, {}], undefined, []],
  ] as const)('%s', (_name, tv, cards, fate, savers) => { expect(couch(tv, cards)).toEqual([fate, savers]); });
});

describe('phần thưởng của chương 3 không tràn sang', () => {
  it('máu tối đa và hệ số sát thương ở từng chương', () => {
    const mhp = (force: string) => setupRun(['mage'], 5, 1, force).bots[0].p.mhp - CLASSES.mage.hp;
    expect([mhp('c3:3:saved'), mhp('c4:3:saved'), mhp('c4:3:slain'), mhp('c4:3:none')]).toEqual([TIGER.heart, 0, 0, 0]);
    expect([fangOf('slain', 3), fangOf('slain', 4), fangOf('saved', 4), fangOf(undefined, 4)]).toEqual([TIGER.fang, FOX.debt.fang, 1, 1]);
  });
  it('mỗi số phận một lời kết, kể cả khi chưa từng gặp cọp', () => {
    const all = FATES.flatMap((fate) => [true, false].map((win) => endOf({ chapter: 4, win, fate })?.text));
    expect(all).not.toContain(undefined);
    expect(new Set(all).size).toBe(6);
  });
  it('ảnh kết, ảnh trùm có ô thật trong tấm icon và không mượn của chương 3', () => {
    const own = [CHAPTERS[4].node!, BOSS_UI.fox!.face, ...FATES.map((fate) => endOf({ chapter: 4, win: true, fate })!.pic)];
    const old = [CHAPTERS[3].node!, BOSS_UI.treant!.face, BOSS_UI.tiger!.face, ...(['saved', 'slain'] as const).map((fate) => endOf({ chapter: 3, win: true, fate })!.pic)];
    for (const p of own) { expect(PICS, p).toContain(p); expect(old, p).not.toContain(p); }
    expect(new Set(own.slice(2)).size).toBe(3);
  });
});

describe('thành tích chương 4', () => {
  const stats = [{ id: 1, name: 'An', cls: 'mage' as const, dmg: 0, heal: 0, taken: 0, kills: 0, downs: 0, revives: 0, combos: 0 }];
  // ghi bằng đúng mã của `main` trước khi có chương 4 (b75ad93): một lượt thắng chương 1 và một lượt thắng chương 3 sau khi giết cọp
  const SAVE = '{"runs":2,"wins":1,"wins2":0,"deepest":3,"deepest2":0,"combos":9,"kills":80,"revives":1,"treant":1,"treantDeep":3,"tigerSaved":0,"tigerSlain":1,"tigerLast":2,"last":"[true,3,700,[{\\"id\\":1,\\"name\\":\\"An\\",\\"cls\\":\\"mage\\",\\"dmg\\":0,\\"heal\\":0,\\"taken\\":0,\\"kills\\":30,\\"downs\\":0,\\"revives\\":0,\\"combos\\":4}],3]"}';
  const SIG = '{"runs":2,"wins":1,"wins2":0,"deepest":3,"combos":9,"kills":80,"revives":1,"treant":1,"treantDeep":3,"tigerSlain":1,"tigerLast":2}';
  const OLD = ['Hạ Vua Xương', 'Hạ Mộc Tinh', 'Nợ của rừng'], NEW = ['Hạ Hồ Tinh', 'Ơn đền nghĩa trả', 'Trả nợ cho rừng'];
  const store = (init: string) => { const m = new Map([['dungeon.stats', init]]); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }); };
  const now = () => JSON.parse(cloudSave.read()!), got = () => progress()!.badges!.filter((b) => b.got).map((b) => b.name);
  let time = 0;
  const run = (win: boolean, fate?: Fate, floor = 3) => recordRun({ chapter: 4, win, floor, time: ++time, stats, fate }, 1);
  afterEach(() => vi.unstubAllGlobals());

  it('bản lưu cũ thật: huy hiệu, lời tóm tắt và chữ ký đồng bộ y như trước, kể cả sau khi ghi lại', () => {
    store(SAVE);
    const check = () => expect([cloudSave.sig(cloudSave.read()!), cloudSave.summary(cloudSave.read()!), got(), lastFate()]).toEqual([SIG, '2 lượt, thắng 2', OLD, 'slain']);
    check(); expect(cloudSave.write(JSON.parse(SAVE))).toBe(true); check();
  });
  it('thắng hay thua chương 4 không đổi lựa chọn với cọp, không cộng vào trường và huy hiệu chương khác', () => {
    store(SAVE);
    const { runs: _, last: __, ...before } = JSON.parse(SAVE);
    run(false, 'saved', 2); run(true, 'saved'); run(true, 'saved'); run(true);
    expect(now()).toMatchObject({ ...before, runs: 6, fox: 3, foxDeep: 3, foxSaved: 2, foxSlain: 0 });
    expect([lastFate(), padCard()]).toEqual(['slain', { fate: 'slain' }]);
    opened(() => expect(got()).toEqual([...OLD, 'Hạ Hồ Tinh', 'Ơn đền nghĩa trả']));
  });
  it('ba huy hiệu chỉ hiện khi chương đã mở; bản cũ của game ghi lên cloud không làm mất', () => {
    store(SAVE); run(true, 'slain');
    const shown = () => progress()!.badges!.filter((b) => NEW.includes(b.name)).map((b) => b.got);
    expect(shown()).toEqual([]);
    opened(() => expect(shown()).toEqual([true, false, true]));
    const { fox: _a, foxDeep: _b, foxSaved: _c, foxSlain: _d, ...old } = now();
    expect(cloudSave.write({ ...old, runs: 9 })).toBe(true);
    expect(now()).toMatchObject({ runs: 9, fox: 1, foxDeep: 3, foxSlain: 1 });
  });
});
