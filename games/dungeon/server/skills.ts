// Chiêu của bốn class. Mọi chiêu kích từ nút trong Input.
import { ACHILLES, CLASSES, COMBO_GAP, DOWN, DT, ENEMIES, GUARD, HELIOS, HERCULES, SKY, MEDUSA, MOVE, ODYSSEUS, ORPHEUS, PERSEUS, ZEUS, cleave } from '../shared/config.ts';
import type { SkillDef } from '../shared/config.ts';
import { angDiff, inShape, yawTo } from '../shared/shapes.ts';
import { inTrail, newTrail, pushTrail } from '../shared/trail.ts';
import { bash, dropSpot, soar } from '../shared/world.ts';
import { herd, hex, setTrap } from './heroes3.ts';
import { BTN, PF } from '../shared/types.ts';
import type { Elem, Input, Shape, Slot, V2 } from '../shared/types.ts';
import type { Proj } from './combat.ts';
import { addStagger, foesIn, heal, hurtFoe, mendOf, toss } from './combat.ts';
import type { Game } from './game.ts';
import { solidTarget, strike, strikeArea, throwCarry } from './items.ts';
import type { Player } from './player.ts';
import type { Foe } from './sim.ts';
import { grooveAt } from '../shared/tide.ts';
import { addZone, ignite } from './zones.ts';

const ELEMS: Elem[] = ['fire', 'ice', 'shock'];
const ROAR_SHIELD = 30, ROAR_SHIELD_DUR = 6;

/** Điểm ngắm kẹp vào tầm, không xuyên tường. */
export function aimAt(g: Game, p: Player, i: Input, range: number): V2 {
  const dx = i.ax - p.m.x, dz = i.az - p.m.z, l = Math.hypot(dx, dz);
  if (l < 1e-3) return { x: p.m.x, z: p.m.z };
  const d = g.world.ray(p.m.x, p.m.z, dx / l, dz / l, Math.min(l, range));
  const k = Math.max(0, d < Math.min(l, range) ? d - 0.3 : d);
  return { x: p.m.x + (dx / l) * k, z: p.m.z + (dz / l) * k };
}

export function useSkills(g: Game, p: Player, i: Input, pressed: number): void {
  if (p.m.stun > 0 || p.life === 'down' || p.life === 'shade' || (p.dome && p.dome.until > g.now)) return;
  if (p.life === 'ghost') { if (pressed & BTN.A && g.now >= p.cd.a) ghostBreath(g, p, i); return; }
  if (p.held && pressed & (BTN.A | BTN.B)) { hurl(g, p, i.ax, i.az); return; }
  if (p.carry >= 0) { if (pressed & BTN.A) throwCarry(g, p, i); return; }
  const c = CLASSES[p.cls];
  if (c.tie) tether(g, p, i); else p.tie = 0;
  if (pressed & BTN.R && g.now >= p.cd.r) cast(g, p, i, 'r');
  if (pressed & BTN.Q && g.now >= p.cd.q) cast(g, p, i, 'q');
  if (c.skills.b.cd > 0 && !p.held) { if (pressed & BTN.B && g.now >= p.cd.b) cast(g, p, i, 'b'); }
  if (i.b & BTN.A && !p.blocking && !p.beating && !p.gazing && !p.held && g.now >= p.cd.a) cast(g, p, i, 'a');
}

function ghostBreath(g: Game, p: Player, i: Input): void {
  p.cd.a = g.now + DOWN.ghostCd;
  g.ev({ k: 'skill', id: p.id, s: 'a', n: 0, q: i.q, x: p.m.x, z: p.m.z, ax: i.ax, az: i.az });
  for (const f of g.foes.values()) if (!f.dead && Math.hypot(f.x - p.m.x, f.z - p.m.z) <= DOWN.ghostR + f.r) f.chill = Math.max(f.chill, g.now + DOWN.ghostSlow);
}

