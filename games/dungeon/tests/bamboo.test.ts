import { describe, expect, it } from 'vitest';
import { rng } from '@hub/core/math.ts';
import { Predictor } from '@hub/core/net/predict.ts';
import { CHAPTERS } from '../shared/chapters.ts';
import { BAMBOO, BOAR, DT, INPUT_BATCH, MOVE, PUZZLE, SCALE, hardOf } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { advance, clone, glide, newSoul, nodeAt, solve, turnBack } from '../shared/guide.ts';
import type { GuideState } from '../shared/guide.ts';
import { inShape } from '../shared/shapes.ts';
import { stepOpts } from '../shared/pace.ts';
import { BTN, EF, ENEMY_KINDS } from '../shared/types.ts';
import type { SnapPlayer, ClassId, FloorData, GameEvent, Input, MoveState, ObjState, Puzzle, ServerMsg, V2 } from '../shared/types.ts';
import { World, newMove, step } from '../shared/world.ts';
import { padUi } from '../client/src/couch/pads.ts';
import { findUse, REST } from '../client/src/use.ts';
import { bandOf } from '../shared/bamboo.ts';
import type { Bamboo } from '../server/bamboo.ts';
import type { GuidePuzzle } from '../server/puzzle-guide.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import type { Foe } from '../server/sim.ts';

const VILLAGE = CHAPTERS[3].floors.findIndex((f) => f.build === 'village') + 1;
/** Vào thẳng làng; `open` bỏ đợt quái để tự dàn cảnh trong một phòng. */
function setup(classes: ClassId[] = ['warrior'], seed = 17) {
  const clock = { now: 0 }, msgs: ServerMsg[][] = [];
  const room = new Room('TRE', buildFloor, clock, { level: 1, chapter: 3 }, { seed: () => seed, force: `c3:${VILLAGE}` });
  const add = (cls: ClassId) => {
    const got: ServerMsg[] = [], p = new Player(msgs.length + 1, 'P', 0, false, (s) => got.push(JSON.parse(s)));
    msgs.push(got); room.join(p); room.handle(p, { t: 'cls', c: cls });
    return p;
  };
  const players = classes.map(add), g = room.game, q = new Map<number, number>();
  room.handle(players[0], { t: 'start' });
  const tick = () => { clock.now += DT; room.tick(); }, run = (sec: number) => { for (let i = 0; i < Math.round(sec / DT); i++) tick(); };
  const send = (p: Player, b: number, mx = 0, mz = 0) => { const n = (q.get(p.id) ?? 0) + 1; q.set(p.id, n); room.handle(p, { t: 'in', i: [{ q: n, mx, mz, yaw: 0, b, ax: p.m.x, az: p.m.z + 3 }] }); };
  const press = (p: Player, b: number) => { send(p, b); tick(); send(p, 0); tick(); };
  const place = (p: Player, x: number, z: number) => { p.m = newMove({ x, z }); };
  const at = (name: string) => g.floor.rooms.find((r) => r.name === name)!, mid = (name: string): V2 => { const r = at(name); return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }; };
  const part = <T>(name: string) => g.parts.list.find((x) => x.constructor.name === name) as unknown as T, rule = part<Bamboo>('Bamboo');
  const open = (name: string) => {
    g.parts.list = g.parts.list.filter((x) => x.constructor.name !== 'Encounters');
    const r = at(name), c = mid(name);
    g.active = r;
    players.forEach((p, i) => place(p, c.x - 6 + i, c.z));
    tick();
    return r;
  };
  /** dãy nào đang mọc theo va chạm thật của từng vách */
  const up = (room: number) => rule.walls(room).filter((w) => g.obj(w.obj).st === 1).map((w) => w.row);
  const events = (i = 0): GameEvent[] => msgs[i].flatMap((m) => (m.t === 's' ? m.ev ?? [] : []));
  /** quái đứng yên, không đánh */
  const dummy = (kind: Foe['kind'], x: number, z: number, room: number) => { const f = g.spawn(kind, x, z, room); f.spawn = 0; f.stun = 1e9; return f; };
  return { room, g, clock, players, add, tick, run, send, press, place, events, at, mid, open, up, dummy, rule, part, msgs };
}
const isGuide = (p?: Puzzle): p is Extract<Puzzle, { kind: 'guide' }> => p?.kind === 'guide';
const wallOf = (t: ReturnType<typeof setup>, name: string, row: 0 | 1) => t.rule.walls(t.at(name).id, row)[0];

