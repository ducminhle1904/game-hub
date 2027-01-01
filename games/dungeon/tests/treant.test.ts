import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../shared/chapters.ts';
import { CHAPTER_HARD, DT, FELL, HEART, SCALE, TIGER, TREANT, hardOf } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { aimTol, BRINK, fruitAt, laneStart, rootAt, yardOf } from '../shared/treant.ts';
import { BTN, EF } from '../shared/types.ts';
import type { ClassId, Fate, GameEvent, ServerMsg } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import type { Bamboo } from '../server/bamboo.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import type { Foe } from '../server/sim.ts';
import type { Treant } from '../server/treant.ts';

const VILLAGE = CHAPTERS[3].floors.findIndex((f) => f.build === 'village') + 1;
type Ev = Extract<GameEvent, { k: 'treant' }>;

/** Vào thẳng Gốc Chiên Đàn, trùm đã hiện. Mặc định nó không tự ra đòn và không có lính, để test ra lệnh. */
function yard(classes: ClassId[] = ['warrior'], o: { seed?: number; wild?: boolean; fate?: Fate | null } = {}) {
  const clock = { now: 0 }, msgs: ServerMsg[][] = [], events: GameEvent[] = [];
  const room = new Room('MOC', buildFloor, clock, { level: 1, chapter: 3 }, { seed: () => o.seed ?? 17, force: `c3:${VILLAGE}` });
  const players = classes.map((cls, i) => {
    const got: ServerMsg[] = [], p = new Player(i + 1, 'P', 0, false, (s) => { const m = JSON.parse(s) as ServerMsg; got.push(m); if (!i && m.t === 's') events.push(...(m.ev ?? [])); });
    msgs.push(got); room.join(p); room.handle(p, { t: 'cls', c: cls });
    return p;
  });
  const g = room.game, seq = new Map<number, number>();
  room.handle(players[0], { t: 'start' });
  if (o.fate !== undefined) g.fate = o.fate ?? undefined;
  const y = yardOf(g.floor)!, boss = () => [...g.foes.values()].find((f) => f.kind === 'treant')!;
  const hush = (k: Foe | undefined) => { if (!o.wild) { if (k) k.ai.next = Infinity; for (const f of g.foes.values()) if (f.kind !== 'treant' && f.kind !== 'root' && f.kind !== 'tiger') g.foes.delete(f.id); } };
  const tick = () => { hush(boss()); clock.now += DT; room.tick(); }, run = (sec: number) => { for (let i = 0; i < Math.round(sec / DT); i++) tick(); };
  const press = (p: Player, b: number, at = { x: p.m.x, z: p.m.z + 3 }) => { for (const bits of [b, 0]) { const n = (seq.get(p.id) ?? 0) + 1; seq.set(p.id, n); room.handle(p, { t: 'in', i: [{ q: n, mx: 0, mz: 0, yaw: Math.atan2(at.x - p.m.x, at.z - p.m.z), b: bits, ax: at.x, az: at.z }] }); tick(); } };
  /** đặt người theo sân: x tính từ giữa, z tính từ giữa về phía trước mặt trùm */
  const place = (p: Player, x: number, z: number) => { p.m = newMove({ x: y.cx + x, z: y.cz + y.f * z }); };
  const enter = () => {
    for (const r of g.floor.rooms) if (r !== y.room) g.done.add(r.id);
    players.forEach((p, i) => { p.invulnUntil = 0; place(p, i * 0.9 - 1, 4); });
    run(2.6);
  };
  enter();
  const rule = g.parts.list.find((x) => x.constructor.name === 'Bamboo') as unknown as Bamboo;
  const moc = g.parts.list.find((x) => x.constructor.name === 'Treant') as unknown as Treant;
  const acts = (what: Ev['what']) => events.filter((e): e is Ev => e.k === 'treant' && e.what === what);
  /** tới đúng lúc có tin này, trả về nó */
  const until = (what: Ev['what'], limit = 30) => { const n = acts(what).length; for (let i = 0; i < limit / DT && acts(what).length === n; i++) tick(); return acts(what)[n]; };
  const drop = (k: number) => { const b = boss(); b.hp = b.mhp * k - 1; tick(); };
  const wallOf = (side: number) => rule.walls(y.room.id).find((w) => (w.x - y.cx) * side > 0)!;
  /** chờ gốc hết hồi rồi gõ cho tre đổi dãy, ở gốc bên `side` */
  const knock = (p: Player, side: number) => { while (clock.now < rule.state(y.room.id)!.ready) tick(); tick(); const s = rule.stalks(y.room.id).find((q) => (q.x - y.cx) * side > 0)!; p.m = newMove({ x: s.x, z: s.z + y.f }); press(p, BTN.USE); };
  return { clock, room, g, y, players, msgs, events, tick, run, press, place, enter, boss, rule, moc, acts, until, drop, wallOf, knock };
}
/** máu trùm mất, không tính hệ số máu riêng của chương */
const hit = (t: ReturnType<typeof yard>, dmg = 100) => t.g.hurtFoe(t.boss(), { by: t.players[0], dmg }) * hardOf('hp', 3, t.g.level, t.g.size);