function cast(g: Game, p: Player, i: Input, s: Slot): void {
  const def = CLASSES[p.cls].skills[s], m = p.m, yaw = m.yaw;
  p.cd[s] = g.now + def.cd * ((s === 'q' || s === 'r') && p.has('haste') ? 0.8 : 1);
  let n = 0;
  const beats = CLASSES[p.cls].combo;
  if (beats && s === 'a') {
    n = g.now - p.comboAt > COMBO_GAP ? 0 : (p.combo + 1) % beats;
    p.combo = n; p.comboAt = g.now;
  }
  const aim = aimAt(g, p, i, def.range ?? 20);
  const at = { x: m.x, z: m.z };
  g.ev({ k: 'skill', id: p.id, s, n, q: i.q, x: m.x, z: m.z, ax: aim.x, az: aim.z, el: CLASSES[p.cls].elem ? p.el : undefined });
  const dirX = Math.sin(yaw), dirZ = Math.cos(yaw);

  switch (p.cls) {
    case 'warrior': {
      if (s === 'a') {
        swing(g, p, n, yaw);
      } else if (s === 'q') {
        const len = g.world.ray(at.x, at.z, dirX, dirZ, def.range!);
        const shape: Shape = { k: 'line', l: len, w: 2 };
        const full = p.charge >= GUARD.charge, stun = def.stun! * (full ? GUARD.stunMul : 1);
        if (full) p.charge = 0;
        for (const f of foesIn(g, p, shape, at.x, at.z, yaw)) hurtFoe(g, f, { by: p, dmg: def.dmg, heavy: true, stun, from: at, push: { x: dirX, z: dirZ, v: 6 } });
        strikeArea(g, shape, at.x, at.z, yaw, p, undefined, { heavy: true, from: at });
        bash(g.world, m, def.range!);
        p.invulnUntil = g.now + MOVE.iframe;
      } else {
        for (const f of foesIn(g, p, def.shape!, at.x, at.z, yaw)) {
          f.taunt = p.id; f.tauntUntil = g.now + def.dur!;
          const dx = at.x - f.x, dz = at.z - f.z, d = Math.hypot(dx, dz) || 1, mass = g.foeMass(f);
          if (mass < 30) { const v = Math.min(9, d * 3) / Math.sqrt(mass); f.kx += (dx / d) * v; f.kz += (dz / d) * v; }
        }
        for (const q of g.up()) { q.sh = ROAR_SHIELD; q.shUntil = g.now + ROAR_SHIELD_DUR; }
        g.trenches.push({ x: at.x, z: at.z, yaw, until: g.now + ACHILLES.dur });
        g.ev({ k: 'trench', x: at.x, z: at.z, yaw, l: ACHILLES.l, w: ACHILLES.w, dur: ACHILLES.dur });
      }
      break;
    }
    case 'mage': {
      if (s === 'b') { p.el = ELEMS[(ELEMS.indexOf(p.el) + 1) % 3]; break; }
      if (s === 'a') {
        shot(g, p, def, p.el, p.el, yaw, def.dmg);
        if (p.has('twin')) shot(g, p, def, p.el, p.el, yaw + 0.14, def.dmg * 0.4);
        break;
      }
      if (s === 'r') { helios(g, p, def, i.ax, i.az); break; }
      const elem: Elem = p.el;
      const tid = g.nextId();
      g.ev({ k: 'tele', tid, kind: 'ally', shape: def.shape!, x: aim.x, z: aim.z, yaw: 0, t0: g.now, t1: g.now + def.delay!, el: elem });
      g.later(def.delay!, () => {
        g.ev({ k: 'teleEnd', tid, hit: true });
        for (const f of foesIn(g, p, def.shape!, aim.x, aim.z, 0)) hurtFoe(g, f, { by: p, dmg: def.dmg, elem, heavy: def.heavy });
        strikeArea(g, def.shape!, aim.x, aim.z, 0, p, elem);
        if (elem === 'fire') ignite(g, aim.x, aim.z, (def.shape as { r: number }).r, p);
      });
      break;
    }
    case 'healer': {
      if (s === 'a') shot(g, p, def, 'light', undefined, yaw, def.dmg, def.heal);
      else if (s === 'q') {
        const bloom = p.has('bloom');
        const z = addZone(g, 'spring', aim.x, aim.z, (def.shape as { r: number }).r * (bloom ? 1.25 : 1), def.dur!, p);
        z.heal = mendOf(g, s, def.heal! * (bloom ? 1.3 : 1));
      } else {
        for (const q of g.players()) {
          if (q.awaySince || !inShape(def.shape!, at.x, at.z, 0, q.m.x, q.m.z, MOVE.radius)) continue;
          if (q.life === 'down') g.standUp(q, DOWN.reviveHp, p);
          heal(g, q, mendOf(g, s, def.heal!), p);
        }
        for (const f of foesIn(g, p, def.shape!, at.x, at.z, 0)) g.cancel(f);
        const bolt: Shape = { k: 'circle', r: ZEUS.r }, tid = g.nextId();
        g.ev({ k: 'tele', tid, kind: 'ally', shape: bolt, x: at.x, z: at.z, yaw: 0, t0: g.now, t1: g.now + def.delay!, el: def.elem });
        g.later(def.delay!, () => {
          g.ev({ k: 'teleEnd', tid, hit: true });
          for (const f of foesIn(g, p, bolt, at.x, at.z, 0)) hurtFoe(g, f, { by: p, dmg: def.dmg, elem: def.elem, heavy: def.heavy });
          strikeArea(g, bolt, at.x, at.z, 0, p, def.elem, { heavy: true, from: at });
        });
      }
      break;
    }
    case 'heracles': {
      if (s === 'a') swing(g, p, n, yaw);
      else if (s === 'b') wrestle(g, p, def, yaw);
      else if (s === 'q') quake(g, p, def, i.ax, i.az);
      else {
        release(g, p);
        p.dome = { until: g.now + def.dur!, realm: p.realm };
        g.ev({ k: 'dome', id: p.id, x: at.x, z: at.z, until: p.dome.until, r: (def.shape as { r: number }).r });
      }
      break;
    }
    case 'orpheus': {
      if (s === 'a') shot(g, p, def, 'note', undefined, yaw, def.dmg).hops = p.has('encore') ? 2 : 1;
      else if (s === 'q') river(g, p, def, i.ax, i.az);
      else if (s === 'r') {
        lookBack(g, p, def);
        const t = ORPHEUS.train, t0 = g.now + t.delay, until = t0 + t.dur;
        p.train = { trail: newTrail(at.x, at.z, yaw, t.len), next: t0, until };
        g.ev({ k: 'train', id: p.id, t0, until });
      }
      break;
    }
    case 'medusa': {
      if (s === 'a') {
        const shape = cleave(n, p.cls), third = n === CLASSES[p.cls].combo! - 1;
        for (const f of foesIn(g, p, shape, at.x, at.z, yaw)) {
          hurtFoe(g, f, { by: p, dmg: third ? MEDUSA.pierce : def.dmg, pierce: third, from: at });
          // nọc gắn sau đòn: chính đòn này không nổ được nó; nhịp ba chỉ nổ, không gắn
          if (!third && !f.dead) { f.venom = g.now + MEDUSA.venomDur; f.venomBy = p.id; }
        }
        strikeArea(g, shape, at.x, at.z, yaw, p);
      } else if (s === 'q') asps(g, p, def);
      else if (s === 'r') g.later(MEDUSA.turn, () => {
        g.ev({ k: 'skill', id: p.id, s, n: 1, q: -1, x: at.x, z: at.z, ax: aim.x, az: aim.z });
        for (const f of foesIn(g, p, def.shape!, at.x, at.z, 0)) {
          if (f.ai.ward || !g.world.los(at, f)) continue;
          hurtFoe(g, f, { by: p, dmg: def.dmg, petrify: true });
          if (f.dead || f.immune) continue;
          if (g.foeMass(f) >= 30) addStagger(g, f, MEDUSA.bossR);
          else petrify(g, p, f, def.dur!);
        }
      });
      break;
    }
    case 'perseus': {
      // đòn ra khỏi Mũ Hades: nặng và đau gấp đôi; chiêu nào khác cũng làm hiện hình
      const ambush = (s === 'a' || s === 'r') && p.hiddenUntil > g.now;
      if (s !== 'b') p.hiddenUntil = 0;
      if (s === 'a') swing(g, p, n, yaw, ambush);
      else if (s === 'b') p.hiddenUntil = g.now + def.dur!;
      else if (s === 'q') p.mirrorUntil = g.now + def.dur! + (p.has('aegis') ? PERSEUS.aegisDur : 0);
      else dive(g, p, def, i, ambush ? PERSEUS.ambush : 1);
      break;
    }
    case 'odysseus': {
      if (s === 'a') {
        const q = shot(g, p, def, 'arrow', undefined, yaw, def.dmg, 0, CLASSES[p.cls].through! - 1);
        if (p.has('axes')) q.ramp = ODYSSEUS.axe;
      } else if (s === 'b') addZone(g, 'oil', aim.x, aim.z, (def.shape as { r: number }).r, def.dur!, p);
      else if (s === 'q') setTrap(g, p, aim);
      else addZone(g, 'horse', aim.x, aim.z, ODYSSEUS.pull, def.dur!, p, Math.hypot(i.ax - at.x, i.az - at.z) < 1e-3 ? yaw : yawTo(at.x, at.z, i.ax, i.az));
      break;
    }
    case 'circe': {
      if (s === 'a') shot(g, p, def, 'charm', undefined, yaw, def.dmg);
      else if (s === 'b') addZone(g, 'wine', aim.x, aim.z, (def.shape as { r: number }).r, def.dur!, p);
      else if (s === 'q') hex(g, p, aim);
      else herd(g, p);
      break;
    }
    case 'archer': {
      if (s === 'a') shot(g, p, def, 'arrow', undefined, yaw, def.dmg, 0, p.has('pierce') ? 1 : 0);
      else if (s === 'b') addZone(g, 'apple', aim.x, aim.z, (def.shape as { r: number }).r, def.dur!, p);
      else if (s === 'q') {
        for (const f of foesIn(g, p, def.shape!, aim.x, aim.z, 0)) {
          // trừ máu trước rồi mới đánh dấu
          hurtFoe(g, f, { by: p, dmg: def.dmg });
          f.mark = g.now + def.dur!; f.markBy = p.id;
        }
        strikeArea(g, def.shape!, aim.x, aim.z, 0, p);
      } else {
        addZone(g, 'rain', aim.x, aim.z, (def.shape as { r: number }).r, def.dur!, p);
        // mưa tên trút vào cây nào thì cây đó ăn một nhát; món khác như cũ, không trúng
        for (const o of g.objs.values()) if (o.kind === 'tree' && solidTarget(o) && Math.hypot(o.x - aim.x, o.z - aim.z) <= (def.shape as { r: number }).r + 0.5) strike(g, o, p);
      }
      break;
    }
  }
}

