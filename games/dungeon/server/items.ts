// Món đồ: nhặt, khiêng, ném, thùng nổ, tim, rương, lửa trại, và phím E.
import { BALL, CAMP_HEAL, CLASSES, HEART, HEART_CHEST, IDOL, LEVEL, MOVE, PROPS, SMOKE, THROW, USE_RANGE } from '../shared/config.ts';
import { useRank } from '../shared/lantern.ts';
import { inShape, yawTo } from '../shared/shapes.ts';
import { ENEMY_KINDS } from '../shared/types.ts';
import type { Elem, Input, ObjDef, ObjKind, Shape, V2 } from '../shared/types.ts';
import { heal, hurtFoe, hurtPlayer } from './combat.ts';
import { giveRandomBoon } from './draft.ts';
import type { Game } from './game.ts';
import type { Player } from './player.ts';
import type { Blow, Foe } from './sim.ts';
import { grooveAt } from '../shared/tide.ts';
import { onRaft } from '../shared/raft.ts';
import { aimAt } from './skills.ts';
import { addZone, ignite } from './zones.ts';

export interface Flight { obj: ObjDef; by: Player; at: number; to: V2; from: V2 }

const CARRY: ReadonlySet<ObjKind> = new Set(['crate', 'oil', 'barrel', 'lantern', 'idol']);
const USABLE: ReadonlySet<ObjKind> = new Set(['crate', 'oil', 'barrel', 'idol', 'chest', 'camp', 'stairs', 'lever', 'mirror', 'altar', 'brazier', 'cloth', 'glass', 'candle', 'pylon', 'valve', 'lantern', 'stalk', 'drum', 'censer', 'burrow', 'turn']);
/** món mà đòn đánh chạm tới được */
const STRUCK: ReadonlySet<ObjKind> = new Set(['lever', 'brazier', 'barrel', 'crack', 'coffin', 'candle', 'pylon', 'valve', 'tree', 'ball', 'censer', 'turn']);
/** cây chỉ trúng đòn khi còn đứng, quả cầu khi còn trên sân, lư hương khi đang sẵn sàng, mâm đá khi còn xoay được */
export const solidTarget = (o: ObjDef): boolean => (o.kind === 'tree' || o.kind === 'ball' || o.kind === 'censer' || o.kind === 'turn' ? o.st === 0 : o.st !== 2);
/** bán kính món lúc xét trúng đòn */
export const girth = (o: ObjDef, usual: number): number => (o.kind === 'ball' ? BALL.r : o.kind === 'censer' ? SMOKE.body : usual);

/** Món gần nhất bấm E được. */
function nearest(g: Game, p: Player): ObjDef | null {
  let best: ObjDef | null = null, bd = Infinity;
  for (const o of g.objs.values()) {
    if (!USABLE.has(o.kind)) continue;
    // đèn treo trên cột vẫn nhấc được
    if (CARRY.has(o.kind) && o.st !== 0 && !(o.kind === 'lantern' && o.st === 3)) continue;
    if ((o.kind === 'chest' || o.kind === 'camp') && o.st !== 0) continue;
    if (o.kind === 'stairs' && o.st !== 1) continue;
    if (o.kind === 'pylon' && o.st !== 1) continue;
    if (o.kind === 'stalk' && o.st !== 1 && o.st !== 4) continue;
    if (o.kind === 'drum' && o.st !== 1) continue;
    if (o.kind === 'censer' && o.st !== 0) continue;
    if (o.kind === 'turn' && o.st !== 0) continue;
    if ((o.kind === 'glass' && o.st === 2) || (o.kind === 'candle' && o.st !== 1)) continue;
    // khăn đang đeo: bấm E lúc không gần món nào thì cởi ra
    if (o.kind === 'cloth' && o.st !== 0) { if (o.st === 1 && o.v === p.id && !best) best = o; continue; }
    const d = Math.hypot(o.x - p.m.x, o.z - p.m.z), k = useRank(o.kind, d, !!g.lamp);
    if (d <= USE_RANGE && k <= bd) { best = o; bd = k; }
  }
  return best;
}