/** Các ô 0,5 m đứng được trong phòng mà không tới được từ ô đầu tiên. */
function cutOff(w: World, r: { x0: number; z0: number; x1: number; z1: number }): number {
  const S = 0.5, nx = Math.floor((r.x1 - r.x0) / S), nz = Math.floor((r.z1 - r.z0) / S), free = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) free[j * nx + i] = w.free(r.x0 + (i + 0.5) * S, r.z0 + (j + 0.5) * S, MOVE.radius) ? 1 : 0;
  const from = free.indexOf(1), seen = new Uint8Array(nx * nz), todo = [from];
  seen[from] = 1;
  while (todo.length) {
    const c = todo.pop()!, i = c % nx;
    for (const [n, ok] of [[c + 1, i < nx - 1], [c - 1, i > 0], [c + nx, c + nx < nx * nz], [c - nx, c >= nx]] as const) if (ok && free[n] && !seen[n]) { seen[n] = 1; todo.push(n); }
  }
  return free.reduce((a, f, c) => a + (f && !seen[c] ? 1 : 0), 0);
}

describe('hai dãy tre', () => {
  it('200 hạt: thế nào cũng đúng một dãy mọc và mọi chỗ trong phòng tới được nhau', () => {
    // sàn chỉ khác nhau ở kiểu lật, đồ bày và phòng: thử đủ hạt ở mọi phòng có tre, cả hai thế
    for (let seed = 1; seed <= 200; seed++) {
      const f: FloorData = buildFloor(VILLAGE, seed, 1 + (seed % 4), 3), w = new World(f);
      for (const d of f.bamboo!.rooms) {
        const walls = f.bamboo!.walls.filter((q) => q.room === d.room), start = walls.filter((q) => f.objs[q.obj].st === 1).map((q) => q.row);
        expect(new Set(start), `hạt ${seed} phòng ${d.room} lúc đầu`).toEqual(new Set(d.asleep ? [] : [d.first]));
        for (const row of [0, 1]) {
          for (const q of walls) w.setObj([q.obj, q.row === row ? 1 : 0, 0, q.x, q.z]);
          expect(cutOff(w, f.rooms[d.room]), `hạt ${seed} ${f.rooms[d.room].name} dãy ${row}`).toBe(0);
        }
      }
    }
  }, 60_000);
  it('gõ liên tục: hai dãy đổi trong cùng một nhịp, đúng 0,8 giây sau cú gõ, hồi 4 giây', () => {
    const t = setup(), r = t.open('Sân Đình'), post = t.rule.stalks(r.id)[2], p = t.players[0], swaps: number[] = [];
    let last = t.up(r.id)[0];
    for (let i = 0; i < 30 / DT; i++) {
      t.place(p, post.x + 1.2, post.z);
      t.send(p, i % 2 ? BTN.USE : 0);
      t.tick();
      const now = t.up(r.id);
      expect(now.length).toBe(1);
      if (now[0] !== last) { last = now[0]; swaps.push(t.g.now); }
    }
    const knocks = t.events().filter((e) => e.k === 'bamboo');
    expect(swaps.length).toBe(8);
    swaps.slice(1).forEach((s, i) => expect(s - swaps[i]).toBeGreaterThanOrEqual(BAMBOO.cd - 1e-6));
    expect(knocks.every((e) => e.k === 'bamboo' && e.dur === BAMBOO.warn && e.id === p.id)).toBe(true);
  });
  it('vòng báo trùm đúng vùng khép, và đòn của người không gõ hộ', () => {
    const t = setup(['archer']), r = t.open('Sân Đình'), p = t.players[0], post = t.rule.stalks(r.id)[0];
    t.place(p, post.x, post.z + 1);
    t.send(p, BTN.A); t.run(0.5); t.send(p, 0); t.run(1);
    expect(t.events().some((e) => e.k === 'bamboo')).toBe(false);
    t.press(p, BTN.USE);
    t.run(0.1);
    const row = t.up(r.id)[0] === 0 ? 1 : 0, w = wallOf(t, 'Sân Đình', row), tele = t.events().find((e) => e.k === 'tele');
    const band = bandOf(w);
    expect(tele).toMatchObject({ kind: 'danger', shape: band.shape, x: band.x, z: band.z, yaw: expect.closeTo(band.yaw, 2) });
    expect(w.w).toBe(3.5);
  });
});