describe('vỏ và tim', () => {
  it('vỏ ăn nửa sát thương; quả gỗ dội trúng thì tim hở 6 giây, ăn gấp 1,6, rơi quả chín hồi máu', () => {
    const t = yard();
    expect(hit(t)).toBeCloseTo(50);
    t.drop(TREANT.phases[0]);
    const side = t.until('shake').n;
    t.knock(t.players[0], side);
    t.place(t.players[0], 0, 10);
    const e = t.until('open');
    expect(e.n).toBe(2);
    expect(hit(t)).toBeCloseTo(160);
    const ripe = [...t.g.objs.values()].filter((q) => q.kind === 'heart');
    expect(ripe).toHaveLength(TREANT.ripe[0]);
    const p = t.players[0], hp = (p.hp = 20);
    p.m = newMove(ripe[0]); t.tick();
    expect(p.hp).toBe(hp + HEART.heal);
    p.m = newMove({ x: t.y.cx, z: t.y.cz + t.y.f * 10 });
    const snap = () => (t.msgs[0].filter((m) => m.t === 's').at(-1) as Extract<ServerMsg, { t: 's' }>).e[0][6];
    expect(snap() & EF.HEART).toBeTruthy();
    t.run(e.t + TREANT.heart.open - t.clock.now + 0.1);
    expect(hit(t)).toBeCloseTo(50);
    expect(snap() & EF.HEART).toBe(0);
  });

  it('khép rồi thì 6 giây sau mới hở lại được, dù làm đúng việc liên tục', () => {
    const t = yard();
    t.drop(TREANT.phases[0]);
    const p = t.players[0], opens: number[] = [];
    for (let i = 0; i < 4; i++) { const side = t.until('shake').n; if (t.wallOf(side).row !== t.rule.state(t.y.room.id)!.up) t.knock(p, side); t.place(p, 0, 10); opens.push(t.until('open').t); }
    for (let i = 1; i < opens.length; i++) expect(opens[i] - opens[i - 1]).toBeGreaterThanOrEqual(TREANT.heart.open + TREANT.heart.rest - 1e-6);
    // và quả kế tiếp tới ngay khi được phép, không bắt nhóm đứng chờ
    for (let i = 1; i < opens.length; i++) expect(opens[i] - opens[i - 1]).toBeLessThan(TREANT.heart.open + TREANT.heart.more * (i - 1) + TREANT.heart.rest + 2);
  });
});

describe('nới tay khi một đoạn kéo dài', () => {
  const fell = (t: ReturnType<typeof yard>) => { while (!t.moc.ready || t.moc.open) t.tick(); t.moc.bare(1); t.run(0.1); return t.acts('open').at(-1)!.dur; };
  it('làm đúng việc lần nữa trong cùng đoạn thì tim hở lâu hơn; sang đoạn mới thì tính lại từ 6 giây', () => {
    const t = yard(), durs = [0, 1, 2].map(() => fell(t)), H = TREANT.heart;
    expect(durs).toEqual([H.open, H.open + H.more, H.open + 2 * H.more]);
    t.drop(TREANT.phases[0]);
    expect(fell(t)).toBe(H.open);
  });
  it('quá giờ thì vỏ nứt dần, nhưng chỉ khi nhóm đã làm đúng việc; sang đoạn thì vỏ lành lại', () => {
    const late = TREANT.crack.from + 12, lazy = yard(), busy = yard();
    for (const t of [lazy, busy]) { t.players[0].invulnUntil = 1e9; if (t === busy) fell(t); t.run(late); while (t.moc.open) t.tick(); }
    expect(hit(lazy)).toBeCloseTo(50);
    expect(hit(busy)).toBeGreaterThan(140);
    busy.drop(TREANT.phases[0]);
    expect(hit(busy)).toBeCloseTo(50);
  });
  it('nhóm chỉ còn một người đứng thì trùm nghỉ dài hơn, để còn kịp cứu', () => {
    const gap = (down: boolean) => {
      const t = yard(['warrior', 'mage'], { wild: true });
      for (const p of t.players) { p.invulnUntil = 1e9; t.place(p, 0, 8); }
      if (down) { t.players[1].life = 'down'; t.players[1].downUntil = 1e9; }
      t.run(20);
      const at = t.events.flatMap((e) => (e.k === 'treant' && ((e.what === 'rise' && !e.n) || e.what === 'lash') ? [e.t] : []));
      return (at.at(-1)! - at[0]) / (at.length - 1);
    };
    const more = gap(true) - gap(false);
    expect(more).toBeGreaterThan(0.2);
    expect(more).toBeCloseTo((TREANT.alone - TREANT.rest[1]) * CHAPTER_HARD[3].mid!.cd[1], 1);
  });
});