/** Xe rồng: báo đường chạy, hết `delay` thì mũi xe lao đi, quái nào nó chạm tới thì ăn đòn đúng một lần. */
function helios(g: Game, p: Player, def: SkillDef, ax: number, az: number): void {
  const x = p.m.x, z = p.m.z, yaw = Math.hypot(ax - x, az - z) < 1e-3 ? p.m.yaw : yawTo(x, z, ax, az);
  const dx = Math.sin(yaw), dz = Math.cos(yaw), len = g.world.ray(x, z, dx, dz, def.range!), w = (def.shape as { w: number }).w;
  const tid = g.nextId();
  g.ev({ k: 'tele', tid, kind: 'ally', shape: { k: 'line', l: len, w }, x, z, yaw, t0: g.now, t1: g.now + def.delay!, el: def.elem });
  g.later(def.delay!, () => {
    g.ev({ k: 'teleEnd', tid, hit: true });
    g.rides.push({ by: p, x, z, yaw, len, w, dmg: def.dmg, t0: g.now, next: HELIOS.gap / 2, hit: new Set() });
    strikeArea(g, { k: 'line', l: len, w }, x, z, yaw, p, def.elem, { heavy: true, from: { x, z } });
  });
}
export interface Ride { by: Player; x: number; z: number; yaw: number; len: number; w: number; dmg: number; t0: number; /** chỗ thả vùng lửa kế tiếp (m) */ next: number; hit: Set<number> }
export function tickRides(g: Game): void {
  for (let n = 0; n < g.rides.length; n++) {
    const r = g.rides[n], front = Math.min(r.len, (g.now - r.t0) * HELIOS.speed), dx = Math.sin(r.yaw), dz = Math.cos(r.yaw);
    for (const f of foesIn(g, r.by, { k: 'line', l: front, w: r.w }, r.x, r.z, r.yaw)) {
      // chỉ trúng khi từ trục xe nhìn thấy nó: tường và cột che được
      const t = Math.max(0, Math.min(front, (f.x - r.x) * dx + (f.z - r.z) * dz));
      if (r.hit.has(f.id) || !g.world.los({ x: r.x + dx * t, z: r.z + dz * t }, f)) continue;
      r.hit.add(f.id);
      hurtFoe(g, f, { by: r.by, dmg: r.dmg, elem: 'fire', heavy: true });
    }
    for (; r.next <= front; r.next += HELIOS.gap) {
      const x = r.x + dx * r.next, z = r.z + dz * r.next;
      addZone(g, 'fire', x, z, HELIOS.fireR, HELIOS.fireDur, r.by);
      ignite(g, x, z, HELIOS.fireR, r.by);
    }
    if (front >= r.len) g.rides.splice(n--, 1);
  }
}