describe('kẹp quái', () => {
  const pinch = (kind: Foe['kind'], dz: number, size = 1) => {
    const t = setup((['warrior', 'mage', 'healer', 'archer'] as ClassId[]).slice(0, size)), r = t.open('Sân Đình'), row = t.up(r.id)[0] === 0 ? 1 : 0, w = wallOf(t, 'Sân Đình', row);
    const f = t.dummy(kind, w.x, w.z + dz, r.id);
    t.rule.knock(r.id, t.players[0]);
    t.run(BAMBOO.warn + 2 * DT);
    return { t, r, w, f };
  };
  it('mất 140 nhân SCALE.hp, dính 3 giây có bit PINNED, ăn đòn gấp 1,6, không bị chen đi, rồi được thả', () => {
    for (const size of [1, 4]) {
      const { t, r, f } = pinch('brute', 0.9, size), lost = f.mhp - f.hp;
      expect(lost).toBeCloseTo((BAMBOO.dmg * SCALE.hp[size - 1]) / hardOf('hp', 3, t.g.level, size), 3);
      const at = { x: f.x, z: f.z }, hp = f.hp;
      // con khác chen vào không đẩy được
      const g = t.dummy('guard', f.x + 0.3, f.z + 0.3, r.id);
      t.g.hurtFoe(f, { by: null, dmg: 10 });
      expect(hp - f.hp).toBeCloseTo((10 * BAMBOO.mul) / hardOf('hp', 3, t.g.level, size), 5);
      t.run(0.5);
      expect([f.x, f.z]).toEqual([at.x, at.z]);
      expect(g.x !== at.x).toBe(true);
      const snap = t.msgs[0].filter((m) => m.t === 's').at(-1)!;
      expect(snap.t === 's' && snap.e.find((e) => ENEMY_KINDS[e[1]] === 'brute')![6] & EF.PINNED).toBeTruthy();
      // đồ tể là tinh nhuệ nên chỉ dính 1,5 giây
      t.run(BAMBOO.pinElite - 0.5 + 0.05);
      expect(f.ai.hold).toBe(false);
      expect(f.frail).toBeUndefined();
    }
  });
  it('chỉ vùng khép mới kẹp; vừa dính thì 6 giây sau mới dính lại; trùm và con đang nhảy không dính', () => {
    expect(pinch('brute', 1.75 + 0.9 + 0.1).f.ai.hold).toBeFalsy();
    const { t, r, f } = pinch('brute', 0);
    const again = () => { t.rule.knock(r.id, null); t.run(BAMBOO.warn + 2 * DT); };
    const hp = f.hp;
    t.run(3.5); again(); // tre kia mọc, con này không đứng trên đó
    f.hp = hp; f.ai.pinRest = t.g.now + 1e-3; t.run(4);
    f.ai.pinRest = t.g.now + 2;
    again();
    expect([f.hp, f.ai.hold]).toEqual([hp, false]);
    const boss = pinch('turtle', 0).f;
    expect([boss.hp, boss.ai.hold]).toEqual([boss.mhp, undefined]);
  });
  it('quái đang bị Heracles nâng trên đầu không dính tre mọc dưới chân', () => {
    const t = setup(['heracles']), r = t.open('Sân Đình'), p = t.players[0], w = wallOf(t, 'Sân Đình', 0), f = t.dummy('minion', w.x, w.z, r.id);
    t.place(p, w.x, w.z);
    p.held = f.id; p.heldUntil = t.g.now + 60; f.held = p.id;
    t.rule.knock(r.id, null);
    t.run(BAMBOO.warn + 2 * DT);
    expect([f.held, f.hp, !!f.ai.hold]).toEqual([p.id, f.mhp, false]);
  });
  it('người đứng trên luống bị gạt ra, không mất máu', () => {
    const t = setup(), r = t.open('Sân Đình'), p = t.players[0], w = wallOf(t, 'Sân Đình', 0);
    t.place(p, w.x, w.z + 0.1);
    t.send(p, 0);
    t.rule.knock(r.id, p);
    t.run(BAMBOO.warn + 0.3);
    expect(p.hp).toBe(p.mhp);
    expect(t.g.world.free(p.m.x, p.m.z, MOVE.radius - 0.01)).toBe(true);
    expect(Math.abs(p.m.z - w.z)).toBeLessThan(0.9);
  });
});