describe('rễ cái và cây', () => {
  /** đánh cây `i` từ phía `side` (vectơ từ gốc ra chỗ đứng), đủ nhát cho nó đổ */
  const chop = (t: ReturnType<typeof yard>, i: number, side?: { x: number; z: number }) => {
    const o = t.g.obj(t.g.floor.bamboo!.treant!.trees[i]), at = rootAt(t.y), l = Math.hypot(o.x - at.x, o.z - at.z), d = side ?? { x: (o.x - at.x) / l, z: (o.z - at.z) / l };
    for (let n = 0; n < FELL.hits; n++) for (const part of t.g.parts.list) part.struck?.(o, t.players[0], undefined, { from: { x: o.x + d.x * 1.7, z: o.z + d.z * 1.7 } });
    return o;
  };
  const root = (t: ReturnType<typeof yard>) => [...t.g.foes.values()].find((f) => f.kind === 'root');
  const wait = (t: ReturnType<typeof yard>) => t.run(FELL.warn + 0.1);

  it('cả bốn cây, mọi chiều lật tầng: đốn từ phía ngoài thì đè trúng rễ cái, tim hở, thân vỡ không chắn lối', () => {
    for (const seed of [7, 17]) for (let i = 0; i < 4; i++) {
      const t = yard(['warrior'], { seed });
      t.place(t.players[0], 0, 9);
      const o = chop(t, i); wait(t);
      expect(t.acts('open').map((e) => e.n), `hạt ${seed} cây ${i}`).toEqual([1]);
      expect(root(t)).toBeUndefined();
      expect(o.st).toBe(2);
    }
  });
  it('lệch hướng rễ cái thì trượt: tim vẫn khép, rễ cái còn nguyên', () => {
    const t = yard();
    t.place(t.players[0], 0, 9);
    chop(t, 0, { x: 0, z: -t.y.f }); wait(t);
    expect(t.acts('open')).toHaveLength(0);
    expect(root(t)).toBeDefined();
  });
  it('đòn của người chơi không ăn vào rễ cái, và nó không chắn đạn bay vào thân', () => {
    const t = yard(['archer']), p = t.players[0], k = t.boss();
    expect(t.g.hurtFoe(root(t)!, { by: p, dmg: 999 })).toBe(0);
    // lệch sang bên: trống giữa sân chắn đường bắn thẳng
    t.place(p, 3, 2);
    const n = k.hp;
    t.press(p, BTN.A, k); t.run(1.5);
    expect(k.hp).toBeLessThan(n);
  });
  it('tim khép rồi rễ cái mọc lại đúng lúc tim được hở tiếp; cây đè sớm hơn thì không tính', () => {
    const t = yard();
    t.place(t.players[0], 0, 9);
    chop(t, 0); wait(t);
    const first = t.acts('open')[0].t;
    t.run(TREANT.heart.open + 1);
    chop(t, 1); wait(t);
    expect(t.acts('open')).toHaveLength(1);
    while (t.clock.now < first + TREANT.heart.open + TREANT.heart.rest) t.tick();
    t.run(0.1);
    expect(root(t)).toBeDefined();
    chop(t, 2); wait(t);
    expect(t.acts('open')).toHaveLength(2);
  });
  it('hết cây thì 20 giây sau mọc lại đủ bốn; sang đoạn 2 thì cây và rễ cái biến mất, không mọc nữa', () => {
    const t = yard(), trees = t.g.floor.bamboo!.treant!.trees.map((id) => t.g.obj(id));
    t.place(t.players[0], 0, 9);
    for (let i = 0; i < 4; i++) { chop(t, i); wait(t); }
    expect(trees.every((o) => o.st >= 2)).toBe(true);
    t.run(FELL.regrow + 1);
    expect(trees.map((o) => o.st)).toEqual([0, 0, 0, 0]);
    chop(t, 3); // đang đổ dở đúng lúc sang đoạn
    t.drop(TREANT.phases[0]); t.run(FELL.regrow + 3);
    expect(trees.map((o) => o.st)).toEqual([2, 2, 2, 2]);
    expect(root(t)).toBeUndefined();
  });
});

