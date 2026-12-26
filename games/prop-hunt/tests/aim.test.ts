import { describe, expect, it, vi } from 'vitest';
import { hunt, put, BARREL, CHAIR, CRATE } from './server-fixture.ts';
import { ARC_H, aimShot, aimedAt, inReach } from '../shared/aim.ts';
import { MAPS, buildMap } from '../shared/maps/index.ts';
import { simulate } from '../tools/aimsim.ts';
import { World, hitOf, makeSolid, rayBox } from '../shared/world.ts';
import { hitBoxesOf, shapesOf, sizeOf } from '../shared/catalog.ts';
import { fire } from '../server/combat.ts';
import { morph, setDisguise, unmorph, doAbility } from '../server/abilities.ts';
import { F } from '../shared/types.ts';
import type { ServerMsg } from '../shared/types.ts';

const LOW = 'gear/mug_full', BACK = sizeOf(CRATE)[2] / 2 + sizeOf(LOW)[2] / 2 + 0.1; // nép sát sau thùng
const TALL = 'dun/pillar'; // 4 m, không bay vòng qua được
/** Thợ săn ở (0,z), trả về số lần bị phạt sau một phát heavy (không tản). */
function shoot(t: ReturnType<typeof hunt>, aim: { x: number; y: number; z: number }) {
  const h = t.players[0];
  const before = t.events.length;
  h.nextFire = 0; h.ammo[2] = 4; h.reloadEnd = 0; h.w = 2;
  fire(t.game, h, 2, aim, t.clock.now);
  t.run(0.05);
  return t.events.slice(before);
}
const scene = () => { const t = hunt(3); put(t.players[0], 0, -5); put(t.players[1], 15, 15); put(t.players[2], 13, 15); return t; };