function shot(g: Game, p: Player, def: SkillDef, look: 'arrow' | 'light' | 'note' | 'charm' | Elem, elem: Elem | undefined, yaw: number, dmg: number, mend = 0, pierce = 0): Proj {
  const pid = g.nextId(), x = p.m.x, z = p.m.z;
  const q: Proj = { pid, by: p, foe: null, x, z, dx: Math.sin(yaw), dz: Math.cos(yaw), speed: def.speed!, left: def.range!, dmg, elem, mend, pierce, hit: new Set(), from: { x, z } };
  if (look === 'arrow') q.sharp = true;
  if (look === 'note') q.sound = true;
  g.projs.push(q);
  g.ev({ k: 'proj', pid, by: p.id, q: p.ack, look, x, z, yaw, speed: def.speed!, range: def.range! });
  return q;
}

/** Giữ B: nối đồng đội gần điểm ngắm nhất. */
function tether(g: Game, p: Player, i: Input): void {
  const def = CLASSES[p.cls].skills.b;
  if (!(i.b & BTN.B)) { p.tie = 0; return; }
  const near = (q: Player) => q !== p && q.active && Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z) <= def.range!;
  const cur = g.player(p.tie);
  if (cur && near(cur)) return;
  let best: Player | null = null, bd = Infinity;
  for (const q of g.players()) {
    const d = Math.hypot(q.m.x - i.ax, q.m.z - i.az);
    if (d < bd && near(q)) { best = q; bd = d; }
  }
  p.tie = best?.id ?? 0;
}

const TIE_TICK = 0.5;
export function tickTethers(g: Game): void {
  for (const p of g.players()) {
    if (!p.tie) continue;
    const def = CLASSES[p.cls].skills.b;
    const q = g.player(p.tie);
    if (!p.active || !q?.active || Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z) > def.range!) { p.tie = 0; continue; }
    if (g.now < p.tieAt) continue;
    p.tieAt = g.now + TIE_TICK;
    heal(g, q, mendOf(g, 'b', def.heal! * TIE_TICK), p);
    const l = Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z), yaw = yawTo(p.m.x, p.m.z, q.m.x, q.m.z);
    for (const f of g.foes.values()) {
      if (f.dead || !inShape({ k: 'line', l, w: 0.3 }, p.m.x, p.m.z, yaw, f.x, f.z, f.r)) continue;
      // hai đầu dây không tính là "cắt ngang" nếu quái đứng sau lưng
      if (Math.abs(angDiff(yawTo(p.m.x, p.m.z, f.x, f.z), yaw)) > Math.PI / 2) continue;
      hurtFoe(g, f, { by: p, dmg: def.dmg * TIE_TICK });
      f.burn = g.now + 1; f.burnBy = p.id;
    }
  }
}

/** Một nhịp đánh gần; nhịp cuối của chuỗi là đòn nặng. */
function swing(g: Game, p: Player, n: number, yaw: number, ambush = false): void {
  const c = CLASSES[p.cls], def = c.skills.a, last = n === (c.combo ?? 0) - 1, shape = cleave(n, p.cls), at = { x: p.m.x, z: p.m.z }, heavy = last || ambush;
  for (const f of foesIn(g, p, shape, at.x, at.z, yaw)) {
    const back = c.backstab && Math.abs(angDiff(yawTo(f.x, f.z, at.x, at.z), f.yaw)) > PERSEUS.front ? c.backstab : 1;
    hurtFoe(g, f, { by: p, dmg: def.dmg * (last ? c.finish! : 1) * back * (ambush ? PERSEUS.ambush : 1), heavy, from: at, push: { x: Math.sin(yaw), z: Math.cos(yaw), v: last ? 7 : 2.5 } });
    if (last && p.cls === 'heracles') toss(g, f, p, HERCULES.toss);
  }
  strikeArea(g, shape, at.x, at.z, yaw, p, undefined, { heavy });
}
/** Bổ từ trời: bay `dur` giây (không trúng đòn, không điều khiển được) rồi cắm xuống. */
function dive(g: Game, p: Player, def: SkillDef, i: Input, mul: number): void {
  const to = dropSpot(g.world, p.m, { x: i.ax, z: i.az }, def.range!), r = (def.shape as { r: number }).r, tid = g.nextId();
  soar(p.m, to, def.dur!);
  p.skyUntil = g.now + def.dur!; p.invulnUntil = Math.max(p.invulnUntil, p.skyUntil + 0.1); p.mirrorUntil = 0;
  g.ev({ k: 'tele', tid, kind: 'ally', shape: def.shape!, x: to.x, z: to.z, yaw: 0, t0: g.now, t1: p.skyUntil });
  g.later(def.dur!, () => {
    const done = p.skyUntil > 0 && p.active;
    p.skyUntil = 0;
    g.ev({ k: 'teleEnd', tid, hit: done });
    if (!done) return;
    const at = { x: p.m.x, z: p.m.z }, shape: Shape = { k: 'circle', r };
    for (const f of foesIn(g, p, shape, at.x, at.z, 0)) hurtFoe(g, f, { by: p, dmg: def.dmg * mul, heavy: true, from: at });
    strikeArea(g, shape, at.x, at.z, 0, p, undefined, { heavy: true, from: at });
    for (const f of foesIn(g, p, shape, at.x, at.z, 0)) f.chill = Math.max(f.chill, g.now + PERSEUS.slow);
  });
}