describe('quả gỗ', () => {
  it('luôn rung ở bên tre đang nằm; không ai gõ thì lăn hết lối, trúng người một lần, tim vẫn khép', () => {
    for (const seed of [7, 8]) {
      const t = yard(['mage'], { seed }), p = t.players[0];
      t.drop(TREANT.phases[0]);
      const side = t.until('shake').n;
      expect(t.g.obj(t.wallOf(side).obj).st).toBe(0);
      t.place(p, 7.5 * side, 6);
      const hp = p.hp;
      t.until('burst');
      expect(hp - p.hp).toBeCloseTo(TREANT.roll.dmg * SCALE.dmg[0]);
      expect(t.acts('open')).toHaveLength(0);
    }
  });

  it('tre mọc thì người đứng sau vách không mất máu, và client biết quả dội trước khi nó chạm vách', () => {
    const t = yard(), p = t.players[0];
    t.drop(TREANT.phases[0]);
    const side = t.until('shake').n;
    t.knock(p, side);
    t.place(p, 7.5 * side, 8);
    const hp = p.hp, e = t.until('bounce'), stop = Math.abs(e.n), wall = t.wallOf(side);
    expect(t.clock.now).toBeLessThan(e.t + stop / TREANT.roll.speed - 0.3);
    // hai phía cùng một hàm: quả chạm vách rồi về đúng thân
    expect(Math.abs(fruitAt(t.y, side, stop / TREANT.roll.speed - 1e-4, stop).z - wall.z)).toBeCloseTo(TREANT.roll.thick, 1);
    const open = t.until('open'), end = fruitAt(t.y, side, open.t - e.t, stop);
    expect(Math.hypot(end.x - t.y.x, end.z - t.y.z)).toBeLessThan(0.5);
    expect(p.hp).toBe(hp);
  });

  it('gõ muộn, tre chưa kịp mọc lúc quả tới vách thì quả vẫn lọt', () => {
    const t = yard(), p = t.players[0];
    t.drop(TREANT.phases[0]);
    const side = t.until('shake').n, e = t.until('roll');
    t.run(e.t + e.dur - t.clock.now - 0.1);
    t.knock(p, side); t.place(p, 0, 10);
    t.until('burst');
    expect(t.acts('bounce')).toHaveLength(0);
  });

  it('hụt một quả thì quả sau về bên tre đang mọc và tự dội, Kẻ Gõ Tre có gõ cũng không lật được; rồi lại phải gõ như thường', () => {
    const t = yard(); t.drop(TREANT.phases[0]);
    const up = () => t.rule.state(t.y.room.id)!.up, first = t.until('shake').n;
    expect(t.wallOf(first).row).not.toBe(up());
    t.until('burst');
    const gift = t.until('shake').n;
    expect(t.wallOf(gift).row).toBe(up());
    expect(t.rule.knock(t.y.room.id, null, t.boss())).toBe(false);
    expect(t.until('open').n).toBe(2);
    expect(t.wallOf(t.until('shake').n).row).not.toBe(up());
  });
  it('trùm choáng thì quả đã rung vẫn rơi, còn vùng báo; trùm gục thì mọi vùng báo tắt và phòng mở', () => {
    const t = yard();
    t.drop(TREANT.phases[0]);
    t.until('roll');
    t.boss().stun = t.clock.now + 1; t.run(0.3);
    expect(t.g.teles).toHaveLength(1);
    t.g.hurtFoe(t.boss(), { by: t.players[0], dmg: 1e6 }); t.tick(); t.tick();
    expect(t.g.teles).toHaveLength(0);
    expect(t.g.done.has(t.y.room.id)).toBe(true);
    expect(t.rule.walls(t.y.room.id).every((w) => t.g.obj(w.obj).st === 0)).toBe(true);
  });
});

describe('trống hội', () => {
  it('đánh bằng E: 3 giây mọi đòn nhắm vào trống, 20 giây sau mới dùng lại được', () => {
    const t = yard(['warrior', 'mage'], { wild: true }), o = t.g.obj(t.g.floor.bamboo!.treant!.drum), p = t.players[0];
    const use = () => { p.m = newMove({ x: o.x + 1.4, z: o.z }); t.press(p, BTN.USE); };
    for (const q of t.players) q.invulnUntil = Infinity;
    t.run(3);
    t.boss().ai.state = 'idle'; t.g.cancel(t.boss()); t.boss().ai.next = 0;
    use();
    expect(o.st).toBe(3);
    const from = t.acts('gaze').at(-1)?.t ?? t.clock.now, aimed: Ev[] = [];
    for (const q of t.players) t.place(q, 9, 9);
    t.run(TREANT.drum.gaze);
    aimed.push(...t.events.filter((e): e is Ev => e.k === 'treant' && e.t >= from && (e.what === 'rise' || e.what === 'lash')));
    expect(aimed.length).toBeGreaterThan(0);
    // rễ trồi ngay tại trống; rễ quất đi ngang qua nó
    for (const e of aimed) {
      const k = t.y, l = Math.hypot(e.x - k.x, e.z - k.z), off = Math.abs((o.x - k.x) * (e.z - k.z) - (o.z - k.z) * (e.x - k.x)) / l;
      expect(e.what === 'rise' ? Math.hypot(e.x - o.x, e.z - o.z) : off).toBeLessThan(0.05);
    }
    use();
    expect(t.acts('gaze')).toHaveLength(1);
    t.run(TREANT.drum.cd);
    expect(o.st).toBe(1);
  });
});