describe('ngắm bắn', () => {
  it('nâng nòng để tới đúng điểm ngắm; không được thì báo chắn ở 1.4', () => {
    const wall = (top: number) => (o: { y: number; z: number }, d: { y: number; z: number }, max: number) => { if (Math.abs(d.z) < 1e-9) return { t: max }; const k = (2 - o.z) / d.z; return { t: k > 0 && k < max && o.y + d.y * k < top ? k : max }; };
    const up = aimShot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0.5, z: 8 }, wall(1.45));
    expect([up.from.y, up.blocked]).toEqual([2.0, false]);
    const no = aimShot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0.5, z: 8 }, wall(5));
    expect([no.from.y, no.blocked]).toEqual([1.4, true]);
    expect(no.hit.z).toBeCloseTo(2);
  });
  it('thùng thấp chắn giữa: bay vòng qua khi trỏ vào đồ; trỏ sàn hoặc vướng tường cao thì không', () => {
    const at = { x: 0, y: 0.3, z: 7.2 }, box = (y1: number) => makeSolid(0, 6, 0, y1, 0.5, 0.5, 0, 'w', -1);
    const go = (y1: number, on: boolean) => aimShot({ x: 0, y: 0, z: 0 }, at, (o, d, max) => ({ t: Math.min(max, rayBox(o, d, box(y1), max)) }), on ? 'r0' : undefined), s = go(1.8, true);
    expect([s.blocked, s.from.y, s.via?.y]).toEqual([false, ARC_H, ARC_H]);
    expect(s.via!.z + s.dir.z * s.dist).toBeCloseTo(at.z);
    expect([go(1.8, false).blocked, go(3.6, true).blocked]).toEqual([true, true]);
  });
  it.each([[2, 'nỏ nặng'], [3, 'cầu phép']] as const)('vũ khí %i (%s) bay qua thùng thật hay giả như nhau, trúng người nấp sau', (w, _name) => {
    for (const real of [true, false]) {
      const t = scene(), [h, front, back] = t.players, x = real ? 4 : -14;
      setDisguise(t.game, back, LOW); put(back, x, BACK); put(h, x, -9);
      if (!real) { setDisguise(t.game, front, CRATE); put(front, x, 0); front.m.yaw = 0; } // hướng lúc sinh là ngẫu nhiên: xoay 45° thì góc thùng đè lên điểm ngắm
      const hp = front.hp; h.w = w; h.nextFire = 0; h.reloadEnd = 0; h.ammo[w] = 4;
      fire(t.game, h, w, { x, y: sizeOf(LOW)[1], z: BACK }, t.clock.now); t.run(0.8);
      expect(t.events.some((e) => (e.e === 'shot' && e.via) || (e.e === 'proj' && e.turn)), `real ${real}`).toBe(true);
      expect(t.events.some((e) => e.e === 'hit' && e.id === back.id)).toBe(true);
      expect(t.events.some((e) => e.e === 'penalty')).toBe(false);
      if (w === 2) expect(front.hp).toBe(hp);
    }
  });
  it('trần thấp: không nâng nòng xuyên lên trên', () => {
    const s = aimShot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 8 }, (o, d, max) => ({ t: d.y === 1 ? Math.max(0, 1.6 - o.y) : d.y < 0 && o.y < 1.6 ? 1 : max }));
    expect([s.from.y, s.blocked]).toEqual([1.4, true]);
  });
  it('trúng đồ thật đang trỏ thì phạt; ngắm sàn trống sau lưng nó để dò cũng bị phạt', () => {
    expect(shoot(scene(), { x: 0, y: 0.3, z: 0 }).some((e) => e.e === 'penalty')).toBe(true);
    const t = scene(); put(t.players[0], 4, -6);
    expect(shoot(t, { x: 4, y: 0, z: 1.2 }).some((e) => e.e === 'penalty')).toBe(true);
  });
  it('đang trỏ món phía sau mà vướng món cao giữa đường: vô hại, thật giả không phân biệt được', () => {
    const results = [true, false].map((real) => {
      const t = scene(), [h, front, back] = t.players, x = real ? 4 : -14;
      if (real) { Object.assign(t.game.map.placed[1], { m: TALL, fragile: false }); t.game.world = new World(t.game.map); }
      put(h, x, -6); setDisguise(t.game, back, CHAIR); put(back, x, 1.6);
      if (!real) { setDisguise(t.game, front, TALL); put(front, x, 0); }
      const hp = front.hp, ev = shoot(t, { x, y: 0.3, z: 1.6 });
      expect(front.hp).toBe(hp);
      expect(ev.some((e) => e.e === 'penalty' || e.e === 'hit' || e.e === 'break')).toBe(false);
      return (ev.find((e) => e.e === 'shot') as Extract<(typeof ev)[number], { e: 'shot' }>).hits[0].k;
    });
    expect(results).toEqual(['world', 'world']);
  });
  it('trỏ thẳng vào người giả dạng thì trúng', () => {
    const t = scene(), p = t.players[1]; setDisguise(t.game, p, CHAIR); put(p, -14, 0); put(t.players[0], -14, -6);
    expect(shoot(t, { x: -14, y: 0.3, z: 0 }).some((e) => e.e === 'hit' && e.id === p.id)).toBe(true);
  });
  it('cầu phép: vướng giữa đường khi trỏ món khác thì không phạt, còn lại thì phạt', () => {
    for (const [aim, behind, want] of [[{ x: 0, y: 0.3, z: 0 }, false, true], [{ x: 4, y: 0, z: 1.6 }, false, true], [{ x: 4, y: 0.3, z: 3.4 }, true, false]] as const) {
      const t = scene(), h = t.players[0], back = t.players[1];
      put(h, aim.x, -6); h.w = 3; h.nextFire = 0;
      if (behind) { setDisguise(t.game, back, CHAIR); put(back, aim.x, 3.4); }
      fire(t.game, h, 3, aim, t.clock.now);
      t.run(0.5);
      expect(t.events.some((e) => e.e === 'boom')).toBe(true);
      expect(t.events.some((e) => e.e === 'penalty')).toBe(want);
    }
  });
  it.each(['đồ thật', 'mồi nhử', 'người giả dạng'] as const)('khung bao của món đứng trước trùm lên điểm ngắm (%s): vẫn bay vòng tới đúng món đang trỏ', (kind) => {
    // Làng cổ: thùng nép sau đống gỗ, khung bao của gỗ chứa cả điểm ngắm trên thùng (issue #24)
    const t = hunt(3), g = t.game, [h, p] = t.players; g.map = buildMap('village', 1); g.world = new World(g.map);
    const at = (m: string, x: number, z: number) => g.map.placed.findIndex((q) => q.m === m && Math.hypot(q.x - x, q.z - z) < 1.5 && q.prop), i = at(BARREL, -7.3, 15.4), wood = at('med/resource_lumber', -8, 16), q = g.map.placed[i], yaw = (q.r * Math.PI) / 180;
    expect([i, wood].every((k) => k >= 0)).toBe(true);
    g.soft = []; g.hits = g.map.placed.flatMap((o, k) => (o.prop ? [hitOf(o.m, o.x, o.y, o.z, (o.r * Math.PI) / 180, o.s, k)] : []));
    if (kind !== 'đồ thật') { g.broken.add(i); g.world.setOn('p', i, false); }
    if (kind === 'mồi nhử') g.decoys.push({ id: 999, m: q.m, x: q.x, y: q.y, z: q.z, yaw, owner: p.id });
    if (kind === 'người giả dạng') { setDisguise(g, p, q.m); put(p, q.x, q.z); p.m.yaw = yaw; }
    put(h, -2.5, 17);
    const ev = shoot(t, { x: -7.09, y: 0.8, z: 15.44 });
    expect(ev.filter((e) => e.e === 'penalty').map((e) => (e as { prop: number }).prop)).not.toContain(wood);
    expect(ev.some((e) => e.e === 'shot' && !!e.via)).toBe(true);
    expect(ev.some((e) => (kind === 'đồ thật' ? e.e === 'penalty' && e.prop === i || e.e === 'break' && e.i === i : kind === 'mồi nhử' ? e.e === 'decoyGone' : e.e === 'hit' && e.id === p.id))).toBe(true);
  });
  it('món đang trỏ: theo hình khít chứ không theo khung bao, thật giả như nhau, xê dịch 0,1 m vẫn nhận', () => {
    const seat = hitOf(CHAIR, 0, 0, 0, 0, 1, 0), mug = hitOf(LOW, 0, 0, 0, 0, 1, 1), p = { x: 0, y: 0.1, z: mug.hz }; // cốc nằm dưới gầm ghế, lọt trong khung bao của ghế
    for (const [a, b] of [['r0', 'r1'], ['r0', 'p5'], ['p5', 'r0'], ['d9', 'p5']]) for (const list of [[[a, seat], [b, mug]], [[b, mug], [a, seat]]] as const) expect(aimedAt(list, p)).toBe(b);
    expect(aimedAt([['p5', seat]], { x: 0, y: 0.3, z: seat.hz + 0.09 })).toBe('p5');
    expect(aimedAt([['p5', seat]], { x: 0, y: 0.3, z: seat.hz + 0.2 })).toBeUndefined();
  });
  it.each(MAPS.map((m) => m.id))('%s: giao diện không báo chắn thì đạn tới đúng món đang trỏ, mồi nhử và người giả dạng cũng vậy', (id) => {
    // Trỏ ngẫu nhiên từ camera rồi bắn qua fire(). Từng sai vì hộp con nhô khỏi khung bao, vì hai món lồng nhau có mặt trùng khít, và vì sai số tới nơi quá rộng
    const r = simulate(id, 2000, 1);
    expect(r.ok).toBeGreaterThan(1500);
    expect(r.bad).toEqual([]);
  });
  it('tường đứng trước món đang trỏ 5 cm là bị chắn; món khác có mặt trùng khít thì không', () => {
    const goal = makeSolid(0, 8, 0, 4, 0.5, 0.5, 0, 'p', 0), aim = { x: 0, y: 1, z: 7.5 };
    const go = (z: number) => { const front = makeSolid(0, z + 0.5, 0, 4, 0.5, 0.5, 0, 'w', -1); return aimShot({ x: 0, y: 0, z: 0 }, aim, (o, d, max) => ({ t: Math.min(max, rayBox(o, d, front, max)) }), 'r0', goal).blocked; };
    expect([go(7.45), go(7.5)]).toEqual([true, false]);
  });
  it('phát có trúng mồi nhử thì không phạt', () => {
    const t = scene(), h = t.players[0];
    t.game.decoys.push({ id: 999, m: CHAIR, x: 0.7, y: 0, z: 0, yaw: 0, owner: t.players[1].id });
    h.w = 1; h.nextFire = 0; h.ammo[1] = 6; put(h, 0.35, -3);
    let k = 0; const rnd = vi.spyOn(Math, 'random').mockImplementation(() => (k++ % 3 ? 0.5 : (k % 2))); // chùm đạn toả đều hai bên, không may rủi
    fire(t.game, h, 1, { x: 0.35, y: 0.3, z: -0.35 }, t.clock.now); rnd.mockRestore();
    t.run(0.05);
    const shot = t.events.find((e) => e.e === 'shot') as Extract<(typeof t.events)[number], { e: 'shot' }>;
    expect(shot.hits.some((x) => x.k === 'decoy') && shot.hits.some((x) => x.k === 'prop')).toBe(true);
    expect(t.events.some((e) => e.e === 'penalty')).toBe(false);
  });
});

