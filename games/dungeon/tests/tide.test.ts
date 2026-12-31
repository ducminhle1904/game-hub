import { describe, expect, it } from 'vitest';
import { CLASS_IDS, DT, LEVEL, PUZZLE, TIDE } from '../shared/config.ts';
import { CHAPTERS } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { stepOpts } from '../shared/pace.ts';
import { grooveAt, inRect, inWater } from '../shared/tide.ts';
import { BTN } from '../shared/types.ts';
import type { ClassId, GameEvent, ServerMsg, TideState, V2 } from '../shared/types.ts';
import { World, newMove, step } from '../shared/world.ts';
import { waveList } from '../server/encounters.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import type { Foe } from '../server/sim.ts';

/** số của tầng này trong chương 2 */
const TIDAL = CHAPTERS[2].floors.findIndex((f) => f.build === 'tide') + 1;
/** Vào thẳng Giếng Ngập; `open` bỏ đợt quái và các trò để tự dàn cảnh trong một phòng. */
function setup(classes: ClassId[] = ['warrior'], seed = 17) {
  const clock = { now: 0 }, msgs: ServerMsg[][] = [];
  const room = new Room('TIDE', buildFloor, clock, { level: 1, chapter: 2 }, { seed: () => seed, force: `c2:${TIDAL}` });
  const add = (cls: ClassId) => {
    const got: ServerMsg[] = [], p = new Player(msgs.length + 1, 'P', 0, false, (s) => got.push(JSON.parse(s)));
    msgs.push(got); room.join(p); room.handle(p, { t: 'cls', c: cls });
    return p;
  };
  const players = classes.map(add), g = room.game;
  room.handle(players[0], { t: 'start' });
  const q = new Map<number, number>();
  const tick = () => { clock.now += DT; room.tick(); };
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec / DT); i++) tick(); };
  const send = (p: Player, b: number, aim: V2, mx = 0, mz = 0) => {
    const n = (q.get(p.id) ?? 0) + 1;
    q.set(p.id, n);
    room.handle(p, { t: 'in', i: [{ q: n, mx, mz, yaw: Math.atan2(aim.x - p.m.x, aim.z - p.m.z), b, ax: aim.x, az: aim.z }] });
  };
  const press = (p: Player, b: number, aim: V2) => { send(p, b, aim); tick(); send(p, 0, aim); tick(); };
  const place = (p: Player, x: number, z: number) => { p.m = newMove({ x, z }); };
  const events = (i = 0): GameEvent[] => msgs[i].flatMap((m) => (m.t === 's' ? m.ev ?? [] : []));
  const at = (name: string) => g.floor.rooms.find((r) => r.name === name)!;
  const mid = (name: string) => { const r = at(name); return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }; };
  const open = (name: string) => {
    g.parts.list = g.parts.list.filter((x) => !['Encounters', 'Director'].includes(x.constructor.name));
    const r = at(name), c = mid(name);
    g.active = r;
    players.forEach((p, i) => place(p, c.x + i, c.z + 1.8));
    tick();
    return r;
  };
  /** chạy tới lúc phòng ở bước này */
  const until = (name: string, st: TideState['st'], limit = 40) => { const id = at(name).id; for (let t = 0; t < limit && g.tides.get(id)?.st !== st; t += DT) tick(); expect(g.tides.get(id)?.st).toBe(st); };
  const objs = (name: string, kind: string) => g.floor.objs.filter((o) => o.kind === kind && o.room === at(name).id).map((o) => g.obj(o.id));
  /** quái đứng yên tại chỗ, không đánh */
  const dummy = (kind: Foe['kind'], x: number, z: number, name: string) => { const f = g.spawn(kind, x, z, at(name).id); f.spawn = 0; f.stun = 1e9; return f; };
  return { room, g, clock, players, add, tick, run, send, press, place, events, at, mid, open, until, objs, dummy };
}