describe('nước lên', () => {
  /** sang thẳng đoạn 3, trả giờ con nước đầu tiên */
  const flood = (t: ReturnType<typeof yard>) => { t.drop(TREANT.phases[1]); t.tick(); t.moc.debt.clear(); t.place(t.players[0], 0, 10); return t.moc.surge; };
  const reach = (t: ReturnType<typeof yard>, off: number) => { const at = t.moc.surge; while (t.clock.now < at - 1e-6) { t.moc.off = off; t.tick(); } t.run(0.1); };

  it('lệch trong khoảng cho phép lúc nước tới thì cọc đâm trúng tim; lệch quá thì rễ quét trước mũi, tim vẫn khép', () => {
    for (const off of [-TREANT.flood.tol + 0.05, 0, TREANT.flood.tol - 0.05]) { const t = yard(); flood(t); reach(t, off); expect(t.acts('open').map((e) => e.n)).toEqual([3]); expect(t.acts('rake')).toHaveLength(0); }
    for (const off of [-TREANT.flood.off, TREANT.flood.off]) {
      const t = yard(); flood(t); reach(t, off);
      expect(t.acts('open')).toHaveLength(0);
      const p = t.players[0], e = t.acts('rake')[0];
      t.place(p, -9, -3); p.hp = p.mhp; p.invulnUntil = 0; t.run(e.dur + 0.1);
      expect(p.hp).toBeLessThan(p.mhp);
    }
  });
  it('mỗi con nước trượt liền nhau thì khoảng trúng rộng thêm, trượt hai con thì con thứ ba chắc trúng; trúng rồi thì về như cũ; người vào lại đọc được đúng bề rộng', () => {
    const t = yard(), far = TREANT.flood.off; flood(t);
    const brink = t.g.obj(t.g.floor.bamboo!.treant!.brink), tol = () => aimTol(brink.v);
    expect(tol()).toBe(TREANT.flood.tol);
    for (const k of [1, 2]) { reach(t, far); expect([t.acts('open').length, brink.v]).toEqual([0, k]); }
    expect(tol()).toBe(far);
    t.g['sendFloor'](t.players[0]);
    expect(t.msgs[0].flatMap((m) => (m.t === 'floor' ? m.objs : [])).filter((o) => o[0] === brink.id).at(-1)?.slice(0, 3)).toEqual([brink.id, 1, 2]);
    reach(t, far);
    expect([t.acts('open').length, brink.v, tol()]).toEqual([1, 0, TREANT.flood.tol]);
  });
  it('chỗ đứng lái gốc cây: dồn sang bên nào thì nó về bên kia, hai bên bằng nhau thì triệt tiêu; người gục hay rớt mạng không tính nên không làm kẹt', () => {
    const go = (xs: number[], gone: 'down' | 'away' | null, from = 2) => {
      const t = yard(['warrior', 'mage']); flood(t); t.moc.off = from;
      if (gone === 'away') t.players[1].awaySince = t.clock.now; else if (gone) { t.players[1].life = 'down'; t.players[1].downUntil = 1e9; }
      t.players.forEach((p, i) => t.place(p, xs[i], 10)); t.run(1.5);
      return t.moc.off - from;
    };
    expect(go([8, 0], null)).toBeLessThan(-1.5);
    expect(go([-8, 0], null, -2)).toBeGreaterThan(1.5);
    expect(Math.abs(go([8, -8], null))).toBeLessThan(0.8);
    for (const gone of ['down', 'away'] as const) expect(go([8, -8], gone), gone).toBeLessThan(-1.5);
  });
  it('rễ quét chỉ dài 5 m trước mũi: đứng lùi lại thì không dính', () => {
    const t = yard(); flood(t); reach(t, 3);
    const p = t.players[0];
    t.place(p, 0, 0.6); p.hp = p.mhp; t.run(1.5);
    expect(p.hp).toBe(p.mhp);
  });
  it('con nước báo trước 2 giây, cách nhau 13 giây, và chờ khi tim chưa hở lại được', () => {
    const t = yard(), first = flood(t);
    reach(t, 0);
    const a = t.acts('wave')[0];
    expect(a.t + a.dur).toBeCloseTo(first, 1);
    expect(a.dur).toBeCloseTo(TREANT.flood.surge, 1);
    expect(t.moc.surge - first).toBeCloseTo(TREANT.flood.every);
    t.run(0.1);
    while (t.acts('wave').length < 2) t.tick();
    expect(t.moc.ready || t.moc.surge - t.clock.now <= TREANT.flood.surge).toBe(true);
  });
  it('dải đất sát gốc sụt xuống: người đứng đó được xô lùi từ từ, rồi không ai bước ra nước được nữa', () => {
    for (const seed of [7, 17]) {
      const t = yard(['warrior'], { seed }), p = t.players[0], z = () => (p.m.z - t.y.cz) * t.y.f, seen: number[] = [];
      t.drop(TREANT.phases[1]); t.place(p, 8, -7.2); seen.push(z());
      for (let i = 0; i < 80; i++) { t.tick(); seen.push(z()); }
      expect(z()).toBeGreaterThan(-BRINK + 0.3);
      for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i] - seen[i - 1])).toBeLessThan(0.12);
      expect(t.g.world.free(t.y.cx + 2, t.y.cz - t.y.f * 6, 0.3)).toBe(false);
    }
  });
  it('gốc cây trôi lệch nhiều nhất 3 m, vòng va và mọi máy đọc cùng một chỗ trong snapshot', () => {
    const t = yard(); flood(t);
    let top = 0;
    for (let i = 0; i < 60 * 12; i++) { t.tick(); top = Math.max(top, Math.abs(t.moc.off)); }
    expect(top).toBeLessThanOrEqual(TREANT.flood.off);
    expect(top).toBeGreaterThan(TREANT.flood.tol);
    const snap = (t.msgs[0].filter((m) => m.t === 's').at(-1) as Extract<ServerMsg, { t: 's' }>).e.find((e) => e[0] === t.boss().id)!;
    expect(snap[2] - t.y.x).toBeCloseTo(t.moc.off, 0);
  });
});