export function useKey(g: Game, p: Player): void {
  if (p.life !== 'up' || p.m.stun > 0) return;
  if (p.carry >= 0) {
    if (!g.parts.list.some((part) => part.putDown?.(p))) dropCarry(g, p);
    return;
  }
  const o = nearest(g, p);
  if (!o) return;
  g.ev({ k: 'use', id: p.id, obj: o.id });
  // đèn tắt thì E là châm, đèn treo thì E là gỡ xuống: bộ phận đèn lo trước
  if (o.kind === 'lantern' && g.parts.list.some((part) => part.use?.(p, o))) return;
  if (CARRY.has(o.kind) && p.held) return;
  if (CARRY.has(o.kind)) { p.carry = o.id; p.tie = 0; p.blocking = false; g.setObj(o, 1, p.id); }
  else if (o.kind === 'chest') {
    g.setObj(o, 1);
    if (o.v === HEART_CHEST) return g.giveHeart(p);
    for (const q of g.players()) giveRandomBoon(g, q);
  } else if (o.kind === 'camp') {
    g.setObj(o, 1);
    for (const q of g.players()) {
      if (q.life !== 'up') g.standUp(q, CAMP_HEAL, p);
      else heal(g, q, q.mhp * CAMP_HEAL, p);
    }
  } else if (o.kind === 'stairs') { if (!g.parts.list.some((part) => part.bars?.(o))) g.nextFloor(); }
  else for (const part of g.parts.list) if (part.use?.(p, o)) break;
}

/** Đặt món đang khiêng xuống trước mặt, vướng thì tìm chỗ trống quanh mình. */
export function dropCarry(g: Game, p: Player): void {
  if (p.carry < 0) return;
  const o = g.objs.get(p.carry);
  p.carry = -1;
  if (!o) return;
  const { x, z, yaw } = p.m, turn = [0, 0.8, -0.8, 1.6, -1.6, Math.PI].find((a) => g.world.free(x + Math.sin(yaw + a), z + Math.cos(yaw + a), 0.4));
  o.x = turn === undefined ? x : x + Math.sin(yaw + turn); o.z = turn === undefined ? z : z + Math.cos(yaw + turn);
  g.setObj(o, 0, 0);
}

export function throwCarry(g: Game, p: Player, i: Input): void {
  const o = g.objs.get(p.carry);
  p.carry = -1;
  if (!o) return;
  const range = THROW.range * (CLASSES[p.cls].porter ?? 1);
  const to = aimAt(g, p, i, range), from = { x: p.m.x, z: p.m.z }, air = THROW.dur - THROW.windup;
  // gần thì rơi nhanh, xa thì bay lâu
  const dur = THROW.windup + air * (0.5 + (0.5 * Math.hypot(to.x - from.x, to.z - from.z)) / range);
  // còn giữ chuột thì ném xong mới đánh, không chém đè lên động tác ném
  p.cd.a = Math.max(p.cd.a, g.now + THROW.rest);
  g.flights.push({ obj: o, by: p, at: g.now + dur, to, from });
  g.ev({ k: 'throw', obj: o.id, id: p.id, fx: from.x, fz: from.z, x: to.x, z: to.z, dur });
}

export function tickItems(g: Game): void {
  for (let i = 0; i < g.flights.length; i++) {
    const f = g.flights[i];
    if (g.now < f.at) continue;
    g.flights.splice(i--, 1);
    land(g, f);
  }
  for (const [id, until] of g.idols) {
    const o = g.objs.get(id);
    // đang bay thì để nó rơi xong
    if (!o || o.st === 2) g.idols.delete(id);
    else if (g.now >= until && !g.flights.some((f) => f.obj === o)) {
      for (const p of g.players()) if (p.carry === id) p.carry = -1;
      g.setObj(o, 2, 0); g.idols.delete(id);
    }
  }
  for (const o of g.objs.values()) {
    if (o.kind !== 'heart' || o.st === 2) continue;
    const p = g.up().find((q) => q.hp < q.mhp && Math.hypot(q.m.x - o.x, q.m.z - o.z) <= MOVE.radius + 0.5);
    if (p) { g.setObj(o, 2); heal(g, p, HEART.heal, p); }
  }
}

function land(g: Game, f: Flight): void {
  const o = f.obj;
  o.x = f.to.x; o.z = f.to.z;
  if (g.parts.list.some((part) => part.landed?.(o, f.by))) return;
  if (o.kind === 'barrel') return explode(g, o, f.by);
  if (o.kind === 'oil') {
    g.setObj(o, 2, 0);
    addZone(g, 'oil', o.x, o.z, PROPS.oilR, PROPS.oilDur, f.by);
    return;
  }
  if (o.kind === 'idol') {
    g.setObj(o, 2, 0);
    for (const q of g.foes.values()) if (!q.dead && Math.hypot(q.x - o.x, q.z - o.z) <= IDOL.r + q.r) hurtFoe(g, q, { by: f.by, dmg: IDOL.dmg, heavy: true, from: f.to });
    return;
  }
  g.setObj(o, 0, 0);
  for (const q of g.foes.values()) if (!q.dead && Math.hypot(q.x - o.x, q.z - o.z) <= q.r + 0.7) hurtFoe(g, q, { by: f.by, dmg: PROPS.crateDmg, heavy: true });
}