// ── Heracles: vật ──
/** Quái đủ nhỏ và đang đứng trên đất, thấy được. */
function grabbable(g: Game, p: Player, f: Foe, big = false): boolean {
  const d = ENEMIES[f.kind];
  if (f.dead || d.boss || (big ? g.foeMass(f) >= 30 : d.elite || d.mass >= 5) || f.immune || f.ai.ward || f.ai.hold || f.held || f.spawn > g.now) return false;
  if (f.kind === 'moth' || (f.leap && g.now < f.leap.t1) || [...g.fakes.values()].includes(f)) return false;
  return f.kind !== 'lurker' || !!(p.fx & (PF.VEIL | PF.EYE));
}
function wrestle(g: Game, p: Player, def: SkillDef, yaw: number): void {
  const at = { x: p.m.x, z: p.m.z };
  const near = [...g.foes.values()]
    .filter((f) => !f.dead && g.realmOf(f.room) === p.realm && Math.hypot(f.x - at.x, f.z - at.z) <= HERCULES.grab + f.r && Math.abs(angDiff(yawTo(at.x, at.z, f.x, f.z), yaw)) <= HERCULES.arc && g.world.los(at, f))
    .sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
  let small = near.find((f) => grabbable(g, p, f)), hold = def.dur!;
  if (!small) {
    // đóng băng, hoá đá thì nhấc được cả tinh nhuệ; giữ băng tới lúc chạm đất cho cú ném đập vỡ
    small = near.find((f) => f.frozen > g.now && grabbable(g, p, f, true));
    if (small) hold = HERCULES.bigHold;
  }
  if (small && small.frozen > g.now) {
    const keep = g.now + hold + 1;
    if ((small.stone ?? 0) > g.now) small.stone = Math.max(small.stone!, keep);
    small.frozen = Math.max(small.frozen, keep);
  }
  if (small) {
    g.cancel(small);
    small.held = p.id; small.ai.state = 'idle'; small.ai.skull = undefined; small.ai.from = { x: small.x, z: small.z };
    small.block = false; small.leap = undefined; small.act = 0;
    p.held = small.id; p.heldUntil = g.now + hold;
    p.cd.b = 0; // hồi tính từ lúc ném
    return;
  }
  const idol = [...g.objs.values()].find((o) => o.kind === 'idol' && o.st === 0 && Math.hypot(o.x - at.x, o.z - at.z) <= HERCULES.grab && Math.abs(angDiff(yawTo(at.x, at.z, o.x, o.z), yaw)) <= HERCULES.arc);
  if (idol) { p.carry = idol.id; p.tie = 0; p.cd.b = g.now + HERCULES.miss; g.setObj(idol, 1, p.id); return; }
  const big = near.find((f) => !f.ai.ward && (g.foeElite(f) || g.foeMass(f) >= 5));
  if (big) hurtFoe(g, big, { by: p, dmg: HERCULES.punch, heavy: true, from: at });
  else p.cd.b = g.now + HERCULES.miss;
}
/** Chỗ đặt quái xuống: lùi từ điểm ngắm về phía người ném tới chỗ có sàn, không vực, không rãnh nước, không qua tường. */
function landing(g: Game, p: Player, f: Foe, to: V2): V2 {
  const from = { x: p.m.x, z: p.m.z }, r = g.room(f.room), pad = Math.min(f.r, 0.9), z = r.puzzle;
  const ok = (x: number, y: number) => x >= r.x0 + pad && x <= r.x1 - pad && y >= r.z0 + pad && y <= r.z1 - pad && g.world.free(x, y, pad) && g.world.los(from, { x, z: y })
    && !(g.floor.tide && grooveAt(g.floor, x, y))
    && !(z?.kind === 'veil' && x > z.x0 && x < z.x0 + z.nx * z.size && y > z.z0 && y < z.z0 + z.nz * z.size);
  const l = Math.hypot(to.x - from.x, to.z - from.z);
  // không đặt trùng đúng chỗ người ném: hai thân chồng khít thì không còn hướng để tách nhau
  for (let d = l; d >= 0.25; d -= 0.25) {
    const x = from.x + (l ? ((to.x - from.x) * d) / l : 0), y = from.z + (l ? ((to.z - from.z) * d) / l : 0);
    if (ok(x, y)) return { x, z: y };
  }
  const ahead = { x: from.x + Math.sin(p.m.yaw) * 0.3, z: from.z + Math.cos(p.m.yaw) * 0.3 };
  if (ok(ahead.x, ahead.z)) return ahead;
  return ok(from.x, from.z) ? { x: from.x + 0.05, z: from.z } : f.ai.from;
}
function unhand(g: Game, p: Player): Foe | null {
  const f = g.foes.get(p.held);
  p.held = 0;
  p.cd.b = g.now + CLASSES[p.cls].skills.b.cd;
  if (!f) return null;
  f.held = 0;
  return f.dead ? null : f;
}
/** Buông tại chỗ: gục, choáng, bị dắt đi, rời phòng, cả nhóm gục. */
export function release(g: Game, p: Player): void {
  if (!p.held) return;
  const f = unhand(g, p);
  if (!f) return;
  const at = landing(g, p, f, { x: p.m.x, z: p.m.z });
  f.x = at.x; f.z = at.z;
}
function hurl(g: Game, p: Player, ax: number, az: number): void {
  const def = CLASSES[p.cls].skills.b, f = unhand(g, p);
  if (!f) return;
  const to = landing(g, p, f, aimAt(g, p, { ax, az } as Input, def.range!)), fx = p.m.x, fz = p.m.z;
  const dur = 0.25 + (0.35 * Math.hypot(to.x - fx, to.z - fz)) / def.range!;
  f.x = fx; f.z = fz; f.stun = g.now + dur;
  f.leap = { fx, fz, x: to.x, z: to.z, t0: g.now, t1: g.now + dur, up: HERCULES.up };
  g.ev({ k: 'leap', id: f.id, tid: 0, ...f.leap });
  g.ev({ k: 'skill', id: p.id, s: 'b', n: 1, q: -1, x: fx, z: fz, ax: to.x, az: to.z });
  p.cd.a = Math.max(p.cd.a, g.now + 0.4);
  g.later(dur, () => {
    const shape = def.shape!, hit = new Set(foesIn(g, p, shape, to.x, to.z, 0));
    if (!f.dead) { f.x = to.x; f.z = to.z; f.leap = undefined; hit.add(f); }
    for (const o of hit) hurtFoe(g, o, { by: p, dmg: def.dmg, heavy: true, from: to });
    strikeArea(g, shape, to.x, to.z, 0, p, undefined, { heavy: true, from: to });
  });
}