describe('chuyển đoạn, vào lại, gục cả nhóm', () => {
  it('sang đoạn 2: tre mọc, 2 giây không có đòn nào', () => {
    const t = yard(['warrior'], { wild: true });
    t.players[0].invulnUntil = Infinity;
    t.run(3);
    t.drop(TREANT.phases[0]);
    const at = t.clock.now, n = t.events.length;
    expect(t.g.teles.filter((q) => q.o.foe?.kind === 'treant')).toHaveLength(0);
    t.run(TREANT.calm - 0.05);
    expect(t.events.slice(n).filter((e) => e.k === 'treant' && e.t > at)).toHaveLength(0);
    expect(t.rule.state(t.y.room.id)!.up).toBeGreaterThanOrEqual(0);
  });

  it('nối lại giữa đoạn 2: nhận đúng quả gỗ đang diễn và tim đang hở, với giờ gốc', () => {
    const t = yard(['warrior', 'mage']), b = t.players[1];
    t.drop(TREANT.phases[0]);
    const back = () => { t.msgs[1].length = 0; for (const part of t.g.parts.list) part.resync?.(b); t.run(0.1); return t.msgs[1].flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e): e is Ev => e.k === 'treant'); };
    const shake = t.until('shake');
    t.run(1);
    expect(back()).toContainEqual(shake);
    t.knock(t.players[0], shake.n); t.place(t.players[0], 0, 10);
    const open = t.until('open');
    t.run(2);
    expect(back()).toContainEqual(open);
  });

  it('cả nhóm gục: trống, tre, quả gỗ, máu trùm về như cũ và đánh lại được từ đầu', () => {
    const t = yard(['warrior', 'mage']), drum = t.g.obj(t.g.floor.bamboo!.treant!.drum);
    t.players[0].m = newMove({ x: drum.x + 1.4, z: drum.z }); t.press(t.players[0], BTN.USE);
    t.drop(TREANT.phases[0]);
    t.until('roll');
    for (const p of t.players) t.g.hurtPlayer(p, 1e5, { pure: true });
    for (let i = 0; i < 600 && t.g.active; i++) t.tick();
    expect(t.g.active).toBe(null);
    expect(t.boss()).toBeUndefined();
    expect([drum.st, t.g.teles.length, t.rule.state(t.y.room.id)!.up]).toEqual([0, 0, -1]);
    t.enter();
    expect([t.boss().hp, drum.st]).toEqual([t.boss().mhp, 1]);
    const n = t.acts('shake').length;
    t.run(6);
    expect(t.acts('shake')).toHaveLength(n);
  });
  it('cả nhóm gục ở đoạn 3: nước rút, gốc cây về giữa, bốn cây mọc lại, rễ cái che tim như lúc đầu', () => {
    const t = yard(['warrior', 'mage']), trees = t.g.floor.bamboo!.treant!.trees.map((id) => t.g.obj(id));
    t.drop(TREANT.phases[1]); t.until('wave');
    for (const p of t.players) t.g.hurtPlayer(p, 1e5, { pure: true });
    for (let i = 0; i < 600 && t.g.active; i++) t.tick();
    expect([t.moc.phase, t.moc.off, t.g.teles.length]).toEqual([1, 0, 0]);
    expect(trees.map((o) => [o.st, o.v])).toEqual(trees.map(() => [0, 0]));
    t.enter();
    expect([...t.g.foes.values()].map((f) => f.kind).sort()).toEqual(['root', 'treant']);
    const waves = t.acts('wave').length;
    t.run(TREANT.flood.first + 1);
    expect(t.acts('wave')).toHaveLength(waves);
  });
  it('nối lại giữa đoạn 1: thấy rễ cái đang che tim; đang hở thì nhận đúng giờ hở', () => {
    const t = yard(['warrior', 'mage']), root = () => [...t.g.foes.values()].some((f) => f.kind === 'root');
    const back = () => { t.msgs[1].length = 0; for (const part of t.g.parts.list) part.resync?.(t.players[1]); t.run(0.1); return t.msgs[1].flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e): e is Ev => e.k === 'treant' && e.what === 'open'); };
    expect(root()).toBe(true); expect(back()).toHaveLength(0);
    t.moc.bare(1); const at = t.clock.now; t.run(2);
    const got = back();
    expect(got).toMatchObject([{ dur: TREANT.heart.open, n: 1 }]); expect(got[0].t).toBeCloseTo(at);
  });
  it('nối lại giữa đoạn 3: nhận đúng con nước đang tới, với giờ gốc', () => {
    const t = yard(['warrior', 'mage']);
    t.drop(TREANT.phases[1]);
    const e = t.until('wave'), got: GameEvent[] = [];
    for (const part of t.g.parts.list) part.resync?.(t.players[1]);
    t.run(0.1);
    for (const m of t.msgs[1]) if (m.t === 's') got.push(...(m.ev ?? []));
    expect(got.filter((q): q is Ev => q.k === 'treant' && q.what === 'wave').map((q) => q.t)).toEqual([e.t, e.t]);
  });
});

