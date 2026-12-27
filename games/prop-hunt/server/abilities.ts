// Biến hình và kỹ năng của hai phe.
import { ABILITIES, FX, HUNTER_ABILITIES, HUMAN, PROP_ABILITIES, PROP_HP, SCORE } from '../shared/config.ts';
import { bodyOf, hpOf, sizeOf } from '../shared/catalog.ts';
import { inReach } from '../shared/aim.ts';
import type { Ability, Placed, V3 } from '../shared/types.ts';
import { dist2d } from './game.ts';
import type { Game } from './game.ts';
import type { Player } from './player.ts';
import { breakDecoy, found, hitPlaced, launch, norm, penalty } from './combat.ts';

const NUDGE: [number, number, number][] = [[0, 0, 0], [0, 0.1, 0], [0, 0.35, 0], [0, 0.65, 0]];
for (const r of [0.35, 0.7]) for (let a = 0; a < 8; a++) NUDGE.push([Math.cos((a * Math.PI) / 4) * r, 0.05, Math.sin((a * Math.PI) / 4) * r]);

/** Đổi thân hình, giữ tỉ lệ máu. Không vừa chỗ thì từ chối. */
export function setDisguise(g: Game, p: Player, d: string | null, from?: Placed): boolean {
  const body = bodyOf(d);
  const spot = NUDGE.map(([x, y, z]) => ({ x: p.m.x + x, y: p.m.y + y, z: p.m.z + z })).find((s) => g.world.isFree(s.x, s.y, s.z, body));
  if (!spot) return false;
  const ratio = p.hp / p.mhp;
  p.m.x = spot.x; p.m.y = spot.y; p.m.z = spot.z;
  p.d = d; p.tint = from?.tint; p.soft = !!from && !from.solid; p.mhp = d ? hpOf(d) : PROP_HP; p.hp = ratio * p.mhp;
  g.emit({ e: 'morph', id: p.id, d, x: p.m.x, y: p.m.y, z: p.m.z });
  return true;
}
const canMorph = (g: Game, p: Player) => (!g.settings.morphs || p.morphs < g.settings.morphs) && g.now >= (p.cd.morph ?? 0);

export function morph(g: Game, p: Player, i: number): boolean {
  const q = g.map.placed[i];
  if (!q || !q.prop || g.broken.has(i)) return false;
  const deny = (why: string) => { g.send(p, { t: 'deny', why }); return false; };
  if (g.settings.morphs && p.morphs >= g.settings.morphs) return deny('Hết lượt biến hình');
  if (!canMorph(g, p)) return deny('Chờ chút rồi biến tiếp');
  if (!inReach(q, p.m, 1)) return deny('Xa quá, lại gần hơn');
  if (!setDisguise(g, p, q.m, q)) return deny('Không đủ chỗ để biến thành món này');
  p.morphs++; p.cd.morph = g.now + ABILITIES.morph.cd;
  return true;
}
export function unmorph(g: Game, p: Player): void { if (p.d) setDisguise(g, p, null); }

const propModels = (g: Game) => [...new Set(g.map.placed.filter((q, i) => q.prop && !g.broken.has(i)).map((q) => q.m))];
function randomDisguise(g: Game, p: Player): boolean {
  const list = propModels(g);
  for (let k = 0; k < 8 && list.length; k++) {
    const m = list[Math.floor(Math.random() * list.length)];
    // Lấy từ một món cụ thể trong map để chép đúng màu và tính xuyên qua được
    const same = g.map.placed.filter((q, i) => q.prop && q.m === m && !g.broken.has(i));
    if (m !== p.d && setDisguise(g, p, m, same[Math.floor(Math.random() * same.length)])) return true;
  }
  return false;
}
export function chaosShuffle(g: Game): void {
  for (const p of g.players) if (p.active && p.team === 'prop') randomDisguise(g, p);
  g.emit({ e: 'announce', k: 'shuffle' });
}
/** Sóng dò: thợ săn lộ prop (và mồi), prop lộ thợ săn. */
export function scanFrom(g: Game, p: Player, r: number): void {
  const at = { x: p.m.x, y: p.m.y, z: p.m.z }, list: V3[] = [];
  for (const q of g.players) {
    if (!q.active || q.team === p.team || dist2d(q.m, at) > r) continue;
    list.push({ x: q.m.x, y: q.m.y, z: q.m.z });
    if (q.team === 'prop') q.revealUntil = g.now + FX.scan.show;
  }
  if (p.team === 'hunter') for (const d of g.decoys) if (dist2d(d, at) <= r) list.push({ x: d.x, y: d.y, z: d.z });
  g.emit({ e: 'scan', id: p.id, ...at, r, found: list });
}
const taunt = (g: Game, x: number, y: number, z: number, id: number, k: number) => g.emit({ e: 'taunt', id, k, x, y, z });