describe('hộp trúng đạn', () => {
  it('khung bao trùm hết hộp con ở mọi model', () => {
    const out = [...new Set(MAPS.flatMap((m) => buildMap(m.id, 1).placed.map((p) => p.m)))].filter((m) => { const b = hitOf(m, 0, 0, 0, 0, 1, 0); return b.parts?.some((p) => p.y0 < b.y0 - 1e-9 || p.y1 > b.y1 + 1e-9 || Math.abs(p.x) + p.hx > b.hx + 1e-9 || Math.abs(p.z) + p.hz > b.hz + 1e-9); });
    expect(out).toEqual([]);
  });
  it('khít hình: tia qua khe dưới mặt ghế không trúng như hộp bao', () => {
    const b = hitOf(CHAIR, 0, 0, 0, 0, 1, 0), [w, h, d] = sizeOf(CHAIR);
    expect(hitBoxesOf(CHAIR)!.length).toBeGreaterThan(1);
    let miss = 0;
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) if (rayBox({ x: -w / 2 + (w * (i + 0.5)) / 40, y: (h * (j + 0.5)) / 40, z: -5 }, { x: 0, y: 0, z: 1 }, b, 10) === Infinity) miss++;
    expect(miss).toBeGreaterThan(50);
    expect(d).toBeGreaterThan(0);
  });
  it('World dùng hộp đạn cho raycast, hộp va chạm cho di chuyển, setOn tắt cả hai', () => {
    const t = scene(), w: World = t.game.world, o = { x: 0, y: sizeOf(CHAIR)[1] - 0.05, z: -3 }, d = { x: 0, y: 0, z: 1 };
    expect(shapesOf(CHAIR)[0].y1).toBeLessThan(o.y); // hộp va chạm của ghế thấp hơn tựa lưng
    expect([-0.3, -0.15, 0, 0.15, 0.3].some((x) => w.raycast({ ...o, x }, d, 6).solid?.ref === 0)).toBe(true);
    expect(w.query(0, 0, 0.1).every((s) => !s.parts)).toBe(true);
    w.setOn('p', 0, false);
    expect(w.raycast(o, d, 6).solid).toBeNull();
    expect(w.query(0, 0, 0.1).some((s) => s.kind === 'p' && s.ref === 0)).toBe(false);
  });
});