describe('nhịp nước', () => {
  it('cạn, báo trước 1,5 giây rồi mới ngập, rồi lại cạn', () => {
    const t = setup(), r = t.open('Sảnh Triều'), seen: [string, number][] = [];
    for (let i = 0; i < 20 / DT; i++) { t.tick(); const s = t.g.tides.get(r.id)!.st; if (seen.at(-1)?.[0] !== s) seen.push([s, t.g.now]); }
    expect(seen.map((x) => x[0]).slice(0, 4)).toEqual(['dry', 'warn', 'flood', 'dry']);
    expect(seen[2][1] - seen[1][1]).toBeCloseTo(TIDE.warn, 1);
    expect(seen[3][1] - seen[2][1]).toBeCloseTo(TIDE.flood, 1);
  });
  it('phòng đầu dâng nước để xem trước, phòng xong thì cạn hẳn', () => {
    const t = setup();
    t.run(TIDE.dry + TIDE.warn + 0.2);
    expect(t.g.tides.get(t.at('Bến Nước').id)!.st).toBe('flood');
    const r = t.open('Sảnh Triều');
    t.until('Sảnh Triều', 'flood');
    t.g.clear(r, 'clear');
    t.tick();
    expect(t.g.tides.get(r.id)).toMatchObject({ st: 'dry', until: 0 });
  });
  it('chỉ rãnh đang ngập làm chậm, và máy đoán đi qua rãnh khớp server trong 1 cm', () => {
    const t = setup(), p = t.players[0];
    t.open('Sảnh Triều'); t.until('Sảnh Triều', 'flood');
    const r = t.at('Sảnh Triều'), c = t.mid('Sảnh Triều'), g = t.g.floor.tide!.grooves.find((q) => q.room === r.id && q.x1 - q.x0 > 20)!;
    const x = c.x + 4, from = g.z0 - 1.5;
    t.place(p, x, from);
    const ghost = newMove({ x, z: from }), w = new World(t.g.floor);
    let slow = 0, fast = 0;
    for (let i = 0; i < 80; i++) {
      const before = p.m.z;
      t.send(p, 0, { x, z: from + 20 }, 0, 1); t.tick();
      step(w, ghost, { ...p.last!, mz: 1 }, stepOpts({ cls: 'warrior', st: 0, carry: false, boons: [], b: 0, guard: 100, wet: inWater(t.g.floor, t.g.tides, ghost.x, ghost.z, t.g.now) }));
      expect(Math.hypot(ghost.x - p.m.x, ghost.z - p.m.z)).toBeLessThan(0.01);
      if (i > 20) { if (grooveAt(t.g.floor, x, before)) slow = p.m.z - before; else fast = p.m.z - before; }
    }
    expect(slow / fast).toBeCloseTo(TIDE.slow, 2);
  });
  it('quái trong rãnh bị ướt đúng một lần mỗi con nước', () => {
    const t = setup();
    t.open('Sảnh Triều');
    const c = t.mid('Sảnh Triều'), f = t.dummy('minion', c.x, c.z + 4, 'Sảnh Triều'), dry = t.dummy('minion', c.x + 5, c.z, 'Sảnh Triều');
    t.until('Sảnh Triều', 'flood'); t.tick();
    expect(f.wet).toBeGreaterThan(t.g.now);
    expect(dry.wet).toBe(0);
    f.wet = 0; t.run(1);
    expect(f.wet).toBe(0);
    t.until('Sảnh Triều', 'dry'); t.until('Sảnh Triều', 'flood'); t.tick();
    expect(f.wet).toBeGreaterThan(t.g.now);
  });
  it('người vào lại giữa lúc ngập nhận đúng trạng thái nước', () => {
    const t = setup(['warrior', 'mage']), r = t.open('Sảnh Triều');
    t.until('Sảnh Triều', 'flood');
    const before = t.events(1).length;
    t.room.resume(t.players[1]); t.run(0.2);
    expect(t.events(1).slice(before)).toContainEqual(expect.objectContaining({ k: 'tide', room: r.id, st: 'flood', until: expect.any(Number) }));
  });
});