/** món chặn lối hay phiến câu đố: tượng không mọc sát chúng */
const KEEP_CLEAR: ReadonlySet<ObjKind> = new Set(['door', 'gate', 'grate', 'plate', 'lureplate', 'stairs', 'notch']);
/** Quái nhỏ chết lúc hoá đá để lại tượng bê và ném được. Chỗ vướng rãnh nước, cửa, phiến câu đố thì thôi. */
export function leaveIdol(g: Game, f: Foe): void {
  if (g.foeElite(f) || g.foeMass(f) >= 5 || onRaft(g.floor, f.room) || !g.world.free(f.x, f.z, 0.4) || (g.floor.tide && grooveAt(g.floor, f.x, f.z))) return;
  const z = g.room(f.room).puzzle;
  if ((z?.kind === 'veil' || z?.kind === 'seer') && f.x > z.x0 && f.x < z.x0 + z.nx * z.size && f.z > z.z0 && f.z < z.z0 + z.nz * z.size) return;
  let n = 0;
  for (const o of g.objs.values()) {
    if (o.kind === 'idol' && o.room === f.room && o.st !== 2) n++;
    else if (KEEP_CLEAR.has(o.kind) && Math.hypot(o.x - f.x, o.z - f.z) < 1.5) return;
  }
  if (n >= IDOL.max) return;
  g.idols.set(g.addObj({ kind: 'idol', x: f.x, z: f.z, r: (f.yaw * 180) / Math.PI, st: 0, v: ENEMY_KINDS.indexOf(f.kind), room: f.room }).id, g.now + IDOL.ttl);
}

export function explode(g: Game, o: ObjDef, by: Player | null): void {
  if (o.st === 2) return;
  // đang trên tay ai thì người đó mất món
  for (const p of g.players()) if (p.carry === o.id) p.carry = -1;
  g.setObj(o, 2, 0);
  const r = PROPS.barrelR, x = o.x, z = o.z;
  g.ev({ k: 'boom', x, z, r });
  for (const f of g.foes.values()) if (Math.hypot(f.x - x, f.z - z) <= r + f.r) {
    const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz) || 1;
    hurtFoe(g, f, { by, dmg: PROPS.barrelDmg, heavy: true, elem: 'fire', push: { x: dx / d, z: dz / d, v: 10 } });
  }
  for (const p of g.up()) if (Math.hypot(p.m.x - x, p.m.z - z) <= r) hurtPlayer(g, p, PROPS.barrelDmg / 2 * LEVEL.dmg[g.level], { from: { x, z }, push: 8, raw: true });
  strikeArea(g, { k: 'circle', r }, x, z, 0, by, 'fire', { heavy: true, from: { x, z } });
  ignite(g, x, z, r, by);
}

/** Đòn của người chơi chạm một món: thùng thì nổ, còn lại báo cho các Part. */
export function strike(g: Game, o: ObjDef, by: Player | null, elem?: Elem, blow?: Blow): void {
  if (o.kind === 'brazier' && elem !== 'fire') return;
  for (const part of g.parts.list) part.struck?.(o, by, elem, blow);
  if (o.kind === 'barrel') explode(g, o, by);
}
export function strikeArea(g: Game, shape: Shape, x: number, z: number, yaw: number, by: Player | null, elem?: Elem, blow?: Blow): void {
  for (const o of g.objs.values()) {
    // đèn đang tắt thì phép lửa châm lại được
    if (!(STRUCK.has(o.kind) || (o.kind === 'lantern' && elem === 'fire')) || !solidTarget(o)) continue;
    if (!inShape(shape, x, z, yaw, o.x, o.z, girth(o, 0.5))) continue;
    // quả cầu đi theo hướng đòn; đòn nổ tròn thì văng ra từ tâm
    const dir = shape.k === 'line' || shape.k === 'cone' ? yaw : Math.hypot(o.x - x, o.z - z) > 0.3 ? yawTo(x, z, o.x, o.z) : undefined;
    strike(g, o, by, elem, o.kind === 'ball' ? { ...blow, yaw: dir } : blow);
  }
}