describe('đồ giả như đồ thật', () => {
  it('chép tint/soft từ món gốc, đi xuyên được thì không cản, reset khi trở lại hình người', () => {
    const t = scene(), p = t.players[1], q = t.game.map.placed[0];
    q.tint = 0xff0000; q.solid = false; put(p, 1.5, 0);
    expect(morph(t.game, p, 0)).toBe(true);
    expect([p.tint, p.soft, !!(t.game.flags(p) & F.SOFT)]).toEqual([0xff0000, true, true]);
    expect(t.game.extraSolids()).toHaveLength(0);
    doAbility(t.game, p, 'decoy', p.m);
    expect(t.game.decoys[0]).toMatchObject({ tint: 0xff0000, soft: true });
    unmorph(t.game, p);
    expect([p.tint, p.soft]).toEqual([undefined, false]);
    setDisguise(t.game, p, CHAIR);
    expect(t.game.extraSolids().filter((s) => s.ref === p.id)).toHaveLength(shapesOf(CHAIR).length);
  });
  it('từ chối biến hình thì nói lý do; tầm với client và server khớp', () => {
    const t = scene(), p = t.players[1], why: string[] = [];
    p.out = (s) => { const m = JSON.parse(s) as ServerMsg; if (m.t === 'deny') why.push(m.why); };
    morph(t.game, p, 0);
    put(p, 1.5, 0); morph(t.game, p, 0); morph(t.game, p, 0);
    t.game.settings.morphs = 1; morph(t.game, p, 0);
    expect(why).toEqual(['Xa quá, lại gần hơn', 'Chờ chút rồi biến tiếp', 'Hết lượt biến hình']);
    t.game.settings.morphs = 0; p.cd = {}; t.game.world.isFree = () => false; morph(t.game, p, 0);
    expect(why.at(-1)).toBe('Không đủ chỗ để biến thành món này');
    expect(inReach(t.game.map.placed[0], { x: 7, y: 0, z: 0 })).toBe(true);
    expect(inReach(t.game.map.placed[0], { x: 9, y: 0, z: 0 })).toBe(false);
  });
});