describe('Trụ Sấm và cần cống', () => {
  for (const cls of CLASS_IDS) for (const how of ['đòn thường', 'phím E'] as const) {
    it(`${cls} kích trụ bằng ${how}: quái ướt bị giật sau 0,8 giây, người không sao`, () => {
      const t = setup([cls]), p = t.players[0];
      t.open('Sảnh Triều');
      const [o] = t.objs('Sảnh Triều', 'pylon'), c = t.mid('Sảnh Triều'), f = t.dummy('guard', c.x, c.z - 4, 'Sảnh Triều');
      f.hp = f.mhp = 1000;
      t.place(p, o.x + Math.sign(o.x - c.x) * 1.7, o.z);
      expect(o.st).toBe(0);
      t.until('Sảnh Triều', 'flood'); t.run(0.1);
      expect(o.st).toBe(1);
      const hp = p.hp;
      t.press(p, how === 'phím E' ? BTN.USE : BTN.A, o); t.run(0.3);
      expect(o.st).toBe(2);
      expect(f.hp).toBe(f.mhp);
      t.run(TIDE.zap);
      expect(f.mhp - f.hp).toBeCloseTo(TIDE.pylon.dmg / LEVEL.hp[1]);
      expect([f.wet, o.st, p.hp]).toEqual([0, 0, hp]);
      expect(p.stats.combos).toBe(1);
    });
  }
  it('một cú giật ba quái chỉ đánh dấu con đầu để vẽ nhãn và vòng', () => {
    const t = setup(), p = t.players[0];
    t.open('Sảnh Triều');
    const [o] = t.objs('Sảnh Triều', 'pylon'), c = t.mid('Sảnh Triều');
    for (const dx of [-1.2, 0, 1.2]) { const f = t.dummy('guard', c.x + dx, c.z - 4, 'Sảnh Triều'); f.hp = f.mhp = 1000; }
    t.place(p, o.x + Math.sign(o.x - c.x) * 1.7, o.z);
    t.until('Sảnh Triều', 'flood'); t.run(0.1);
    t.press(p, BTN.USE, o); t.run(TIDE.zap + 0.3);
    expect(t.events().flatMap((e) => (e.k === 'react' ? [e.pylon] : []))).toEqual(['first', 'next', 'next']);
  });
  it('mỗi con nước trụ chỉ nổ một lần', () => {
    const t = setup(), p = t.players[0];
    t.open('Sảnh Triều');
    const [o] = t.objs('Sảnh Triều', 'pylon');
    t.place(p, o.x + 1.6, o.z);
    t.until('Sảnh Triều', 'flood');
    t.press(p, BTN.USE, o); t.run(1.5); t.press(p, BTN.USE, o); t.run(0.1);
    expect(t.events().filter((e) => e.k === 'zap')).toHaveLength(1);
  });
  it('cần cống giữ nước thêm 6 giây, một lần mỗi con nước', () => {
    const t = setup(), p = t.players[0], r = t.open('Hồ Dài');
    const [o] = t.objs('Hồ Dài', 'lever');
    t.place(p, o.x, o.z + 1.4);
    t.until('Hồ Dài', 'flood');
    const end = t.g.tides.get(r.id)!.until;
    t.press(p, BTN.USE, o); t.press(p, BTN.USE, o);
    expect(t.g.tides.get(r.id)!.until).toBeCloseTo(end + TIDE.lever);
  });
});

