import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PadView } from '@hub/core/pad/wire.ts';
import type { PadUi } from '@hub/core/pad/ui.ts';
import type { Pad, PadHost } from '@hub/core/pad/screen.ts';
import { CLASS_IDS, DT } from '../shared/config.ts';
import { lastFloor } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import type { ObjDef, ServerMsg } from '../shared/types.ts';
import { World } from '../shared/world.ts';
import { CouchNet } from '../client/src/couch/net.ts';
import { PAD } from '../client/src/couch/drive.ts';
import { hurtPlayer } from '../server/combat.ts';
import type { Game } from '../server/game.ts';
import { phone } from './couch-phone.ts';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function setup(n: number) {
  const pads = new Map<number, Pad & { route: Pad['route']; ui: PadUi | null; buzz: string[] }>();
  const host: PadHost = { code: 'ABCD', url: 'x', pads, onChange: () => {}, onMsg: () => {}, close: () => {} };
  const net = new CouchNet(() => host, { seed: () => 7 }), got: ServerMsg[] = [];
  let world: World | null = null, objs: ObjDef[] = [];
  net.onMsg = (m) => {
    got.push(m);
    if (m.t === 'floor') { const f = buildFloor(m.n, m.seed, m.size, m.ch); world = new World(f); objs = f.objs; }
  };
  net.ctx = () => ({ world, camYaw: Math.PI / 4, aspect: 16 / 9, objs, live: true });
  net.open();
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec / DT); i++) { vi.advanceTimersByTime(17); net.tick(DT); } };
  const add = (id: number) => {
    const view = new PadView(), p = phone((b) => view.feed(b));
    p.send();
    pads.set(id, { id, name: `M${id}`, skin: 0, route: 'direct', view, ui: null, buzz: [], send(m) { this.buzz.push(m.t); }, show(ui) { this.ui = ui; }, stats: () => ({ got: 0, lost: 0, rtt: null }) });
    host.onChange(); run(DT);
    return p;
  };
  const phones = Array.from({ length: n }, (_, i) => add(i + 1));
  const pick = (id: number, v: string) => { host.onMsg(pads.get(id)!, { t: 'pick', id: v } as { t: string }); run(DT); };
  const start = (first = 0) => { phones.forEach((_, i) => pick(i + 1, CLASS_IDS[(first + i) % 4])); phones[0].tap(PAD.go); run(0.1); };
  return { net, host, pads, got, phones, add, run, pick, start };
}
const me = (t: ReturnType<typeof setup>, pad: number) => t.net.snap!.p.find((p) => p.id === t.net.seats.get(pad)!.id)!;