export function doAbility(g: Game, p: Player, a: Ability, aim: V3, n?: number): boolean {
  const def = ABILITIES[a], now = g.now, m = p.m;
  if (!(p.team === 'prop' ? PROP_ABILITIES : HUNTER_ABILITIES).includes(a)) return false;
  if (now < (p.cd[a] ?? 0) || (def.uses && !(p.uses[a]! > 0))) return false;
  const from = { x: m.x, y: m.y + (p.team === 'hunter' ? HUMAN.eye : Math.max(0.5, bodyOf(p.d).height * 0.8)), z: m.z };
  const dir = norm(aim.x - from.x, aim.y - from.y, aim.z - from.z);
  switch (a) {
    case 'decoy': {
      if (!p.d) return false;
      const decoy = { id: g.nextId++, m: p.d, x: m.x, y: m.y, z: m.z, yaw: m.yaw, owner: p.id, ...(p.tint !== undefined && { tint: p.tint }), ...(p.soft && { soft: true }) };
      g.decoys.push(decoy); g.emit({ e: 'decoy', decoy });
      break;
    }
    case 'random':
      if ((g.settings.morphs && p.morphs >= g.settings.morphs) || !randomDisguise(g, p)) return false;
      p.morphs++;
      break;
    case 'flash': launch(g, p, 'flash', from, { x: dir.x * 18, y: dir.y * 18 + 3, z: dir.z * 18 }); break;
    case 'grenade': p.cloakUntil = 0; launch(g, p, 'grenade', from, { x: dir.x * 18, y: dir.y * 18 + 3, z: dir.z * 18 }); break;
    case 'cloak': p.cloakUntil = now + FX.cloak; break;
    case 'shield': p.shieldUntil = now + FX.shield; break;
    case 'swap': {
      const own = g.decoys.filter((d) => d.owner === p.id).sort((x, y) => dist2d(x, m) - dist2d(y, m))[0];
      if (!own || !g.world.isFree(own.x, own.y + 0.02, own.z, bodyOf(p.d))) return false;
      const old = { x: m.x, y: m.y, z: m.z }, to = { x: own.x, y: own.y, z: own.z };
      m.x = to.x; m.y = to.y; m.z = to.z; m.vx = m.vy = m.vz = 0;
      own.x = old.x; own.y = old.y; own.z = old.z;
      g.emit({ e: 'decoyGone', id: own.id, broke: false });
      g.emit({ e: 'decoy', decoy: { ...own } });
      g.emit({ e: 'warp', id: p.id, from: old, to });
      break;
    }
    case 'taunt': {
      const near = Math.min(...g.players.filter((q) => q.active && q.team === 'hunter').map((q) => dist2d(q.m, m)), Infinity);
      if (g.phase === 'hunt') p.score += Math.round(SCORE.taunt * (near < 6 ? 2 : near < 12 ? 1.5 : near < 22 ? 1 : 0));
      taunt(g, m.x, m.y, m.z, p.id, n ?? Math.floor(Math.random() * 8));
      break;
    }
    case 'scan': scanFrom(g, p, FX.scan.r); break;
    case 'trap': {
      const trap = { id: g.nextId++, x: m.x, y: m.y, z: m.z, owner: p.id };
      g.traps.push(trap); g.emit({ e: 'trap', trap });
      break;
    }
    case 'drone':
      for (const q of g.players) if (q.active && q.team === 'prop' && dist2d(q.m, aim) <= FX.drone.r) taunt(g, q.m.x, q.m.y, q.m.z, q.id, 0);
      for (const d of g.decoys) if (dist2d(d, aim) <= FX.drone.r) taunt(g, d.x, d.y, d.z, d.id, 0);
      break;
    case 'rally':
      for (const q of g.players) if (q.active && q.team === 'hunter' && dist2d(q.m, m) <= FX.rally.r) q.m.fast = FX.rally.time;
      break;
    case 'hammer': hammer(g, p, aim); break;
    default: return false;
  }
  p.cd[a] = now + def.cd;
  if (def.uses) p.uses[a]!--;
  g.emit({ e: 'ability', id: p.id, k: a, x: m.x, y: m.y, z: m.z, ...(a === 'drone' && { aim: { x: aim.x, y: aim.y, z: aim.z } }) });
  return true;
}
function hammer(g: Game, p: Player, aim: V3): void {
  const m = p.m, face = Math.atan2(aim.x - m.x, aim.z - m.z);
  p.cloakUntil = 0;
  g.emit({ e: 'swing', id: p.id, x: m.x, y: m.y, z: m.z });
  const inArc = (x: number, y: number, z: number, r: number) => {
    const d = Math.hypot(x - m.x, z - m.z);
    if (d - r > FX.hammer.range || Math.abs(y - m.y) > 2) return false;
    const diff = Math.atan2(Math.sin(Math.atan2(x - m.x, z - m.z) - face), Math.cos(Math.atan2(x - m.x, z - m.z) - face));
    return d < r + 0.3 || Math.abs(diff) <= FX.hammer.arc / 2;
  };
  let real = false;
  for (const q of g.players) if (q.active && q.team === 'prop' && inArc(q.m.x, q.m.y, q.m.z, bodyOf(q.d).radius)) { real = true; found(p, q); g.damage(q, FX.hammer.dmg, p.id, 'hammer'); }
  for (const d of [...g.decoys]) if (inArc(d.x, d.y, d.z, bodyOf(d.m).radius)) { real = true; breakDecoy(g, d.id, p.id); }
  let wrong = -1, best = Infinity;
  g.map.placed.forEach((q, i) => {
    if (g.broken.has(i) || !(q.prop || q.fragile || q.explosive)) return;
    const [w, , d] = sizeOf(q.m);
    if (!inArc(q.x, q.y, q.z, (Math.min(w, d) / 2) * q.s)) return;
    const l = dist2d(q, m);
    if ((q.fragile || q.explosive) ? hitPlaced(g, i, p.id) : q.prop) if (l < best) { best = l; wrong = i; }
  });
  if (!real && wrong >= 0) { const q = g.map.placed[wrong]; penalty(g, p, wrong, { x: q.x, y: q.y, z: q.z }, 0.5); }
}