describe('Lợn Lòi và vách tre', () => {
  /** lợn đứng cách vách `gap` m, người ở bên kia vách `beyond` m; `late` giây sau khi nó bắt đầu cào đất thì gõ (âm = gõ trước), null = vách đã mọc sẵn */
  const rush = (gap: number, beyond: number, late: number | null) => {
    const t = setup(), r = t.open('Sân Đình'), p = t.players[0], up = t.up(r.id)[0], w = wallOf(t, 'Sân Đình', (late === null ? up : 1 - up) as 0 | 1);
    // dải thoáng: không đá, không vách kia trên đường chạy
    const other = wallOf(t, 'Sân Đình', (1 - w.row) as 0 | 1), away = Math.sign(w.z - other.z);
    const x = Array.from({ length: 15 }, (_, i) => w.x - 7 + i).find((q) => [...Array(12).keys()].every((i) => { const d = i / 2 + 1.5; return t.g.world.free(q, w.z + away * d, 1) && (d > 3.5 || t.g.world.free(q, w.z - away * d, 0.9)); }))!;
    const f = t.g.spawn('boar', x, w.z + away * gap, r.id), los = t.g.world.los;
    f.spawn = 0; f.hp = f.mhp = 1e5; f.ai.next = 0;
    t.g.world.los = () => true;
    const track: V2[] = [], hold = () => t.place(p, x, w.z - away * beyond);
    hold(); p.invulnUntil = Infinity;
    if (late !== null && late < 0) { f.stun = t.g.now - late; t.rule.knock(r.id, null); }
    let wound = 0, knocked = late === null || late < 0;
    for (let i = 0; i < 4 / DT; i++) {
      hold(); t.tick(); track.push({ x: f.x, z: f.z });
      if (!wound && f.leap) wound = t.g.now;
      if (wound && !knocked && t.g.now >= wound + late! - 1e-6) { knocked = true; expect(t.rule.knock(r.id, null)).toBe(true); }
      if (f.leap && t.g.now > f.leap.t1 + 0.1) break;
      if (f.ai.hold) break;
    }
    t.g.world.los = los;
    expect(wound).toBeGreaterThan(0);
    return { t, r, w, f, away, track, side: (f.z - w.z) * away };
  };
  const STOP = BAMBOO.thick / 2 + 0.5;
  it('vách đang mọc: húc tới sát vách thì dừng, vùng báo không kéo sang bên kia', () => {
    const { t, w, away, side } = rush(5, 1.5, null);
    expect(side).toBeGreaterThan(STOP);
    for (const e of t.events()) if (e.k === 'tele' && e.shape.k === 'line' && e.shape.w === BOAR.w) expect((e.z + Math.cos(e.yaw) * e.shape.l - w.z) * away).toBeGreaterThan(-0.5);
  });
  it.each([-0.4, 0, 0.2, 0.4])('tre mọc lúc nó đang cào đất hay đang lao (gõ lệch %s giây): không bao giờ sang bên kia', (late) => {
    const { t, r, w, f, away, side, track } = rush(5, 2.5, late);
    expect(t.g.obj(w.obj).st).toBe(1);
    expect(side).toBeGreaterThan(STOP);
    expect(f.ai.hold || Math.abs(side) < 2.2).toBe(true);
    for (const q of track) expect((q.z - w.z) * away).toBeGreaterThan(0);
    // báo lại đúng một lần
    expect(t.events().filter((e) => e.k === 'leap').length).toBe(late < 0 ? 1 : 2);
    // vùng báo cuối cùng trùng chỗ nó dừng, và vẫn báo trước ít nhất 0,5 giây
    const tele = t.events().filter((e): e is Extract<GameEvent, { k: 'tele' }> => e.k === 'tele' && e.shape.k === 'line' && e.shape.w === BOAR.w).at(-1)!;
    expect(tele.t1 - tele.t0).toBeGreaterThan(0.5);
    expect((tele.z + Math.cos(tele.yaw) * (tele.shape as { l: number }).l - w.z) * away).toBeGreaterThan(-0.5);
    expect(t.up(r.id)).toEqual([w.row]);
  });
  it('đứng cào đất trên luống lúc tre khép thì bị kẹp như quái khác', () => {
    const { f, t } = rush(1.2, 3, 0.1);
    expect(f.ai.hold).toBe(true);
    expect(f.leap).toBeUndefined();
    expect(t.g.world.free(f.x, f.z, 0.6)).toBe(true);
  });
});