// ── Achilles: hào; Orpheus: sông Lethe ──
export interface Trench { x: number; z: number; yaw: number; until: number }
export interface River { by: Player; x: number; z: number; yaw: number; len: number; w: number; t0: number; until: number; knot: number; /** quái nước đã chạm */ hit: Set<number> }
/** Chạy trước lúc quái bước: chậm chỉ kéo dài chừng nào còn đứng trong hào. */
export function tickCasts(g: Game): void {
  for (let n = g.trenches.length - 1; n >= 0; n--) {
    const t = g.trenches[n];
    if (g.now >= t.until) { g.trenches.splice(n, 1); continue; }
    for (const f of g.foes.values()) if (!f.dead && inShape({ k: 'line', l: ACHILLES.l, w: ACHILLES.w }, t.x, t.z, t.yaw, f.x, f.z)) f.chill = Math.max(f.chill, g.now + 2 * DT);
  }
  for (let n = g.rivers.length - 1; n >= 0; n--) {
    const w = g.rivers[n];
    if (g.now >= w.until) { g.rivers.splice(n, 1); continue; }
    const def = CLASSES.orpheus.skills.q, front = w.len * Math.min(1, (g.now - w.t0) / ORPHEUS.flow), dx = Math.sin(w.yaw), dz = Math.cos(w.yaw);
    const tied: number[] = [];
    for (const f of foesIn(g, w.by, { k: 'line', l: front, w: w.w }, w.x, w.z, w.yaw)) {
      if (f.ai.ward || f.ai.sleep || f.immune || f.held || f.spawn > g.now || (f.tossed ?? 0) > g.now) continue;
      const t = Math.max(0, Math.min(front, (f.x - w.x) * dx + (f.z - w.z) * dz));
      if (!g.world.los({ x: w.x + dx * t, z: w.z + dz * t }, f)) continue;
      // bị đánh thức mà còn đứng trong nước thì chậm
      if (w.hit.has(f.id)) { if (!((f.lull ?? 0) > g.now)) f.chill = Math.max(f.chill, g.now + 2 * DT); continue; }
      w.hit.add(f.id);
      if (g.foeMass(f) >= 30) { addStagger(g, f, ORPHEUS.boss); continue; }
      f.lull = g.now + (g.foeElite(f) ? ORPHEUS.elite : def.dur!); f.lullBy = w.by.id;
      f.bound = w.until; f.boundBy = w.by.id; f.knot = w.knot;
      tied.push(f.id);
      g.cancel(f);
    }
    if (tied.length) g.ev({ k: 'bound', knot: w.knot, ids: tied, until: w.until });
  }
}

/** hướng và chiều dài một dải từ người dùng chiêu về phía ngắm, dừng ở tường */
function lane(g: Game, p: Player, range: number, ax: number, az: number): { x: number; z: number; yaw: number; len: number } {
  const x = p.m.x, z = p.m.z, yaw = Math.hypot(ax - x, az - z) < 1e-3 ? p.m.yaw : yawTo(x, z, ax, az);
  return { x, z, yaw, len: g.world.ray(x, z, Math.sin(yaw), Math.cos(yaw), range) };
}
function river(g: Game, p: Player, def: SkillDef, ax: number, az: number): void {
  const a = lane(g, p, def.range!, ax, az), w = (def.shape as { w: number }).w, until = g.now + ORPHEUS.flow + def.dur!;
  g.rivers.push({ by: p, ...a, w, t0: g.now, until, knot: g.nextId(), hit: new Set() });
  g.ev({ k: 'river', id: p.id, x: a.x, z: a.z, yaw: a.yaw, l: a.len, w, until });
}

