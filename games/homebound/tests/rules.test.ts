// Mỗi luật của đợt 1 một test.
import { lane } from '@hub/core/server/lane.ts';
import { describe, expect, it } from 'vitest';
import { homebound } from '../server/def.ts';
import { parseGame, parseSave, parseSetup } from '../server/protocol.ts';
import { Room } from '../server/room.ts';
import { BOOM, CINE, CORE, DAY, DT, HOP, HOURS, LAUNCH, MOVE, PACK, PUT, RAID, SHIELD, SHIP, STORM, VITALS } from '../shared/config.ts';
import { itemIndex, N_ITEMS, NODES, siteIndex, SITES, UPGRADES } from '../shared/data.ts';
import type { ItemId, SiteId } from '../shared/data.ts';
import { buildMap, SHELL } from '../shared/map.ts';
import { dynamicSolids } from '../shared/state.ts';
import { goal } from '../shared/story.ts';
import { BTN, F } from '../shared/types.ts';
import type { ServerMsg } from '../shared/types.ts';
import { newMove, step, World } from '../shared/world.ts';
import { arena, flat, input, runner, setup } from './helpers.ts';
import { POD } from '../shared/ship.ts';
import type { ShipMap } from '../shared/ship.ts';

const I = (id: ItemId) => itemIndex(id);
const has = (t: { events: { e: string }[] }, e: string) => t.events.some((v) => v.e === e);
const USE = () => ({ b: BTN.USE });
/** dựng sẵn công trình */
function build(t: ReturnType<typeof arena>, ...ids: SiteId[]) {
  for (const id of ids) t.game.camp.s.sites[siteIndex(id)].done = 1;
  t.game.camp.sync();
}
/** đứng cách chỗ `at` d mét về phía +z, quay mặt vào */
function face(t: ReturnType<typeof arena>, k: number, at: { x: number; z: number }, d: number) {
  const p = t.players[k];
  t.game.teleport(p, at.x, at.z + d);
  p.m.yaw = Math.PI;
  return p;
}