describe('máy người chơi lúc tre khép', () => {
  /** Máy khách thật (Predictor, World) nói chuyện với server qua mạng trễ; trả số đo lúc tre đổi thế. */
  function client(seed: number, ping: number, run: boolean): { jump: number; stuck: boolean; swapped: boolean } {
    const t = setup(['warrior'], seed), r = t.open('Sân Đình'), p = t.players[0], rand = rng(seed * 31 + ping), lag = ping / 2000;
    const row = t.up(r.id)[0] === 0 ? 1 : 0, w = wallOf(t, 'Sân Đình', row), side = rand() < 0.5 ? 1 : -1;
    const at0 = run ? w.z + side * (2 + rand() * 3) : w.z + (rand() - 0.5) * 0.7;
    // đừng đặt người chồng lên gốc gõ hay vách kia
    let x = w.x;
    do x = w.x + (rand() - 0.5) * (w.len - 2); while (!t.g.world.free(x, at0, MOVE.radius + 0.05));
    t.place(p, x, at0);
    const world = new World(t.g.floor), opts = { cls: p.cls, st: 0, carry: false, boons: [], b: 0, guard: 100 };
    const pred = new Predictor<World, MoveState, Input, typeof opts, unknown>({ step: (q, m, i, o) => step(q, m, i, stepOpts({ ...o, b: i.b })), dt: DT, snap: 3, start: newMove({ x, z: at0 }), batch: INPUT_BATCH });
    pred.reset(newMove({ x, z: at0 }));
    const upQ: { at: number; l: Input[] }[] = [], downQ: { at: number; m: Extract<ServerMsg, { t: 's' }> }[] = [], got = t.msgs[0];
    got.length = 0;
    t.rule.knock(r.id, null);
    let jump = 0, last = pred.view, swapped = false;
    const FPS = 60, from = t.g.now;
    for (let i = 0; i < 3 * FPS; i++) {
      // người chạy xuyên qua luống đúng lúc tre khép rồi đứng lại
      const go = run && t.g.now - from < 1.6 ? -side : 0;
      for (let k = downQ.length; k--;) if (downQ[0].at <= t.g.now) { const { m } = downQ.shift()!; for (const o of (m.o ?? []) as ObjState[]) { world.setObj(o); if (o[1] === 1 && o[0] === w.obj) swapped = true; } pred.reconcile(m.me.m, m.ack, world, opts); } else break;
      pred.frame(1 / FPS, world, opts, (q) => ({ q, mx: 0, mz: go, yaw: 0, b: 0, ax: 0, az: 0 }), (l) => upQ.push({ at: t.g.now + lag, l }), () => {});
      while (upQ[0]?.at <= t.g.now) t.room.handle(p, { t: 'in', i: upQ.shift()!.l });
      t.tick();
      for (const m of got.splice(0)) if (m.t === 's') downQ.push({ at: t.g.now + lag, m });
      const v = pred.view, moved = Math.hypot(v.x - last.x, v.z - last.z);
      jump = Math.max(jump, moved - (go ? MOVE.speed / FPS : 0));
      last = v;
    }
    return { jump, swapped, stuck: !t.g.world.free(p.m.x, p.m.z, MOVE.radius - 0.02) || Math.hypot(last.x - p.m.x, last.z - p.m.z) > 0.05 };
  }
  for (const ping of [60, 200]) for (const run of [false, true]) it(`${run ? 'chạy xuyên' : 'đứng yên'}, ping ${ping} ms: không kẹt, hình nhảy tối đa 0,25 m mỗi khung, 200 lượt`, () => {
    let worst = 0;
    for (let seed = 1; seed <= 200; seed++) { const c = client(seed, ping, run); expect(c.swapped && !c.stuck, `hạt ${seed}`).toBe(true); worst = Math.max(worst, c.jump); }
    console.log(`${run ? 'chạy xuyên' : 'đứng yên'} ${ping} ms: nhảy lớn nhất ${worst.toFixed(3)} m`);
    expect(worst).toBeLessThanOrEqual(0.25);
  }, 180_000);
});

describe('vào lại và gục cả nhóm', () => {
  it('nối lại giữa lúc đổi thế: nhận trạng thái tre, giờ khép còn lại và vòng báo', () => {
    const t = setup(['warrior', 'mage']), r = t.open('Sân Đình'), before = t.up(r.id)[0];
    t.rule.knock(r.id, t.players[0]);
    t.run(0.5);
    t.msgs[1].length = 0;
    t.g.resend(t.players[1]); t.run(0.1);
    const fl = t.msgs[1].find((m) => m.t === 'floor')!, ev = t.events(1);
    expect(fl.t === 'floor' && t.rule.walls(r.id).map((w) => fl.objs.find((o) => o[0] === w.obj)![1] === 1)).toEqual(t.rule.walls(r.id).map((w) => w.row === before));
    const e = ev.find((q) => q.k === 'bamboo')!;
    expect(e.k === 'bamboo' && [e.row, e.dur]).toEqual([1 - before, expect.closeTo(0.3, 1)]);
    expect(ev.some((q) => q.k === 'tele')).toBe(true);
    // khép rồi mới nối lại thì chỉ còn giờ hồi
    t.run(0.5); t.msgs[1].length = 0; t.g.resend(t.players[1]); t.run(0.1);
    const late = t.events(1).find((q) => q.k === 'bamboo')!;
    expect(late.k === 'bamboo' && [late.row, late.dur]).toEqual([1 - before, 0]);
  });
  it('cả nhóm gục giữa lúc đổi thế: về thế đầu, cú gõ dở bị bỏ', () => {
    const t = setup(), r = t.open('Sân Đình'), first = t.up(r.id);
    t.rule.knock(r.id, null); t.run(5); t.rule.knock(r.id, null); t.run(0.2); t.rule.knock(r.id, null);
    t.players[0].hp = 0; t.players[0].life = 'ghost';
    t.run(1.6);
    expect(t.up(r.id)).toEqual(first);
    t.run(2);
    expect(t.up(r.id)).toEqual(first);
    expect(t.rule.stalks(r.id).every((o) => o.st === 1)).toBe(true);
  });
  it('tre ở phòng trùm nằm yên, gõ không ăn, tới khi bộ phận trùm gọi dậy', () => {
    const t = setup(), id = t.at('Gốc Chiên Đàn').id;
    expect([t.up(id), t.rule.knock(id, null)]).toEqual([[], false]);
    t.rule.arm(id); t.run(1);
    expect(t.up(id).length).toBe(1);
    t.run(4); expect(t.rule.knock(id, null)).toBe(true); t.run(1);
    expect(t.up(id).length).toBe(1);
    t.rule.disarm(id);
    expect([t.up(id), t.rule.knock(id, null)]).toEqual([[], false]);
  });
});