it('thân cây chặn chân mà không chặn đạn, ở mọi kiểu lật', () => {
  for (const seed of [7, 8, 9, 1001]) {
    const t = yard(['archer'], { seed }), { x, z, cx, cz, f } = t.y;
    expect(t.g.world.free(x, z + f, 0.45)).toBe(false);
    expect(t.g.world.los({ x: cx, z: cz + f * 8 }, { x, z })).toBe(true);
    expect(Math.abs(laneStart(t.y, 1).x - t.wallOf(1).x)).toBeLessThan(0.01);
  }
});

describe('món nợ của con cọp', () => {
  const cats = (t: ReturnType<typeof yard>) => [...t.g.foes.values()].filter((f) => f.kind === 'tiger');
  const debts = (t: ReturnType<typeof yard>) => t.acts('debt').map((e) => e.n);
  const last = (fate: Fate | null, o: { wild?: boolean; seed?: number; classes?: ClassId[] } = {}) => { const t = yard(o.classes ?? ['warrior'], { ...o, fate }); t.drop(TREANT.phases[0]); t.tick(); t.drop(TREANT.phases[1]); return t; };

  it('đã cứu (hay bản lưu cũ chưa có số phận): cọp chạy ra, xé vỏ cho tim hở 6 giây, rồi rời sân; cả trận một lần', () => {
    for (const fate of ['saved', null] as const) {
      const t = last(fate), e = t.until('open', 12);
      expect([e.n, e.dur, debts(t)]).toEqual([4, TREANT.heart.open, [1]]);
      const c = cats(t)[0], k = t.boss();
      expect(Math.hypot(c.x - k.x, c.z - k.z), 'đứng sát thân lúc xé').toBeLessThan(4.5);
      t.run(4);
      expect(cats(t)).toHaveLength(0);
      t.run(40);
      expect(debts(t)).toEqual([1, 2]);
    }
  });
  it('mọi bước của cọp là chạy hoặc nhảy có đường bay, không dịch chỗ tức thời', () => {
    const t = last('saved');
    let was: { x: number; z: number } | null = null, top = 0;
    for (let i = 0; i < 8 / DT; i++) { t.tick(); const c = cats(t)[0]; if (c && was) top = Math.max(top, Math.hypot(c.x - was.x, c.z - was.z) / DT); was = c ? { x: c.x, z: c.z } : null; }
    expect(top).toBeGreaterThan(5); expect(top).toBeLessThan(TIGER.pounce.speed * 1.2);
  });
  it('tim đang hở lúc sang đoạn cuối thì khép lại, và cọp chờ đủ 6 giây mới xé', () => {
    const t = yard(['warrior'], { fate: 'saved' });
    t.drop(TREANT.phases[0]); t.tick();
    expect(t.moc.bare(2)).toBe(true);
    t.run(1); t.drop(TREANT.phases[1]);
    const shut = t.acts('shut').at(-1)!, e = t.until('open', 12);
    expect(t.moc.phase).toBe(3);
    expect(e.n).toBe(4);
    expect(e.t - shut.t).toBeGreaterThanOrEqual(TREANT.heart.rest - 1e-6);
  });
  it('đã giết: hồn cọp vồ đúng hai lượt, báo đủ giây, có đường nhảy, rồi tan; tim không hở nhờ nó', () => {
    const t = last('slain', { classes: ['warrior', 'mage'] }), from = t.events.length;
    const ids = new Set<number>(); t.run(8); for (const e of t.events.slice(from)) if (e.k === 'leap') ids.add(e.id);
    const ev = t.events.slice(from), leaps = ev.filter((e) => e.k === 'leap'), rings = ev.filter((e) => e.k === 'tele' && leaps.some((l) => l.k === 'leap' && l.tid === e.tid));
    expect(debts(t)).toEqual([-1, -2]); expect(ids.size).toBe(1);
    expect(leaps).toHaveLength(2); expect(rings).toHaveLength(2);
    for (const e of rings) if (e.k === 'tele') expect(e.t1 - e.t0).toBeGreaterThanOrEqual(1 - 1e-6);
    expect(cats(t)).toHaveLength(0);
    expect(t.acts('open')).toHaveLength(0);
  });
  it('lúc hồn cọp vồ thì trùm không ra đòn nào', () => {
    const t = last('slain', { wild: true }), from = t.events.length, gone = () => t.events.findIndex((e) => e.k === 'tiger' && e.what === 'leave');
    while (gone() < 0) t.tick();
    const during = t.events.slice(from, gone());
    expect(during.filter((e) => e.k === 'leap')).toHaveLength(2);
    expect(during.filter((e) => e.k === 'treant' && ['rise', 'lash', 'sweep'].includes(e.what))).toHaveLength(0);
  });
  it('cọp và hồn cọp không ăn đòn, không chắn đạn, không phải quái của phòng: trùm gục là xong trận', () => {
    for (const fate of ['saved', 'slain'] as const) {
      const t = last(fate);
      while (!cats(t).length) t.tick();
      const c = cats(t)[0], hp = c.hp;
      expect(t.g.hurtFoe(c, { by: t.players[0], dmg: 500 })).toBe(0);
      expect(c.hp).toBe(hp);
      t.boss().hp = 0; t.boss().dead = true; t.tick(); t.tick();
      expect(t.g.done.has(t.y.room.id)).toBe(true);
      expect(cats(t)).toHaveLength(0);
      expect(t.events.filter((e) => e.k === 'boss' && e.what === 'dead')).toHaveLength(1);
    }
  });
  it('tên bắn vào thân bay xuyên hồn cọp đang đứng chắn giữa', () => {
    const t = last('slain', { classes: ['archer'] }), p = t.players[0], k = t.boss();
    while (!cats(t).length) t.tick();
    const c = cats(t)[0]; t.place(p, 3, 2); p.invulnUntil = 1e9;
    c.x = (p.m.x + k.x) / 2; c.z = (p.m.z + k.z) / 2;
    const n = k.hp; t.press(p, BTN.A, k); t.run(0.6);
    expect(k.hp).toBeLessThan(n);
  });
  it('cả nhóm gục giữa cảnh rồi đánh lại: cọp về như chưa tới, và tới lại một lần', () => {
    const t = last('saved');
    while (!cats(t).length) t.tick();
    for (const p of t.players) { p.hp = 0; t.g.hurtPlayer(p, 999, {}); }
    for (let i = 0; i < 20 / DT && cats(t).length; i++) t.tick();
    expect(cats(t)).toHaveLength(0);
    t.run(6); t.enter();
    t.drop(TREANT.phases[0]); t.tick(); t.drop(TREANT.phases[1]); t.run(12);
    expect(debts(t).filter((n) => n === 1)).toHaveLength(2);
  });
});