describe('CouchNet', () => {
  it('bốn ghế, điện thoại thứ năm được báo đầy; chọn class rồi xuống hầm', () => {
    const t = setup(5);
    expect(t.net.seats.size).toBe(4);
    expect(t.pads.get(5)!.ui).toMatchObject({ v: 'note', title: 'Phòng đủ 4 người' });
    expect(t.pads.get(1)!.ui).toMatchObject({ v: 'choose' });
    t.start();
    expect(t.net.info!.phase).toBe('floor');
    expect(t.net.info!.players.map((p) => p.cls)).toEqual(CLASS_IDS.slice(0, 4));
    expect(t.got.filter((m) => m.t === 'floor')).toHaveLength(1);
    expect(t.pads.get(2)!.ui).toMatchObject({ v: 'play', stick: 'all' });
    const n = t.got.filter((m) => m.t === 's').length;
    t.run(1);
    expect(t.got.filter((m) => m.t === 's').length - n).toBe(60);
  });
  it('bấm Tiếng gầm sớm 0,1 giây so với lúc hồi xong thì vẫn ra đúng một lần, sớm 0,3 giây thì không', () => {
    for (const [early, times] of [[0.1, 1], [0.3, 0]]) {
      const t = setup(1);
      t.start(); t.run(0.5);
      const g = (t.net as unknown as { lane: { rooms: Map<string, { game: Game }> } }).lane.rooms.values().next().value!.game, p = g.players()[0];
      p.cd.r = g.now + 1; t.run(1 - early);
      const from = t.got.length;
      t.phones[0].press(PAD.r); t.run(0.6);
      const casts = t.got.slice(from).flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e) => e.k === 'skill' && e.s === 'r');
      expect([early, casts.length]).toEqual([early, times]);
    }
  });
  it('điện thoại của người gục: một mình hay cả nhóm gục thì không bảo chờ đồng đội', () => {
    for (const [n, down, label] of [[1, [1], 'Không còn ai cứu'], [2, [1], 'Chờ đồng đội cứu'], [2, [1, 2], 'Không còn ai cứu']] as const) {
      const t = setup(n);
      t.start(); t.run(0.5);
      const g = (t.net as unknown as { lane: { rooms: Map<string, { game: Game }> } }).lane.rooms.values().next().value!.game;
      for (const pad of down) hurtPlayer(g, g.players().find((p) => p.id === t.net.seats.get(pad)!.id)!, 9999, { pure: true });
      t.run(0.2);
      const ui = t.pads.get(1)!.ui!;
      expect([n, down.length, ui.v === 'play' && ui.buttons.find((b) => b.i === PAD.act)?.label]).toEqual([n, down.length, label]);
    }
  });
  it('chuột phải của Cung thủ và Pháp sư cũng nhớ cú bấm sớm; Pháp sư bấm đúp thì đổi hai nguyên tố', () => {
    for (const [cls, early, times] of [['archer', 0.1, 1], ['archer', 0.3, 0], ['mage', 0.1, 1], ['mage', 0.2, 1]] as const) {
      const t = setup(1);
      t.start(CLASS_IDS.indexOf(cls)); t.run(0.5);
      const g = (t.net as unknown as { lane: { rooms: Map<string, { game: Game }> } }).lane.rooms.values().next().value!.game, p = g.players()[0];
      p.cd.b = g.now + 1; t.run(1 - early);
      const from = t.got.length;
      t.phones[0].tap(PAD.b); t.run(0.6);
      const casts = t.got.slice(from).flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e) => e.k === 'skill' && e.s === 'b');
      expect([cls, early, casts.length]).toEqual([cls, early, times]);
    }
  });
  it('mỗi ghế đi theo cần của mình ngay trong tick đó', () => {
    const t = setup(2);
    t.start();
    const a = me(t, 1), b = me(t, 2);
    t.phones[1].stick(1, 0);
    t.run(DT);
    expect(me(t, 2).x).not.toBe(b.x);
    expect([me(t, 1).x, me(t, 1).z]).toEqual([a.x, a.z]);
  });
  it('ghế đầu rời giữa trận: tầng không dựng lại, hình vẫn chạy bằng ghế khác', () => {
    const t = setup(3);
    t.start();
    t.pads.delete(1); t.host.onChange(); t.run(0.5);
    expect(t.net.seats.size).toBe(2);
    expect(t.got.filter((m) => m.t === 'floor')).toHaveLength(1);
    expect(t.net.snap!.p).toHaveLength(2);
    const n = t.got.length;
    t.run(0.5);
    expect(t.got.length).toBeGreaterThan(n + 20);
  });
  it('mức khó và chương chọn trên màn hình lớn khi chưa ai vào được áp cho phòng, mọi người rời rồi vào lại vẫn giữ', () => {
    const t = setup(0);
    t.net.send({ t: 'settings', settings: { level: 2 } });
    t.net.send({ t: 'settings', settings: { chapter: 2 } });
    expect(t.net.settings).toEqual({ level: 2, chapter: 2 });
    t.add(1);
    expect(t.net.info!.settings).toEqual({ level: 2, chapter: 2 });
    // đổi khi đã có phòng rồi mọi người rời: phải giữ bản mới nhất, không phải bản chọn lúc trống
    t.net.send({ t: 'settings', settings: { level: 0 } }); t.run(0.1);
    t.pads.delete(1); t.host.onChange(); t.run(0.1);
    expect(t.net.info).toBeNull();
    t.add(2);
    expect(t.net.info!.settings).toEqual({ level: 0, chapter: 2 });
  });
  it('thắng chương 1: nút lớn của chủ phòng là Đi tiếp sang chương 2, khách bấm không được', () => {
    const t = setup(2);
    t.start();
    const g = (t.net as unknown as { lane: { rooms: Map<string, { game: Game }> } }).lane.rooms.values().next().value!.game;
    g.enterFloor(lastFloor(1)); g.nextFloor(); t.run(0.2);
    expect(t.pads.get(1)!.ui).toMatchObject({ buttons: [{ label: 'Đi tiếp' }, { label: 'Chơi lại' }] });
    expect(t.pads.get(1)!.ui).not.toHaveProperty('big');
    t.phones[1].tap(PAD.go); t.run(0.2);
    expect([g.phase, g.chapter]).toEqual(['over', 1]);
    t.phones[0].tap(PAD.go); t.run(0.2);
    expect([g.phase, g.chapter, g.n]).toEqual(['floor', 2, 1]);
    expect(t.got.filter((m) => m.t === 'floor').at(-1)).toMatchObject({ ch: 2, n: 1 });
  });
  it('rớt 6 giây rồi nối lại vẫn là nhân vật cũ', () => {
    const t = setup(2);
    t.start();
    const id = t.net.seats.get(1)!.id, cls = me(t, 1).cls;
    t.pads.get(1)!.route = null;
    t.run(6);
    expect(t.net.seats.get(1)!.link).toBeNull();
    expect(t.net.info!.players.find((p) => p.id === id)!.away).toBe(true);
    t.pads.get(1)!.route = 'relay';
    t.run(0.5);
    expect([t.net.seats.get(1)!.id, me(t, 1).cls, t.net.info!.players.length]).toEqual([id, cls, 2]);
    expect(t.net.info!.players.find((p) => p.id === id)!.away).toBe(false);
    expect(t.got.filter((m) => m.t === 'floor')).toHaveLength(1);
  });
  it('hai cú bấm trong một khung thành hai lần lướt', () => {
    const t = setup(1);
    t.start();
    t.phones[0].tap(PAD.dash);
    t.run(1.2);
    const dashes = () => t.got.flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e) => e.k === 'dash').length;
    expect(dashes()).toBe(1);
    t.phones[0].tap(PAD.q);
    t.phones[0].tap(PAD.r); t.phones[0].tap(PAD.r);
    t.run(0.3);
    expect(t.got.flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e) => e.k === 'skill').map((e) => (e as { s: string }).s).sort()).toEqual(['q', 'r']);
  });
  it('tạm dừng từ điện thoại: đồng hồ đứng; chơi tiếp và về sảnh', () => {
    const t = setup(2);
    t.start();
    t.phones[1].tap(PAD.menu); t.run(0.1);
    expect(t.net.paused).toBe(true);
    const at = t.net.time;
    t.run(1);
    expect(t.net.time).toBe(at);
    expect(t.pads.get(1)!.ui).toMatchObject({ v: 'play', buttons: [{ label: 'Chơi tiếp' }, { label: 'Về sảnh' }, {}, {}, {}] });
    t.phones[1].tap(PAD.alt); t.run(0.2);
    expect([t.net.paused, t.net.info!.phase]).toEqual([false, 'lobby']);
  });
  it('nhóm và một người lẻ cùng đẩy ra hai phía: 4 giây thì người lẻ về với nhóm, nhóm không bị dời', () => {
    const t = setup(3);
    t.start(); t.run(0.5);
    const room = (t.net as unknown as { lane: { rooms: Map<string, { players: Map<number, { m: { x: number; z: number } }> }> } }).lane.rooms.values().next().value!;
    const m = (pad: number) => room.players.get(t.net.seats.get(pad)!.id)!.m, gap = () => Math.hypot(m(3).x - m(1).x, m(3).z - m(1).z);
    const warped: number[] = []; let after = 99; t.net.onWhere = (id) => { warped.push(id); after = gap(); };
    // người 3 cách 20 m về phía dưới màn hình
    m(3).x = m(1).x + 14; m(3).z = m(1).z + 14; t.run(DT);
    t.phones[0].stick(0, 1); t.phones[1].stick(0, 1); t.phones[2].stick(0, -1);
    t.run(3);
    expect([warped, gap() > 15]).toEqual([[], true]);
    t.run(2);
    expect(warped).toEqual([t.net.seats.get(3)!.id]);
    expect(after).toBeLessThan(1);
  });
});