describe('Cá Xương và Thợ Kéo Chài', () => {
  it('nước cạn thì cá nằm yên, không đánh, ăn đòn gấp rưỡi', () => {
    const t = setup();
    t.open('Sảnh Triều');
    const c = t.mid('Sảnh Triều'), f = t.g.spawn('eel', c.x, c.z + 4, t.at('Sảnh Triều').id);
    f.spawn = 0;
    t.place(t.players[0], c.x + 3, c.z + 4);
    t.run(3);
    expect([f.x, f.z]).toEqual([c.x, c.z + 4]);
    expect(t.g.teles).toHaveLength(0);
    const hp = f.hp;
    t.g.hurtFoe(f, { by: null, dmg: 10 });
    expect(hp - f.hp).toBeCloseTo(10 * TIDE.stranded);
  });
  it('cá lao đánh được người trong rãnh và không bao giờ ra khỏi rãnh, kể cả khi bị hất', () => {
    const t = setup(), p = t.players[0], r = t.open('Sảnh Triều');
    const c = t.mid('Sảnh Triều'), f = t.g.spawn('eel', c.x - 8, c.z + 4, r.id);
    f.spawn = 0; f.hp = f.mhp = 1e6;
    let dashed = false;
    for (let i = 0; i < 40 / DT; i++) {
      if (i % 300 === 0) { f.kz = 14; p.hp = p.mhp; t.place(p, c.x + (i % 600 ? 0 : 3), c.z + (i % 900 ? -4 : 6.5)); }
      t.tick();
      dashed ||= !!f.leap;
      expect(grooveAt(t.g.floor, f.x, f.z, false, r.id), `${f.x},${f.z}`).toBeDefined();
    }
    expect(dashed).toBe(true);
    expect(p.stats.taken).toBeGreaterThan(0);
  });
  /** người kéo chài quăng một lần vào người đứng cách 6 m trên bệ khô */
  function cast(before?: (t: ReturnType<typeof setup>) => void, b = 0) {
    const t = setup(), p = t.players[0], r = t.open('Sảnh Triều'), c = t.mid('Sảnh Triều');
    const f = t.g.spawn('hooker', c.x - 3, c.z + 8, r.id);
    f.spawn = 0; f.ai.next = 0;
    t.place(p, c.x + 3, c.z + 8);
    before?.(t);
    const from = { x: p.m.x, z: p.m.z }, hp = p.hp;
    for (let i = 0; i < 1.8 / DT; i++) { t.send(p, b, f); t.tick(); }
    return { t, p, r, f, pulled: Math.hypot(p.m.x - from.x, p.m.z - from.z), lost: hp - p.hp };
  }
  it('móc trúng kéo người tối đa 5 m về phía rãnh', () => {
    const x = cast();
    expect(x.pulled).toBeGreaterThan(1);
    expect(x.pulled).toBeLessThanOrEqual(TIDE.hook.pull + 0.05);
    expect(x.lost).toBeGreaterThan(0);
  });
  it('khiên giơ đúng hướng chặn được móc', () => {
    expect(cast(undefined, BTN.B).pulled).toBeLessThan(0.3);
  });
  it('dây móc dừng ở cột: nấp ra sau cột thì không trúng', () => {
    const t = setup(), p = t.players[0], r = t.open('Sảnh Triều');
    const pillar = t.g.floor.solids.find((s) => s.hx === 0.75 && inRect({ ...r, room: r.id }, s.x, s.z))!;
    const f = t.g.spawn('hooker', pillar.x - 6, pillar.z, r.id);
    f.spawn = 0; f.ai.next = 0;
    t.place(p, pillar.x - 2, pillar.z);
    t.tick();
    const [aim] = t.g.teles;
    expect(aim.o.shape).toMatchObject({ k: 'line' });
    expect((aim.o.shape as { l: number }).l).toBeLessThan(6);
    t.place(p, pillar.x + 1.6, pillar.z);
    t.run(1.2);
    expect(p.hp).toBe(p.mhp);
  });
  it('quái đặc biệt tăng ít theo số người, mức Dễ còn ít hơn', () => {
    expect(waveList({ eel: 3 }, 4, 2)).toHaveLength(7);
    expect(waveList({ eel: 3 }, 4, 0)).toHaveLength(5);
    expect(waveList({ hooker: 1 }, 1, 0)).toHaveLength(1);
  });
});