describe('nhãn phím E và tay cầm', () => {
  it('gốc gõ nói đúng dãy sắp mọc; đang hồi thì nút trên điện thoại đếm ngược, hồi xong thì bấm được', () => {
    const t = setup(), r = t.open('Sân Đình'), p = t.players[0], o = t.g.floor.objs.find((q) => q.kind === 'stalk' && q.room === r.id)!;
    const use = () => { t.place(p, o.x, o.z + 1); return findUse({ id: p.id, st: 0 } as SnapPlayer, p.m, [], t.g.objs.values(), () => ''); };
    const button = () => { const u = use(), ui = padUi({ seat: 0, name: '', phase: 'floor', host: true, paused: false, cls: p.cls, ready: true, s: { id: p.id, cls: p.cls, st: 0, hp: 100, mhp: 100 } as SnapPlayer, self: { cd: { a: 0, b: 0, q: 0, r: 0 }, boons: [], m: p.m } as never, now: t.g.now, hurt: false, use: u?.text, wait: u?.wait, win: false, next: false } as never); return ui.v === 'play' ? ui.buttons.find((k) => k.slot === 'act') : undefined; };
    expect(use()?.text).toBe('Gõ tre ngà');
    expect(button()).toMatchObject({ label: 'Gõ tre ngà', off: false });
    t.rule.knock(r.id, p); const ready = t.g.now + BAMBOO.cd;
    REST.of = () => ({ left: ready - t.g.now, total: BAMBOO.cd });
    t.run(1);
    // ngà vừa mọc thì cú gõ sau là lam
    expect(use()?.text).toBe('Gõ tre lam');
    expect(button()).toMatchObject({ label: 'Gõ tre lam: 3', off: true });
    t.run(BAMBOO.cd);
    expect(button()).toMatchObject({ label: 'Gõ tre lam', off: false });
    REST.of = () => null;
  });
});

describe('Kẻ Gõ Tre', () => {
  const scene = () => {
    const t = setup(), r = t.open('Sân Đình'), c = t.mid('Sân Đình'), mate = t.dummy('guard', c.x + 12, c.z + 5, r.id), d = t.g.spawn('drummer', c.x + 3, c.z, r.id);
    d.spawn = 0; d.ai.next = 0;
    t.players[0].invulnUntil = Infinity;
    return { t, r, mate, d };
  };
  it('bỏ qua người, tới gốc gõ cho tre đổi; trúng đòn lúc đang giơ dùi thì đứt', () => {
    const { t, r, d } = scene(), before = t.up(r.id)[0];
    for (let i = 0; i < 12 / DT && !d.ai.knock; i++) t.tick();
    expect(d.ai.knock).toBeGreaterThan(t.g.now);
    t.g.hurtFoe(d, { by: t.players[0], dmg: 1 });
    t.run(1.5);
    expect(t.up(r.id)[0]).toBe(before);
    for (let i = 0; i < 12 / DT && t.up(r.id)[0] === before; i++) t.tick();
    expect(t.up(r.id)[0]).toBe(1 - before);
    expect(t.events().some((e) => e.k === 'hurt' || (e.k === 'eatk' && e.id === d.id && e.n === 0))).toBe(false);
  });
  it('chỉ còn nó thì quay sang đánh người', () => {
    const { t, mate, d } = scene();
    mate.dead = true;
    t.run(6);
    expect(t.events().some((e) => e.k === 'eatk' && e.id === d.id && e.n === 0)).toBe(true);
  });
});