// ── Heracles: Chẻ Núi, Gánh Trời ──
export interface Quake { by: Player; x: number; z: number; yaw: number; len: number; w: number; t0: number; maul: boolean; hit: Set<number> }
function quake(g: Game, p: Player, def: SkillDef, ax: number, az: number): void {
  const a = lane(g, p, def.range!, ax, az), maul = p.has('maul'), w = (def.shape as { w: number }).w * (maul ? HERCULES.maulR : 1);
  g.quakes.push({ by: p, ...a, w, t0: g.now, maul, hit: new Set() });
  g.ev({ k: 'quake', id: p.id, x: a.x, z: a.z, yaw: a.yaw, l: a.len, w, speed: HERCULES.quake });
  strikeArea(g, { k: 'line', l: a.len, w }, a.x, a.z, a.yaw, p, undefined, { heavy: true, from: { x: a.x, z: a.z } });
}
export function tickQuakes(g: Game): void {
  const def = CLASSES.heracles.skills.q;
  for (let n = 0; n < g.quakes.length; n++) {
    const r = g.quakes[n], front = Math.min(r.len, (g.now - r.t0) * HERCULES.quake), dx = Math.sin(r.yaw), dz = Math.cos(r.yaw);
    for (const f of foesIn(g, r.by, { k: 'line', l: front, w: r.w }, r.x, r.z, r.yaw)) {
      const t = Math.max(0, Math.min(front, (f.x - r.x) * dx + (f.z - r.z) * dz));
      if (r.hit.has(f.id) || !g.world.los({ x: r.x + dx * t, z: r.z + dz * t }, f)) continue;
      r.hit.add(f.id);
      if (r.maul && !f.ai.ward) f.chill = Math.max(f.chill, g.now + HERCULES.maulSlow);
      hurtFoe(g, f, { by: r.by, dmg: def.dmg, heavy: true, stagger: HERCULES.stagger, from: { x: r.x, z: r.z } });
      toss(g, f, r.by, HERCULES.toss);
    }
    if (front >= r.len) g.quakes.splice(n--, 1);
  }
}
export function tickDomes(g: Game): void {
  for (const p of g.players()) {
    const d = p.dome;
    if (!d) continue;
    const def = CLASSES[p.cls].skills.r, r = (def.shape as { r: number }).r;
    // gục, rời đi hay bị bắt sang cõi khác thì vòm tan
    if (!p.active || p.realm !== d.realm) { dropDome(g, p); continue; }
    if (g.now < d.until) continue;
    p.dome = null;
    const at = { x: p.m.x, z: p.m.z };
    g.ev({ k: 'skyfall', id: p.id, ...at, r });
    for (const f of foesIn(g, p, def.shape!, at.x, at.z, 0)) {
      hurtFoe(g, f, { by: p, dmg: def.dmg, heavy: true, stagger: SKY.stagger, from: at });
      toss(g, f, p, SKY.toss);
    }
    strikeArea(g, def.shape!, at.x, at.z, 0, p, undefined, { heavy: true, from: at });
  }
}

export function dropDome(g: Game, p: Player): void {
  const d = p.dome;
  if (!d) return;
  p.dome = null;
  g.ev({ k: 'dome', id: p.id, x: p.m.x, z: p.m.z, r: (CLASSES.heracles.skills.r.shape as { r: number }).r, until: g.now });
}

// ── Medusa: Ổ Rắn ──
function asps(g: Game, p: Player, def: SkillDef): void {
  const at = { x: p.m.x, z: p.m.z }, reach = (def.shape as { r: number }).r, dist = (f: Foe) => Math.hypot(f.x - at.x, f.z - at.z);
  const prey = [...g.foes.values()]
    .filter((f) => !f.dead && !f.ai.ward && !f.immune && !f.held && f.spawn <= g.now && g.realmOf(f.room) === p.realm && dist(f) <= reach + f.r && g.world.los(at, f) && (f.kind !== 'lurker' || !!(p.fx & (PF.VEIL | PF.EYE))))
    .sort((a, b) => dist(a) - dist(b)).slice(0, MEDUSA.asps);
  if (!prey.length) { p.cd.q = g.now + MEDUSA.miss; return; }
  g.ev({ k: 'asps', id: p.id, ...at, at: prey.map((f) => ({ id: f.id, x: f.x, z: f.z })), dur: def.delay! });
  g.later(def.delay!, () => {
    for (const f of prey) {
      if (f.dead || f.ai.ward || f.held || g.foes.get(f.id) !== f) continue;
      hurtFoe(g, f, { by: p, dmg: def.dmg });
      if (f.dead || f.immune) continue;
      f.venom = g.now + MEDUSA.venomDur; f.venomBy = p.id;
      if (g.foeMass(f) >= 30) continue;
      f.stun = Math.max(f.stun, g.now + def.dur!);
      g.cancel(f);
    }
  });
}