describe('Phòng Cống', () => {
  function sluice(seed = 5) {
    const t = setup(['mage'], seed), r = t.open('Phòng Cống');
    const crates = t.objs('Phòng Cống', 'crate'), plates = t.objs('Phòng Cống', 'plate').sort((a, b) => a.x - b.x), [valve] = t.objs('Phòng Cống', 'valve');
    const low = t.g.floor.tide!.grooves.find((q) => q.room === r.id)!;
    /** đặt thùng vào rãnh dưới như người bưng tới */
    const drop = (i: number) => { const o = crates[i]; o.x = (low.x0 + low.x1) / 2 - 6 + i; o.z = (low.z0 + low.z1) / 2; t.g.setObj(o, 0, 0); };
    return { t, r, crates, plates, valve, drop };
  }
  it('một người giải được: thùng trôi theo van tới từng phiến thì song mở', () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = sluice(seed), p = s.t.players[0];
      s.drop(0); s.t.until('Phòng Cống', 'flood'); s.t.run(4.5);
      expect(s.plates[0].st, `hạt ${seed}`).toBe(1);
      s.t.until('Phòng Cống', 'dry');
      s.t.place(p, s.valve.x, s.valve.z + 1.3); s.t.press(p, BTN.USE, s.valve);
      expect(s.valve.v).toBe(1);
      s.drop(1); s.t.until('Phòng Cống', 'flood'); s.t.run(4.5);
      expect(s.t.g.done.has(s.r.id), `hạt ${seed}`).toBe(true);
      expect(s.t.objs('Phòng Cống', 'grate').every((o) => o.st === 0)).toBe(true);
    }
  });
  it('người vào lại lúc thùng đang trôi nhận phần đường còn lại', () => {
    const s = sluice(), { t } = s;
    s.drop(0);
    const [o] = t.objs('Phòng Cống', 'crate');
    for (let i = 0; i < 40 / DT && o.st !== 1; i++) t.tick();
    t.run(0.3);
    const part = t.g.parts.list.find((x) => x.constructor.name === 'Tide')!;
    const got: GameEvent[] = [], evTo = t.g.evTo.bind(t.g);
    t.g.evTo = (p, e) => { got.push(e); evTo(p, e); };
    part.resync!(t.players[0]);
    const d = got.find((e) => e.k === 'drift') as Extract<GameEvent, { k: 'drift' }>;
    const all = t.events().filter((e) => e.k === 'drift').at(-1) as Extract<GameEvent, { k: 'drift' }>;
    expect(d.obj).toBe(o.id);
    expect(d.path.at(-1)).toEqual(all.path.at(-1));
    expect(d.dur).toBeLessThan(all.dur - 0.25);
  });
  it('thùng trôi nhầm bên đã có thùng thì nước rút đưa về chỗ cũ', () => {
    const s = sluice(), home = { x: s.crates[1].x, z: s.crates[1].z };
    s.drop(0); s.t.until('Phòng Cống', 'flood'); s.t.run(4.5);
    s.t.until('Phòng Cống', 'dry');
    s.drop(1); s.t.until('Phòng Cống', 'flood'); s.t.until('Phòng Cống', 'dry');
    expect([s.crates[1].x, s.crates[1].z, s.crates[1].st]).toEqual([home.x, home.z, 0]);
    expect(s.t.g.done.has(s.r.id)).toBe(false);
  });
  it('gợi ý lần hai thì van tự xoay về phiến còn trống', () => {
    const s = sluice();
    s.t.run(PUZZLE.hint[1]);
    s.drop(0); s.t.until('Phòng Cống', 'dry'); s.t.until('Phòng Cống', 'flood'); s.t.run(4.5);
    s.t.until('Phòng Cống', 'dry');
    s.drop(1); s.t.until('Phòng Cống', 'flood'); s.t.run(4.5);
    expect(s.t.g.done.has(s.r.id)).toBe(true);
  });
});