describe('bước đi trên bản đồ mới', () => {
  it('tường chặn người và đạn, ngoài bán kính bị giữ lại', () => {
    const w = new World(flat([], { walls: [{ x: 0, z: 3, hx: 2, hz: 0.15, h: 3 }], radius: 10 })), m = newMove({ x: 0, z: 0 });
    for (let k = 0; k < 120; k++) step(w, m, input(k, { mz: 1, b: BTN.RUN }), { mode: 'free', px: 0, pz: 0 });
    expect(m.z).toBeCloseTo(3 - 0.15 - 0.38, 3);
    expect(w.rayGround({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, 40)).toBeCloseTo(2.85, 5);
    for (let k = 0; k < 600; k++) step(w, m, input(k, { mx: 1, b: BTN.RUN }), { mode: 'free', px: 0, pz: 0 });
    expect(Math.hypot(m.x, m.z)).toBeCloseTo(10, 3);
  });
  it('nấm nhún bật cao, lội nước chậm, ôm thùng chậm hơn, đang bận thì đứng yên', () => {
    const w = new World(flat([], { water: { x: 20, z: 0, r: 8, y: 0.5 } }));
    w.setHops([{ x: 0, z: 0 }]);
    const m = newMove({ x: 0, z: 0 });
    expect(step(w, m, input(1), { mode: 'free', px: 0, pz: 0 }).bounced).toBe(true);
    expect(m.vy).toBe(MOVE.hop);
    const speed = (x: number, mode: 'free' | 'crate' | 'busy') => {
      const q = newMove({ x, z: 1 });
      for (let k = 0; k < 40; k++) step(w, q, input(k, { mz: 1 }), { mode, px: 0, pz: 0 });
      return q.vz;
    };
    expect(speed(40, 'free')).toBeCloseTo(MOVE.walk, 4);
    expect(speed(20, 'free')).toBeCloseTo(MOVE.walk * MOVE.wade, 4);
    expect(speed(40, 'crate')).toBeCloseTo(MOVE.walk * MOVE.crate, 4);
    expect(speed(40, 'busy')).toBe(0);
  });
  it('tất định hai phía khi có tường, nấm và vật động', () => {
    const t = setup(1, 5), g = t.game, map = buildMap(5), b = new World(map);
    for (const id of ['bench', 'dome', 'garden'] as const) g.camp.s.sites[siteIndex(id)].done = 1;
    g.camp.s.laid = [{ id: 1, k: 'hop', x: 0, z: 2, until: 1e12 }];
    g.camp.sync();
    const s = JSON.parse(JSON.stringify(g.camp.s)) as typeof g.camp.s;
    b.setDynamic(dynamicSolids(map, s)); b.setHops(s.laid);
    const m = newMove({ x: 0, z: 2 });
    let n = newMove({ x: 0, z: 2 }), bounced = 0;
    for (let k = 0; k < 4000; k++) {
      const yaw = Math.sin(Math.floor(k / 70) * 12.9) * 3, i = input(k, { mx: Math.sin(yaw), mz: Math.cos(yaw), b: k % 200 < 60 ? BTN.RUN : 0 });
      const o = { mode: 'free' as const, px: 0, pz: 0 };
      if (step(g.world, m, i, o).bounced) bounced++;
      step(b, n, i, o);
      expect(n).toEqual(m);
      n = JSON.parse(JSON.stringify(n));
    }
    expect(bounced).toBeGreaterThan(0);
  });
});

describe('đào, góp, kho, vườn, đồ dùng', () => {
  const ore = { nodes: [{ k: 'ore' as const, x: 30, z: 20, r: 0, s: 1 }] };
  it('giữ E đủ lâu thì được một món, nhả ra là mất tiến độ, ba lô đầy thì thôi', () => {
    const t = arena(1, [], ore), g = t.game, p = face(t, 0, ore.nodes[0], 1.5);
    g.camp.s.nodes = '4';
    const sec = NODES.find((n) => n.id === 'ore')!.sec;
    t.run(sec - 0.1, USE);
    expect(p.act?.t).toBeGreaterThan(0.8);
    t.run(DT);
    expect(p.act).toBeNull();
    expect(p.pack[I('ore')]).toBe(0);
    t.run(sec + 0.1, USE);
    expect(p.pack[I('ore')]).toBe(1);
    expect(g.camp.s.nodes).toBe('3');
    p.pack[I('ore')] = PACK - 1;
    t.run(sec + 0.1, USE);
    expect(has(t, 'full')).toBe(true);
    t.run(sec + 0.1, USE);
    expect(g.camp.s.nodes).toBe('2');
    expect(g.target(p)).toMatchObject({ hold: -1, label: 'Ba lô đầy' });
  });
  it('hai người cùng đào một mạch thì nhanh hơn và cứ ba lần được thêm một món', () => {
    const t = arena(2, [], ore), [a, b] = t.players;
    face(t, 0, ore.nodes[0], 1.5); t.game.teleport(b, 31.5, 20); b.m.yaw = -Math.PI / 2;
    t.game.camp.s.nodes = '4';
    t.run(1.1 / 1.5 * 4 + 0.2, USE);
    expect(t.game.camp.s.nodes).toBe('0');
    expect(a.pack[I('ore')] + b.pack[I('ore')]).toBe(5);
  });
  it('tinh thể cần mũi khoan; làm ở bàn từ kho và ba lô', () => {
    const t = arena(1, [], { nodes: [{ k: 'crystal', x: 30, z: 20, r: 0, s: 1 }] }), g = t.game, p = face(t, 0, { x: 30, z: 20 }, 1.5);
    g.camp.s.nodes = '3';
    expect(g.target(p)).toMatchObject({ k: 'node', hold: -1, label: 'Cần mũi khoan' });
    build(t, 'bench');
    face(t, 0, g.world.map.sites.bench, 2);
    const cost = UPGRADES[0].cost;
    g.camp.s.stock[I('ore')] = cost.ore; p.pack[I('scrap')] = cost.scrap;
    t.room.handle(p, { t: 'craft', i: 0 });
    expect(g.camp.s.ups).toBe(1);
    expect([g.camp.s.stock[I('ore')], p.pack[I('scrap')]]).toEqual([0, 0]);
  });
  it('mạch mọc lại lúc bình minh, xác tàu thì không', () => {
    const t = arena(1, [], { nodes: [...ore.nodes, { k: 'scrap', x: 40, z: 20, r: 0, s: 1 }] }), s = t.game.camp.s;
    s.nodes = '00'; s.clock = 1 - DT / DAY / 2;
    t.run(DT);
    expect(s.nodes).toBe('40');
    expect(s.day).toBe(2);
  });
  it('góp từ ba lô trước rồi tới kho, đủ thì dựng xong, lưu và thành vật cản', () => {
    const t = arena(1), g = t.game, at = g.world.map.sites.bench, p = face(t, 0, at, 2);
    const n = SITES[0].cost.scrap;
    p.pack[I('scrap')] = 2; g.camp.s.stock[I('scrap')] = n + 4;
    expect(g.target(p)).toMatchObject({ k: 'site', label: `Góp vào Bàn chế tạo (còn ${n} mảnh tàu)` });
    t.run(PUT * n + 0.3, USE);
    expect(g.camp.s.sites[0].done).toBe(1);
    expect([p.pack[I('scrap')], g.camp.s.stock[I('scrap')]]).toEqual([0, 6]);
    expect(has(t, 'built')).toBe(true);
    expect(t.mail.some((m) => m.t === 'save')).toBe(true);
    expect(g.world.near(at.x, at.z).some((c) => c.r === at.rad)).toBe(true);
    expect(SITES[0].id).toBe('bench');
  });
  it('kho: cất nguyên liệu, giữ lại đồ dùng; trạm oxy đầy oxy, nhà vòm hồi máu gấp đôi', () => {
    const t = arena(1), g = t.game, p = face(t, 0, g.world.map.store, 2);
    p.pack[I('ore')] = 3; p.pack[I('berry')] = 2;
    t.run(DT, USE);
    expect([p.pack[I('ore')], p.pack[I('berry')], g.camp.s.stock[I('ore')]]).toEqual([0, 2, 3]);
    const pump = g.world.map.sites.pump1;
    g.teleport(p, pump.x + 2, pump.z); p.o2 = 10;
    t.run(1);
    expect(p.o2).toBeLessThan(10);
    build(t, 'pump1');
    t.run(1);
    expect(p.o2).toBeGreaterThan(40);
    g.teleport(p, 0, 5); p.hp = 10;
    t.run(1);
    const slow = p.hp - 10;
    build(t, 'dome'); p.hp = 10;
    t.run(1);
    expect(p.hp - 10).toBeCloseTo(slow * 2, 3);
  });
  /** người chơi k đứng ở kho */
  const atStore = (t: ReturnType<typeof arena>, ...ks: number[]) => ks.map((k) => { const p = face(t, k, t.game.world.map.store, 2); return p; });
  it('kho: cất nguyên liệu rồi bấm lần nữa thì lấy mỗi loại đồ dùng một món', () => {
    const t = arena(1), g = t.game, [p] = atStore(t, 0), s = g.camp.s;
    p.pack[I('ore')] = 2;
    s.stock[I('boom')] = 2; s.stock[I('hop')] = 1;
    expect(g.target(p)?.label).toBe('Cất đồ vào kho');
    t.run(DT, USE); t.run(DT);
    expect([p.pack[I('ore')], p.pack[I('boom')]]).toEqual([0, 0]);
    expect(g.target(p)?.label).toBe('Lấy đồ dùng từ kho');
    t.events.length = 0;
    t.run(DT, USE);
    expect([p.pack[I('hop')], p.pack[I('boom')], s.stock[I('hop')], s.stock[I('boom')], s.stock[I('ore')]]).toEqual([1, 1, 0, 1, 2]);
    expect(t.events.map((e) => e.e)).toEqual(['got', 'got']);
  });
  it('kho: ba lô gần đầy chỉ lấy vừa đủ; đầy hay kho trống thì nói rõ', () => {
    const t = arena(1), g = t.game, [p] = atStore(t, 0), s = g.camp.s;
    expect(g.target(p)).toMatchObject({ k: 'store', hold: -1, label: 'Kho chưa có gì để lấy' });
    for (const id of ['hop', 'lamp', 'boom'] as const) s.stock[I(id)] = 1;
    p.pack[I('berry')] = PACK - 2;
    t.run(DT, USE);
    expect([p.pack[I('hop')], p.pack[I('lamp')], p.pack[I('boom')], s.stock[I('boom')]]).toEqual([1, 1, 0, 1]);
    expect(g.target(p)).toMatchObject({ hold: -1, label: 'Ba lô đầy' });
  });
  it('kho: hai người thay nhau lấy thì tổng số món không đổi', () => {
    const t = arena(2), g = t.game, [a, b] = atStore(t, 0, 1), s = g.camp.s;
    g.teleport(b, a.m.x + 0.8, a.m.z); b.m.yaw = Math.PI;
    s.stock[I('boom')] = 3; s.stock[I('berry')] = 1;
    for (const who of [a, b, a, b]) { t.run(DT, (p) => ({ b: p === who ? BTN.USE : 0 })); t.run(DT); }
    for (const [id, n] of [['boom', 3], ['berry', 1]] as const) expect(a.pack[I(id)] + b.pack[I(id)] + s.stock[I(id)]).toBe(n);
    expect(s.stock[I('boom')]).toBe(0);
  });
  it('kho: hạt nổ trong ba lô vẫn lấy được sau khi lưu rồi mở lại', () => {
    const first = setup(1, 6);
    first.players[0].pack[I('boom')] = 2;
    const save = parseSave(JSON.parse(JSON.stringify(first.game.camp.toSave(first.game.seed))))!;
    const t = setup(1, 6, { save }), g = t.game, [p] = t.players, run = runner(t), at = g.world.map.store;
    g.teleport(p, at.x, at.z + 2); p.m.yaw = Math.PI;
    run(DT, USE);
    expect([p.pack[I('boom')], g.camp.s.stock[I('boom')]]).toEqual([1, 1]);
  });
  it('vườn: gieo món đang có nhiều nhất, chín thì hái', () => {
    const t = arena(1), g = t.game;
    build(t, 'garden');
    const p = face(t, 0, g.world.map.plots[1], 1);
    p.pack[I('berry')] = 2; p.pack[I('boom')] = 1;
    expect(g.target(p)?.label).toBe('Gieo quả mọng');
    t.run(1.05, USE);
    expect(g.camp.s.plots[1].k).toBe(I('berry'));
    expect(p.pack[I('berry')]).toBe(1);
    t.run(DT);
    g.camp.s.plots[1].g = 1;
    t.run(0.9, USE);
    expect(p.pack[I('berry')]).toBe(4);
    expect(g.camp.s.plots[1].k).toBe(-1);
  });
  it('nấm và củ đèn đặt trước mặt, quá số thì mất cái cũ nhất; quả mọng ăn được', () => {
    const t = arena(1), g = t.game, [p] = t.players;
    p.pack[I('hop')] = HOP.max + 1;
    for (let k = 0; k <= HOP.max; k++) { g.teleport(p, 30 + k * 3, 30); t.room.handle(p, { t: 'item', i: 0, yaw: 0, pit: 0 }); }
    expect(g.camp.s.laid.length).toBe(HOP.max);
    expect(g.camp.s.laid[0].x).toBe(33);
    expect(g.camp.s.laid[0].z).toBeCloseTo(31.4);
    p.pack[I('berry')] = 1; p.hp = 10; p.o2 = 10;
    t.room.handle(p, { t: 'item', i: 3, yaw: 0, pit: 0 });
    expect([p.hp, p.o2, p.pack[I('berry')]]).toEqual([10 + VITALS.berryHp, 10 + VITALS.berryO2, 0]);
  });
  it('hạt nổ bay vòng cung, nổ sau ngòi: phá đá, hất người', () => {
    const t = arena(1, [], { rocks: [{ x: 30, z: 29, r: 1.75, h: 3 }] }), g = t.game, [p] = t.players;
    g.teleport(p, 30, 25);
    p.pack[I('boom')] = 1;
    t.room.handle(p, { t: 'item', i: 2, yaw: 0, pit: 0.2 });
    t.run(BOOM.fuse - 0.1);
    expect(g.camp.s.rocks).toBe(0);
    t.run(0.2);
    expect(g.camp.s.rocks).toBe(1);
    expect(p.hp).toBe(VITALS.max - BOOM.self);
    expect(has(t, 'boom') && has(t, 'rock')).toBe(true);
  });
  it('đồ rơi tự nhặt khi đi vào, người vừa ném phải chờ; nhựa gai rơi từ quái', () => {
    const t = arena(2), g = t.game, [a, b] = t.players;
    g.teleport(a, 30, 30); g.teleport(b, 40, 30); a.m.yaw = 0;
    a.pack[I('ore')] = 2;
    t.room.handle(a, { t: 'toss', k: I('ore'), n: 2 });
    g.teleport(a, 30, 31);
    t.run(1);
    expect(a.pack[I('ore')]).toBe(0);
    g.teleport(b, 30, 31.5);
    t.run(DT);
    expect(b.pack[I('ore')]).toBe(2);
    g.foes.raid(1, true);
    const boss = g.foes.list.find((f) => f.k === 3)!;
    g.ev({ e: 'foeDie', id: boss.id });
    expect(g.camp.s.drops).toMatchObject([{ k: I('gel'), n: 10 }]);
  });
  it('kho giấu: 3 tinh thể, 3 nhựa, 1 hạt nổ', () => {
    const t = arena(1, [], { caches: [{ x: 30, z: 30 }] }), p = face(t, 0, { x: 30, z: 30 }, 1.2);
    t.run(DT, USE);
    expect([p.pack[I('crystal')], p.pack[I('gel')], p.pack[I('boom')], t.game.camp.s.caches]).toEqual([3, 3, 1, 1]);
  });
});

describe('đồ nặng', () => {
  it('mỗi người một món; lõi cắm vào ổ, ba phần chỉ cắm khi đã có khung', () => {
    const t = arena(1), g = t.game, [p] = t.players, pad = g.world.map.pad;
    g.loads[1].place(30, 30); g.loads[2].place(30.5, 30);
    g.teleport(p, 30, 31);
    t.run(DT, USE);
    expect(g.loads.filter((l) => l.a === p.id).length).toBe(1);
    g.loads[0].place(1, 1); g.loads[1].release(p.id); g.loads[2].release(p.id);
    for (const k of [1, 2, 3]) g.loads[k].place(pad.x + k, pad.z);
    t.run(DT);
    expect(g.loads.map((l) => l.docked)).toEqual([1, 0, 0, 0]);
    build(t, 'frame');
    t.run(DT);
    expect(g.loads.map((l) => l.docked)).toEqual([1, 1, 1, 1]);
    expect(t.events.filter((e) => e.e === 'dock').length).toBe(4);
  });
  it('rơi khỏi lưng rùa thì xuống tầng thấp hơn, không kẹt trong mai', () => {
    const t = setup(1, 3), g = t.game, l = g.loads[3], c = g.world.map.loads.cell, [p] = t.players;
    expect(l.y).toBeCloseTo(SHELL[2][1] + g.world.map.height(c.x, c.z), 1);
    g.teleport(p, c.x, c.z + 0.5); p.m.y = l.y;
    expect(l.grab(p)).toBe(true);
    // người nhảy khỏi mai, kéo theo pin
    g.teleport(p, c.x + 9, c.z);
    for (let k = 0; k < 10; k++) l.tick(g.host.players, false);
    l.release(p.id);
    for (let k = 0; k < 300; k++) l.tick(g.host.players, false);
    expect(l.y).toBeLessThan(g.world.map.height(l.x, l.z) + 0.1);
    for (const [r] of SHELL) expect(Math.hypot(l.x - c.x, l.z - c.z)).toBeGreaterThan(r);
  });
});

describe('ngày, bão, tấn công, khiên, ngủ', () => {
  it('bão ngày 2: báo trước, ngoài trại hao oxy gấp ba, đứng sát nhau thì đỡ; ra đa báo sớm gấp đôi', () => {
    const drain = (apart: number, radar = false) => {
      const t = arena(2), g = t.game, s = g.camp.s, [a, b] = t.players;
      if (radar) { build(t, 'radar'); g.loads[0].dock(); }
      g.teleport(a, 60, 0); g.teleport(b, 60 + apart, 0);
      s.day = 2; s.clock = STORM.clock - (STORM.warn * 2) / DAY - DT / DAY;
      g.camp.dawn();
      t.run(STORM.warn + DT * 3);
      const early = !!s.storm && s.storm.at - t.clock.now > 30;
      t.run(STORM.warn + 1);
      const o2 = a.o2;
      t.run(10);
      return { used: o2 - a.o2, early, t };
    };
    const far = drain(20), near = drain(1), base = (VITALS.max / VITALS.o2Out) * 10;
    expect(far.used).toBeCloseTo(base * STORM.drain, 1);
    expect(near.used).toBeCloseTo(base * STORM.share, 1);
    expect(drain(20, true).early).toBe(true);
    far.t.run(STORM.sec);
    expect(far.t.game.camp.s.storm).toBeNull();
    expect(far.t.events.filter((e) => e.e === 'storm').map((e) => e.e === 'storm' && e.k)).toEqual(['warn', 'start', 'end']);
  }, 30_000);
  it('đợt tấn công từ đêm 2, khiên đỡ, sửa được; mọi người gục thì mất nửa kho và đợt tan', () => {
    const t = arena(1), g = t.game, s = g.camp.s, [p] = t.players;
    build(t, 'shield'); g.loads[0].dock(); g.camp.shieldUp();
    expect(s.shield).toBe(SHIELD.hp);
    g.biteShield(30);
    face(t, 0, g.world.map.sites.shield, 2);
    t.run(1, USE);
    expect(s.shield).toBeCloseTo(SHIELD.hp - 30 + SHIELD.mend, 0);
    s.day = 2; g.camp.dawn(); s.clock = RAID.clock;
    t.run(DT * 2);
    expect(s.raid).toBe(RAID.base);
    s.stock[I('ore')] = 9;
    g.hurt(p, 999, 0);
    t.run(DT);
    expect([s.raid, s.stock[I('ore')], p.down]).toEqual([0, 5, false]);
  });
  it('ngủ: chỉ khi tới giờ, hết quái và mọi người đang nối đều nằm; sang ngày, hồi đầy, cây lớn, lưu', () => {
    const t = arena(3), g = t.game, s = g.camp.s, [a, b, c] = t.players, bed = g.world.map.bed;
    for (const [k, p] of [a, b].entries()) { g.teleport(p, bed.x + k - 0.5, bed.z - 0.8); p.m.yaw = 0; }
    t.run(DT, (p) => ({ b: p === a ? BTN.USE : 0 }));
    expect(s.beds).toEqual([]);
    s.clock = HOURS.sleep; s.plots[0] = { k: I('berry'), g: 0 }; a.hp = 20;
    c.awaySince = t.clock.now;
    t.run(DT);
    t.run(DT, (p) => ({ b: p === a ? BTN.USE : 0 }));
    expect(s.beds).toEqual([a.id]);
    t.run(DT, (p) => ({ b: p === b ? BTN.USE : 0 }));
    expect([s.day, a.hp, s.beds]).toEqual([2, VITALS.max, []]);
    expect(s.clock).toBeLessThan(0.01);
    expect(s.plots[0].g).toBeGreaterThan(0.5);
    expect(t.mail.some((m) => m.t === 'save' && m.s.day === 2)).toBe(true);
  });
  it('người duy nhất còn thức rớt mạng thì người đang nằm vẫn ngủ được', () => {
    const t = arena(2), g = t.game, s = g.camp.s, [a, b] = t.players, bed = g.world.map.bed;
    g.teleport(a, bed.x, bed.z - 0.8); s.clock = HOURS.sleep;
    t.run(DT, (p) => ({ b: p === a ? BTN.USE : 0 }));
    expect(s.day).toBe(1);
    b.awaySince = t.clock.now;
    t.run(DT);
    expect(s.day).toBe(2);
  });
});

describe('hâm máy và kết thúc', () => {
  function ready(size: number) {
    const t = arena(size), g = t.game;
    build(t, 'bench', 'frame', 'fuel');
    for (const l of g.loads) l.dock();
    t.players.forEach((_, k) => face(t, k, { x: g.world.map.pad.x + k - 0.5, z: g.world.map.pad.z }, 3));
    return t;
  }
  it('gạt cần thả đợt cuối có Mẹ Gai, quái gần bệ thì đứng đồng hồ, cả đội ngồi vào thì bay', () => {
    const t = ready(2), g = t.game, s = g.camp.s, [a, b] = t.players, pad = g.world.map.pad;
    t.run(LAUNCH.hold + 0.1, (p) => ({ b: p === a ? BTN.USE : 0 }));
    expect(s.launch).toBe(1);
    expect(g.foes.list.some((f) => f.k === 3)).toBe(true);
    const boss = g.foes.list[0];
    g.foes.tick = () => {};
    boss.x = pad.x + 2; boss.z = pad.z;
    const left = s.left;
    t.run(1);
    expect(s.left).toBe(left);
    (g.foes.list as unknown[]).length = 0;
    s.left = 0.05;
    t.run(0.1);
    expect(s.launch).toBe(2);
    t.run(DT, (p) => ({ b: p === a ? BTN.USE : 0 }));
    expect(g.cine).toBeNull();
    t.run(DT, (p) => ({ b: p === b ? BTN.USE : 0 }));
    expect(g.cine?.k).toBe('liftoff');
    const x = a.m.x;
    t.run(CINE.liftoff + 0.1, () => ({ mx: 1 }));
    expect([s.launch, a.m.x]).toEqual([3, x]);
    expect(t.mail.some((m) => m.t === 'end')).toBe(true);
  });
  it('một người rớt mạng khi lên tàu thì không giữ chân cả đội; robot cũng không tính', () => {
    const t = ready(2), g = t.game, s = g.camp.s, [a, b] = t.players;
    s.launch = 2;
    b.awaySince = t.clock.now;
    t.run(DT, (p) => ({ b: p === a ? BTN.USE : 0 }));
    expect(g.cine?.k).toBe('liftoff');
  });
});

describe('màn mở đầu, robot', () => {
  it('phòng mới ở trong tàu, không tụt oxy; chủ bỏ qua thì tàu nổ rồi sang Rêu với đồ tối thiểu', () => {
    const t = setup(2, 9, {}), g = t.game, [a, b] = t.players;
    expect(g.world.map.place).toBe('ship');
    for (let k = 0; k < 120; k++) t.tick();
    expect(a.o2).toBe(VITALS.max);
    t.room.handle(b, { t: 'skip' });
    expect(g.cine).toBeNull();
    t.room.handle(a, { t: 'skip' });
    for (let k = 0; k < CINE.crash * 60 + 3; k++) t.tick();
    expect(g.world.map.place).toBe('reu');
    expect([g.camp.s.stock[I('scrap')], g.camp.s.stock[I('berry')]]).toEqual([2, 1]);
    expect(t.mail.filter((m) => m.t === 'map').map((m) => m.t === 'map' && m.place)).toEqual(['ship', 'reu']);
    expect(t.events).toContainEqual({ e: 'cine', k: 'crash' });
  });
  it('trong tàu: nhấc thùng bằng E, mang vào khoang là cất, giữ cần gạt thì tàu phóng', () => {
    const t = setup(1, 9, {}), g = t.game, [p] = t.players, run = runner(t), st = g.prologue!.state;
    const c = st.crates[0];
    g.teleport(p, c.x, c.z + 0.9); p.m.yaw = Math.PI;
    run(DT, USE);
    expect(c.by).toBe(p.id);
    expect(g.stepOpts(p).mode).toBe('crate');
    g.teleport(p, POD.x, POD.z - 1);
    run(DT);
    expect(c.by).toBe(-1);
    const lever = (g.world.map as ShipMap).lever;
    g.teleport(p, lever.x, lever.z - 1); p.m.yaw = 0;
    run(SHIP.pod + 0.1, USE);
    expect(g.cine?.k).toBe('crash');
    run(CINE.crash + 0.1);
    expect(g.world.map.place).toBe('reu');
  });
  it('gục trong tàu thì sáu giây sau tự dậy tại chỗ', () => {
    const t = setup(1, 9, {}), g = t.game, [p] = t.players, x = p.m.x;
    g.hurt(p, 999, 0);
    for (let k = 0; k < 6 * 60 + 2; k++) t.tick();
    expect([p.down, p.m.x]).toEqual([false, x]);
  });
  it('solo thì có Mít đi cùng, không tốn oxy, người thật vào đủ thì nhường chỗ', () => {
    const t = setup(1, 2, { skip: true, solo: true }), g = t.game, bot = g.players().find((p) => p.bot)!;
    expect([bot.name, bot.skin]).toEqual(['Mít', 3]);
    g.teleport(bot, 60, 0); g.teleport(t.players[0], 62, 0);
    for (let k = 0; k < 120; k++) t.tick();
    expect(bot.o2).toBe(VITALS.max);
    expect(t.players[0].o2).toBeLessThan(VITALS.max);
  });
});

describe('lưu và nạp', () => {
  function played() {
    const t = setup(2, 42), g = t.game, s = g.camp.s, [a, b] = t.players;
    s.day = 3; s.clock = 0.4; s.stock[I('ore')] = 7; s.sites[0] = { got: s.sites[0].got.map((_, k) => (k === 0 ? 6 : 0)), done: 1 }; s.ups = 1; s.rocks = 2;
    s.laid = [{ id: 1, k: 'lamp', x: 3, z: 4, until: 1e9 }];
    a.pack[I('ore')] = 2; g.teleport(a, 12, -20); a.hp = 37; g.loads[1].place(20, -39); g.loads[0].dock();
    return { t, g, a, b };
  }
  it('bản lưu: đồ trong ba lô tính vào kho, nạp ra cùng hành trình', () => {
    const { g } = played(), save = parseSave(JSON.parse(JSON.stringify(g.camp.toSave(g.seed))))!;
    expect(save.stock[I('ore')]).toBe(9);
    const g2 = setup(1, 7, { save }).game, again = g2.camp.toSave(g2.seed);
    expect(g2.world.map.place).toBe('reu');
    expect({ ...again, at: 0, names: [] }).toEqual({ ...save, at: 0, names: [] });
  });
  it('server khởi động lại giữa chừng giữ đủ trạng thái', () => {
    const { t, g, a } = played(), saved = JSON.parse(JSON.stringify(t.room.save()));
    const r = new Room('TEST', t.clock, 1);
    for (const p of t.players) { p.hp = 100; p.pack.fill(0); r.players.set(p.id, p); }
    r.restore(saved);
    const n = r.game;
    expect([n.seed, n.camp.s.day, n.camp.s.stock[I('ore')], n.camp.s.rocks, n.loads[0].docked]).toEqual([42, 3, 7, 2, 1]);
    expect([n.loads[1].x, n.loads[1].z]).toEqual([g.loads[1].x, g.loads[1].z]);
    expect([a.m.x, a.m.z, a.hp, a.pack[I('ore')]]).toEqual([12, -20, 37, 2]);
    expect(n.camp.plan.journey).toBe(g.camp.plan.journey);
  });
  it('bản lưu hỏng thì mở hành trình mới, trường lạ bị kẹp, không ném lỗi', () => {
    for (const bad of [null, 1, {}, { v: 2 }, { v: 1, seed: 'x' }, { v: 1, seed: 1, day: 1, stock: 3 }]) expect(parseSetup({ save: bad }).save).toBeUndefined();
    const s = parseSave({ v: 1, seed: 1, day: -4, clock: 9, stock: [-1, 1e9, 'x'], sites: [null, { done: 'y' }], nodes: 'zzz', plots: [{ k: 999 }, 4], loads: [{ x: 1e9, z: 'a' }], lamps: [null, { x: 1 }], stats: 5 })!;
    expect([s.day, s.clock]).toEqual([1, 0.999]);
    expect(s.stock.slice(0, 3)).toEqual([0, 9999, 0]);
    expect(s.stock.length).toBe(N_ITEMS);
    expect(s.lamps).toEqual([]);
    expect(() => setup(1, 1, { save: s }).tick()).not.toThrow();
    expect(() => new Room('TEST', { now: 1 }, 1).restore({ game: { seed: 3, save: 7, drops: 1 }, players: 4 })).not.toThrow();
  });
  it('gói tin hỏng bị bỏ, tin đúng được đọc và kẹp', () => {
    for (const m of [{ t: 'item' }, { t: 'item', i: 1, yaw: 'a' }, { t: 'craft' }, { t: 'toss', k: 1 }, { t: 'again' }]) expect(parseGame(m)).toBeNull();
    expect(parseGame({ t: 'item', i: 99, yaw: 0, pit: 9 })).toEqual({ t: 'item', i: 3, yaw: 0, pit: 1.5 });
    expect(parseGame({ t: 'toss', k: -5, n: 999 })).toEqual({ t: 'toss', k: 0, n: PACK });
  });
});

describe('câu việc tiếp theo và kênh mạng', () => {
  it('dẫn từ dựng bàn tới hâm máy, việc gấp chen lên trước', () => {
    const t = setup(1, 4), g = t.game, s = g.camp.s, [p] = t.players;
    const say = () => {
      const players = g.players().map((q) => ({ id: q.id, x: q.m.x, y: q.m.y, z: q.m.z, o2: q.o2, f: q.down ? F.DOWN : 0 }));
      const got = goal(s, g.world.map, { id: p.id, m: p.m, pack: p.pack, crate: -1 }, g.loads, players, () => 'bạn');
      expect(got.text.length).toBeLessThan(60);
      return got.text;
    };
    expect(say()).toBe(`Tìm mảnh tàu (0/${SITES[0].cost.scrap}) để dựng bàn`);
    s.sites[siteIndex('bench')].done = 1;
    expect(say()).toBe('Đưa lõi lò về trại');
    g.loads[0].dock(); s.sites[siteIndex('garden')].done = 1; s.ups = 1;
    expect(say()).toMatch(/hạt nổ/);
    s.rocks = 7;
    expect(say()).toBe('Đem buồng lái về bệ tàu');
    for (const l of g.loads) l.dock();
    s.sites[siteIndex('frame')].done = 1; s.sites[siteIndex('fuel')].done = 1;
    expect(say()).toBe('Gạt cần hâm máy Tàu Nhảy');
    p.o2 = 10;
    expect(say()).toBe('Sắp hết oxy, tới chỗ có oxy');
  });
  it('phần tàu nằm ngoài tầm bệ thì còn bảo đem về; nằm trên bệ chờ khung thì phím E để góp đồ', () => {
    const t = arena(1), g = t.game, s = g.camp.s, [p] = t.players, { pad } = g.world.map, nose = g.loads[1];
    build(t, 'bench', 'garden'); s.ups = 1; s.rocks = 7; g.loads[0].dock(); g.loads[2].dock(); g.loads[3].dock();
    const say = () => goal(s, g.world.map, { id: p.id, m: p.m, pack: p.pack, crate: -1 }, g.loads, [], () => 'bạn').text;
    nose.x = pad.x; nose.z = pad.z + CORE.pad + 0.5;
    expect(say()).toBe('Đem buồng lái về bệ tàu');
    face(t, 0, nose, 1); p.pack[I('scrap')] = 2;
    expect(g.target(p)?.k).toBe('load');
    nose.z = pad.z + g.world.map.sites.frame.rad + 0.2;
    expect(nose.z - pad.z).toBeLessThan(CORE.pad);
    expect(say()).toMatch(/khung/i);
    face(t, 0, nose, 0.8);
    expect(g.target(p)?.k).toBe('site');
    // khung xong thì bệ tự nhận phần đang chờ
    build(t, 'frame'); t.run(0.2);
    expect(nose.docked).toBeTruthy();
  });
  it('hạt nổ, nấm nhún đang nằm ở kho thì chỉ về kho, không bảo đi hái', () => {
    const t = setup(1, 4), g = t.game, s = g.camp.s, [p] = t.players;
    const say = () => goal(s, g.world.map, { id: p.id, m: p.m, pack: p.pack, crate: -1 }, g.loads, [], () => 'bạn');
    s.sites[siteIndex('bench')].done = s.sites[siteIndex('garden')].done = 1; s.ups = 1; g.loads[0].dock();
    s.stock[I('boom')] = 1;
    expect(say()).toEqual({ text: 'Lấy hạt nổ ở kho', to: { x: g.world.map.store.x, z: g.world.map.store.z } });
    p.pack[I('boom')] = 1;
    expect(say().text).toBe('Ném hạt nổ phá đá Trại cũ');
    s.rocks = 7; g.loads[1].dock(); g.loads[2].dock(); s.stock[I('hop')] = 1;
    expect(say().text).toBe('Lấy nấm nhún ở kho');
  });
  it('vào phòng solo nhận map, w rồi snapshot đủ nhịp', () => {
    const l = lane(homebound), got: ServerMsg[] = [];
    const c = l.connect({ send: (s) => got.push(JSON.parse(s)), close: () => {}, open: true, backlog: () => 0 });
    c.message(JSON.stringify({ t: 'hello', name: 'A', skin: 0 }));
    c.message(JSON.stringify({ t: 'create', settings: { solo: true } }));
    for (let k = 0; k < 60; k++) l.advance(DT);
    const at = (t: string) => got.findIndex((m) => m.t === t);
    expect(at('map')).toBeLessThan(at('w'));
    expect(at('w')).toBeLessThan(at('s'));
    expect(got.filter((m) => m.t === 'w').length).toBeLessThanOrEqual(7);
    const s = got.find((m) => m.t === 's');
    expect(s?.t === 's' && s.p.length).toBe(2);
  });
});