// ── Orpheus ──
function lookBack(g: Game, p: Player, def: SkillDef): void {
  const r = (def.shape as { r: number }).r;
  for (const q of g.players()) {
    if (q.awaySince || q.mind.hold || q.realm !== p.realm || Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z) > r) continue;
    if (q.life === 'up') { heal(g, q, def.heal!, p); continue; }
    if (q.life === 'shade') continue;
    q.shade = { by: p.id, since: g.now, until: g.now + def.dur!, back: q.life, left: Math.max(0, q.downUntil - g.now), seen: 0 };
    q.life = 'shade'; q.revive = 0;
  }
}
function fade(g: Game, q: Player): void {
  const s = q.shade!;
  q.shade = null; q.life = s.back; q.hp = 0;
  if (s.back === 'down') { q.downUntil = g.now + s.left; g.ev({ k: 'down', id: q.id }); }
  else g.ev({ k: 'ghost', id: q.id });
}
export function tickShades(g: Game): void {
  for (const q of g.players()) {
    const s = q.shade;
    if (!s) continue;
    const o = g.player(s.by);
    if (!o?.active || o.realm !== q.realm || q.awaySince) { fade(g, q); continue; }
    if (g.now >= s.until) { g.standUp(q, DOWN.reviveHp, o); continue; }
    const looking = g.now - s.since >= ORPHEUS.grace && Math.hypot(q.m.x - o.m.x, q.m.z - o.m.z) <= (CLASSES[o.cls].skills.r.shape as { r: number }).r
      && Math.abs(angDiff(yawTo(o.m.x, o.m.z, q.m.x, q.m.z), o.m.yaw)) <= ORPHEUS.half && g.world.los(o.m, q.m);
    s.seen = looking ? s.seen + DT : 0;
    if (s.seen > ORPHEUS.look) fade(g, q);
  }
}
/** Đoàn hồn đi theo đường Orpheus vừa đi, cứ mỗi nhịp đánh quái đứng trên đường đó. */
export function tickTrains(g: Game): void {
  const T = ORPHEUS.train;
  for (const p of g.players()) {
    const t = p.train;
    if (!t) continue;
    if (!p.active || g.now >= t.until) { if (!p.active && g.now < t.until) g.ev({ k: 'train', id: p.id, t0: g.now, until: g.now }); p.train = null; continue; }
    pushTrail(t.trail, p.m.x, p.m.z, T.len);
    if (g.now < t.next - 1e-9 || t.next > t.until - 1e-6) continue;
    t.next += T.tick;
    for (const f of g.foes.values()) {
      if (f.dead || g.realmOf(f.room) !== p.realm) continue;
      const near = inTrail(t.trail, f.x, f.z, T.w, f.r);
      if (near && g.world.los(near, f)) hurtFoe(g, f, { by: p, dmg: T.dmg, sound: true });
    }
  }
}
/** Nhịp đàn: nhịp thứ tư toả sóng, thú của Circe trong sóng cắn thêm ngay. Nhấc tay là đếm lại. */
function strum(g: Game): void {
  for (const p of g.players()) {
    if (!p.beating || !p.active) { p.beatAt = p.beatN = 0; continue; }
    if (!p.beatAt) p.beatAt = g.now + ORPHEUS.beat;
    if (g.now < p.beatAt - 1e-9) continue;
    p.beatAt += ORPHEUS.beat;
    const n = p.beatN, x = p.m.x, z = p.m.z, { r, dmg } = ORPHEUS.swell;
    p.beatN = (n + 1) % 4;
    g.ev({ k: 'beat', id: p.id, n, x, z });
    if (n !== 3) continue;
    for (const f of foesIn(g, p, { k: 'circle', r }, x, z, 0)) if (g.realmOf(f.room) === p.realm && g.world.los(p.m, f)) hurtFoe(g, f, { by: p, dmg, sound: true });
    for (const q of g.pets) if (q.realm === p.realm && Math.hypot(q.x - x, q.z - z) <= r) q.next = g.now;
  }
}
/** Đàn giữ nhịp: đồng đội trong tầm hồi chiêu nhanh hơn; hai cây đàn không cộng dồn. */
export function tickBeats(g: Game): void {
  strum(g);
  const drums = g.players().filter((p) => p.beating && p.active);
  if (!drums.length) return;
  for (const q of g.up()) {
    if (!drums.some((o) => o !== q && o.realm === q.realm && Math.hypot(q.m.x - o.m.x, q.m.z - o.m.z) <= CLASSES[o.cls].skills.b.range!)) continue;
    for (const s of ['b', 'q', 'r'] as const) if (q.cd[s] > g.now) q.cd[s] -= ORPHEUS.haste * DT;
  }
}

// ── Medusa ──
function petrify(g: Game, p: Player, f: Foe, dur: number): void {
  f.frozen = f.stone = g.now + (g.foeElite(f) ? MEDUSA.elite : dur); f.frozenBy = p.id; f.gaze = 0;
  g.cancel(f);
}
export function tickGazes(g: Game): void {
  const seen = new Set<Foe>();
  for (const p of g.players()) {
    if (!p.gazing || !p.active) continue;
    const def = CLASSES[p.cls].skills.b;
    for (const f of foesIn(g, p, def.shape!, p.m.x, p.m.z, p.m.yaw)) {
      if (f.ai.ward || f.immune || f.held || (f.stone ?? 0) > g.now || !g.world.los(p.m, f)) continue;
      if (g.foeMass(f) >= 30) { addStagger(g, f, MEDUSA.bossGaze * DT); continue; }
      seen.add(f);
      f.gaze = (f.gaze ?? 0) + DT;
      if (f.gaze >= MEDUSA.need - 1e-9) petrify(g, p, f, def.dur!);
    }
  }
  for (const f of g.foes.values()) if (f.gaze && !seen.has(f)) f.gaze = Math.max(0, f.gaze - DT);
}
export function tickHeld(g: Game): void {
  for (const p of g.players()) {
    if (!p.held) continue;
    const f = g.foes.get(p.held);
    if (!f || f.dead) unhand(g, p);
    else if (!p.active || p.m.stun > 0 || g.realmOf(f.room) !== p.realm) release(g, p);
    else if (g.now >= p.heldUntil) hurl(g, p, p.last?.ax ?? p.m.x, p.last?.az ?? p.m.z);
    else { f.x = p.m.x; f.z = p.m.z; f.yaw = p.m.yaw; f.kx = f.kz = 0; }
  }
}