describe('Cụ Rùa Đội Bia', () => {
  function pond() {
    const t = setup(), p = t.players[0];
    t.g.parts.list = t.g.parts.list.filter((x) => !['Encounters', 'Director'].includes(x.constructor.name));
    const r = t.at('Đầm Rùa'), c = t.mid('Đầm Rùa');
    t.g.active = r; t.place(p, c.x, c.z);
    (t.g.parts.list.find((x) => x.constructor.name === 'Turtle') as unknown as { start(r: unknown): void }).start(r);
    t.tick();
    const k = [...t.g.foes.values()].find((f) => f.kind === 'turtle')!;
    k.spawn = 0;
    return { t, p, r, c, k };
  }
  it('mai chắn phía trước, sau lưng thì ăn đòn', () => {
    const { t, k } = pond(), hit = (a: number) => t.g.hurtFoe(k, { by: null, dmg: 30, heavy: true, from: { x: k.x + Math.sin(k.yaw + a) * 3, z: k.z + Math.cos(k.yaw + a) * 3 } });
    expect(hit(0)).toBe(0);
    expect(hit(1.6)).toBe(0);
    expect(hit(Math.PI)).toBeGreaterThan(0);
    expect(hit(2)).toBeGreaterThan(0);
  });
  it('húc vào cột thì kẹt 5 giây, húc hụt thì không', () => {
    for (const bait of [true, false]) {
      const { t, p, c, k } = pond();
      t.until('Đầm Rùa', 'flood');
      t.g.cancel(k); k.ai.state = 'idle'; k.stun = 0;
      const pillar = t.g.floor.solids.find((s) => s.hx === 0.75 && Math.abs(s.x - c.x - 5.5) < 0.1 && Math.abs(s.z - c.z) < 0.1)!;
      k.x = pillar.x - 8; k.z = pillar.z; k.ai.next = 0;
      t.place(p, bait ? pillar.x + 1.4 : pillar.x - 4, bait ? pillar.z : pillar.z + 4);
      p.invulnUntil = 1e9;
      let stuck = false;
      for (let i = 0; i < 1.6 / DT; i++) { t.tick(); stuck ||= k.stun > t.g.now + TIDE.turtle.stun - 1; }
      expect(stuck).toBe(bait);
    }
  });
  it('cụ luôn cách tường ít nhất 2,6 m, kể cả cuối cú húc về phía tường', () => {
    const { t, p, r, k } = pond(), near = () => Math.min(k.x - r.x0, r.x1 - k.x, k.z - r.z0, r.z1 - k.z);
    t.until('Đầm Rùa', 'flood');
    t.g.cancel(k); k.ai.state = 'idle'; k.stun = 0; k.ai.next = 0;
    // đường trống tới tường tây: không có lề thì cú húc đâm sát tường
    k.x = r.x0 + 6; k.z = (r.z0 + r.z1) / 2;
    t.place(p, r.x0 + 0.8, k.z); p.invulnUntil = 1e9;
    let least = Infinity;
    for (let i = 0; i < 3 / DT; i++) { t.tick(); least = Math.min(least, near()); }
    expect(least).toBeGreaterThanOrEqual(2.6 - 1e-6);
  });
  it('còn nửa máu: bệ giữa chìm, nước ngập lâu thêm, gọi hai Cá Xương một lần', () => {
    const { t, r, c, k } = pond();
    expect(inWater(t.g.floor, new Map([[r.id, { st: 'flood', until: 1e9 }]]), c.x, c.z, 0)).toBe(false);
    k.hp = k.mhp * 0.49; t.run(0.1); t.run(0.1);
    expect([...t.g.foes.values()].filter((f) => f.kind === 'eel')).toHaveLength(2);
    t.until('Đầm Rùa', 'warn'); t.until('Đầm Rùa', 'flood');
    const s = t.g.tides.get(r.id)!;
    expect(s.sunk).toBe(true);
    expect(s.until - t.g.now).toBeCloseTo(TIDE.flood + TIDE.turtle.longer, 1);
    expect(inWater(t.g.floor, t.g.tides, c.x, c.z, t.g.now)).toBe(true);
  });
  it('cả nhóm gục thì cụ, cá và nước về như lúc chưa vào', () => {
    const t = setup(), p = t.players[0], r = t.at('Đầm Rùa'), c = t.mid('Đầm Rùa');
    t.place(p, c.x, c.z); t.run(3);
    const k = [...t.g.foes.values()].find((f) => f.kind === 'turtle')!;
    k.hp = k.mhp * 0.4; t.run(0.2);
    t.g.hurtPlayer(p, 1e6, { pure: true }); t.run(2);
    expect(t.g.foes.size).toBe(0);
    expect(t.g.tides.get(r.id)).toMatchObject({ st: 'dry', until: 0 });
    expect(t.g.tides.get(r.id)!.sunk).toBeUndefined();
    t.place(p, c.x, c.z); t.run(0.5);
    const again = [...t.g.foes.values()].find((f) => f.kind === 'turtle')!;
    expect(again.hp).toBe(again.mhp);
  });
});

describe('dựng tầng', () => {
  it('200 hạt: dựng tất định, cửa, chỗ xuất hiện, rương không nằm trong rãnh, cửa không bị đồ chặn', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const size = 1 + (seed % 4), f = buildFloor(TIDAL, seed, size, 2), tag = `hạt ${seed}`, w = new World(f);
      expect(JSON.stringify(buildFloor(TIDAL, seed, size, 2)), tag).toBe(JSON.stringify(f));
      const keep = [...f.spawn, ...f.objs.filter((o) => o.kind === 'door' || o.kind === 'chest' || o.kind === 'stairs')];
      for (const p of keep) expect(f.tide!.grooves.some((g) => inRect(g, p.x, p.z)), `${tag} ${p.x},${p.z}`).toBe(false);
      for (const o of f.objs) if (o.kind === 'door') { w.setObj([o.id, 0, 0, o.x, o.z]); expect(w.free(o.x, o.z, 0.6), `${tag} cửa ${o.id}`).toBe(true); }
    }
  });
});