describe('Dắt Hồn Về', () => {
  const grid = (seed = 17) => buildFloor(VILLAGE, seed, 2, 3).rooms.map((r) => r.puzzle).find(isGuide)!;
  const first = (z: ReturnType<typeof grid>, n: number): GuideState => ({ souls: [0, 1].slice(0, n).map((i) => newSoul(z, i, 0)), up: 0, swap: -1, cd: 0 });
  /** Mọi trạng thái tới được từ `from` (gõ hay không mỗi nhịp 0,8 giây); `turns` = người chắn cho hồn quay đầu ở bất cứ lúc nào. Trả số trạng thái và số ngõ cụt. */
  function walk(z: ReturnType<typeof grid>, n: number, k: number, turns: boolean): [states: number, dead: number] {
    // khoá và cạnh để dạng số: có lượt hơn hai triệu trạng thái
    const key = (s: GuideState) => s.souls.reduce((a, q) => a * 4897 + (q.home ? 4896 : (q.n * 4 + q.d) * 51 + Math.round(q.p * 50)), 0) * 5200 + (s.up * 40 + Math.round(s.swap * 20) + 20) * 65 + Math.round(s.cd * 20);
    const list: GuideState[] = [], ids = new Map<number, number>(), from: number[] = [], next: number[] = [], head: number[] = [], todo: number[] = [];
    const add = (s: GuideState, prev: number) => {
      const c = key(s);
      let i = ids.get(c);
      if (i === undefined) { ids.set(c, (i = list.length)); list.push(s); head.push(-1); if (s.souls.every((q) => q.home)) todo.push(i); }
      if (prev >= 0) { from.push(prev); next.push(head[i]); head[i] = from.length - 1; }
    };
    add(first(z, n), -1);
    for (let h = 0; h < list.length; h++) {
      const s = list[h];
      if (s.souls.every((q) => q.home)) continue;
      for (const hit of [false, true]) {
        if (hit && (s.cd > 1e-6 || s.swap >= 0)) continue;
        const t = clone(s);
        if (hit) { t.swap = BAMBOO.warn; t.cd = BAMBOO.guide.cd; }
        advance(z, t, BAMBOO.warn, k); add(t, h);
      }
      if (turns) s.souls.forEach((q, i) => { if (!q.home) { const t = clone(s); turnBack(z, t.souls[i]); add(t, h); } });
    }
    const ok = new Uint8Array(list.length);
    let good = todo.length;
    for (const i of todo) ok[i] = 1;
    while (todo.length) for (let e = head[todo.pop()!]; e >= 0; e = next[e]) if (!ok[from[e]]) { ok[from[e]] = 1; good++; todo.push(from[e]); }
    return [list.length, list.length - good];
  }
  for (const slow of [1, BAMBOO.guide.slow]) for (const n of [1, 2]) it(`duyệt hết trạng thái: 0 ngõ cụt với ${n} hồn${slow < 1 ? ', hồn bay chậm sau gợi ý lần hai' : ''}`, () => {
    const [states, dead] = walk(grid(), n, slow / BAMBOO.guide.cell, n === 1);
    console.log(`${n} hồn, hệ số ${slow}: ${states} trạng thái, ${dead} ngõ cụt`);
    expect(states).toBeGreaterThan(50);
    expect(dead).toBe(0);
  }, 20000);
  it('cần ít nhất 2 lần gõ với một hồn, 4 lần với hai hồn; không gõ thì không tự xong', () => {
    const z = grid();
    expect([1, 2].map((n) => solve(z, first(z, n))!.knocks)).toEqual([2, 4]);
    for (const n of [1, 2]) { const s = first(z, n); for (let i = 0; i < 400; i++) advance(z, s, 0.4, 1 / BAMBOO.guide.cell); expect(s.souls.every((q) => q.home)).toBe(false); }
  });
  it('chạy theo bước 1/60 giây hay bước lớn đều tới cùng chỗ', () => {
    const z = grid(), a = newSoul(z, 1, 0), b = { ...a };
    for (let i = 0; i < 600; i++) glide(z, a, 0, 1 / 60);
    glide(z, b, 0, 10);
    expect([a.n, a.d, a.home]).toEqual([b.n, b.d, b.home]);
    expect(a.p).toBeCloseTo(b.p, 6);
  });
  it('mọi kiểu lật: vách nằm giữa đúng hai điểm của nó, điểm cuối ở trước miếu', () => {
    const flips = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const f = buildFloor(VILLAGE, seed, 2, 3), r = f.rooms.find((q) => isGuide(q.puzzle))!, z = r.puzzle;
      if (!isGuide(z)) throw new Error('thiếu câu đố');
      flips.add(`${z.sx}${z.sz}`);
      const walls = f.bamboo!.walls.filter((w) => w.room === r.id);
      z.walls.forEach(([a, b, row], i) => { const p = nodeAt(z, a), q = nodeAt(z, b), c = bandOf(walls[i]); expect(walls[i].row).toBe(row); expect(inShape(c.shape, c.x, c.z, c.yaw, (p.x + q.x) / 2, (p.z + q.z) / 2)).toBe(true); });
      const home = nodeAt(z, z.home), shrine = f.objs[z.shrine];
      expect(Math.hypot(home.x - shrine.x, home.z - shrine.z)).toBeLessThan(2.5);
    }
    expect(flips.size).toBe(4);
  });
  const play = (classes: ClassId[]) => {
    const t = setup(classes), r = t.open('Dắt Hồn Về'), guide = t.part<GuidePuzzle>('GuidePuzzle');
    guide.start(r);
    const z = r.puzzle;
    if (!isGuide(z)) throw new Error('thiếu câu đố');
    return { t, r, z, guide, soul: (i: number) => t.g.obj(z.souls[i]) };
  };
  it('một người một hồn, hai người hai hồn; rớt mạng còn một người thì còn một hồn', () => {
    expect([play(['mage']).soul(1).st, play(['mage', 'archer']).soul(1).st]).toEqual([2, 0]);
    const { t, soul } = play(['mage', 'archer']);
    t.run(3);
    t.players[1].awaySince = t.g.now;
    t.tick();
    expect([0, 1].filter((i) => soul(i).st !== 2).length).toBe(1);
  });
  it('người đứng chắn trước mặt thì hồn quay đầu, đứng sau lưng thì không', () => {
    const { t, soul, z } = play(['warrior']), p = t.players[0];
    t.run(2.5);
    const o = soul(0), d = o.v, dx = z.sx * [1, 0, -1, 0][d], dz = z.sz * [0, 1, 0, -1][d];
    t.place(p, o.x - dx * 0.9, o.z - dz * 0.9); t.run(0.1);
    expect(soul(0).v).toBe(d);
    t.place(p, o.x + dx * 0.8, o.z + dz * 0.8); t.tick(); t.tick();
    expect(soul(0).v).toBe((d + 2) % 4);
    expect(t.g.active).not.toBeNull();
  });
  it('gợi ý lần hai: hồn bay chậm nửa, gốc nháy đúng lúc; gõ theo nháy là xong', () => {
    const { t, r, z, guide } = play(['healer', 'mage']), p = t.players[0], post = t.rule.stalks(r.id)[1];
    for (const q of t.players) t.place(q, post.x + 1.2, post.z);
    t.run(PUZZLE.hint[1] + 0.5);
    expect(t.events().filter((e) => e.k === 'room' && e.what === 'hint').length).toBe(2);
    expect(guide.pace).toBe(BAMBOO.guide.slow / BAMBOO.guide.cell);
    // miếu vẫn chắn đường sau gợi ý (trạng thái 2 nghĩa là món đã mất)
    const shrine = t.g.floor.objs[z.shrine];
    expect(t.g.world.free(shrine.x, shrine.z, 0.4)).toBe(false);
    for (let i = 0; i < 90 / DT && !t.g.done.has(r.id); i++) { t.send(p, t.g.obj(post.id).st === 4 && i % 2 ? BTN.USE : 0); t.tick(); }
    expect(t.g.done.has(r.id)).toBe(true);
  });
  it('làm lại từ đầu sau khi cả nhóm gục: hồn về chỗ xuất phát', () => {
    const { t, r, z, guide } = play(['warrior', 'mage']);
    t.run(6);
    guide.reset(r);
    for (const id of z.souls) expect([t.g.obj(id).x, t.g.obj(id).z, t.g.obj(id).st]).toEqual([t.g.floor.objs[id].x, t.g.floor.objs[id].z, 0]);
  });
});

describe('Sân Đình', () => {
  it('từ 60% quái hiện ở nửa sân xa nhóm, và không con nào hiện trên luống hay trong vật cản', () => {
    let far = 0, all = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const t = setup(['warrior', 'mage'], seed), r = t.at('Sân Đình'), c = t.mid('Sân Đình'), south = Math.sign(t.g.floor.spawn[0].z - c.z);
      for (const q of t.g.floor.rooms) if (q.id < r.id) t.g.done.add(q.id);
      const stand = () => t.players.forEach((p, i) => { p.invulnUntil = Infinity; t.place(p, c.x - 1 + i * 2, c.z + south * 8); });
      for (let i = 0; i < 60 / DT && !t.g.done.has(r.id); i++) { stand(); t.tick(); if (i % 60 === 0) for (const f of t.g.foes.values()) if (f.room === r.id) f.dead = true; }
      for (const e of t.events()) if (e.k === 'spawn' && e.z > r.z0 && e.z < r.z1) {
        all++; if ((e.z - c.z) * south < 0) far++;
        expect(t.rule.walls(r.id).some((w) => { const b = bandOf(w); return inShape(b.shape, b.x, b.z, b.yaw, e.x, e.z, 0.5); })).toBe(false);
      }
    }
    expect(all).toBeGreaterThan(200);
    expect(far / all).toBeGreaterThanOrEqual(0.6);
  }, 30_000);
});
