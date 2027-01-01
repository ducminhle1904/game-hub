// Chiêu của bốn class. Mọi chiêu kích từ nút trong Input.
import { CLASSES, COMBO_GAP, DOWN, GUARD, HELIOS, MOVE, SWEEP, ZEUS, cleave } from '../shared/config.ts';
import type { SkillDef } from '../shared/config.ts';
import { angDiff, inShape, yawTo } from '../shared/shapes.ts';
import { bash } from '../shared/world.ts';
import { BTN } from '../shared/types.ts';
import type { Elem, Input, Shape, Slot, V2 } from '../shared/types.ts';
import { foesIn, heal, hurtFoe } from './combat.ts';
import type { Game } from './game.ts';
import { solidTarget, strike, strikeArea, throwCarry } from './items.ts';
import type { Player } from './player.ts';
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
  if (p.m.stun > 0 || p.life === 'down') return;
  if (p.life === 'ghost') { if (pressed & BTN.A && g.now >= p.cd.a) ghostBreath(g, p, i); return; }
  if (p.carry >= 0) { if (pressed & BTN.A) throwCarry(g, p, i); return; }
  const c = CLASSES[p.cls];
  if (c.tie) tether(g, p, i); else p.tie = 0;
  if (pressed & BTN.R && g.now >= p.cd.r) cast(g, p, i, 'r');
  if (pressed & BTN.Q && g.now >= p.cd.q) cast(g, p, i, 'q');
  if (c.skills.b.cd > 0) { if (pressed & BTN.B && g.now >= p.cd.b) cast(g, p, i, 'b'); }
  if (i.b & BTN.A && !p.blocking && g.now >= p.cd.a) cast(g, p, i, 'a');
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
  if (CLASSES[p.cls].combo && s === 'a') {
    n = g.now - p.comboAt > COMBO_GAP ? 0 : (p.combo + 1) % 3;
    p.combo = n; p.comboAt = g.now;
  }
  const aim = aimAt(g, p, i, def.range ?? 20);
  const at = { x: m.x, z: m.z };
  g.ev({ k: 'skill', id: p.id, s, n, q: i.q, x: m.x, z: m.z, ax: aim.x, az: aim.z, el: CLASSES[p.cls].elem ? p.el : undefined });
  const dirX = Math.sin(yaw), dirZ = Math.cos(yaw);

  switch (p.cls) {
    case 'warrior': {
      if (s === 'a') {
        const last = n === 2, shape: Shape = cleave(n);
        for (const f of foesIn(g, p, shape, at.x, at.z, yaw)) hurtFoe(g, f, { by: p, dmg: def.dmg * (last ? SWEEP.mul : 1), heavy: last, from: at, push: { x: dirX, z: dirZ, v: last ? 7 : 2.5 } });
        strikeArea(g, shape, at.x, at.z, yaw, p, undefined, { heavy: last });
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
        z.heal = def.heal! * (bloom ? 1.3 : 1);
      } else {
        for (const q of g.players()) {
          if (q.awaySince || !inShape(def.shape!, at.x, at.z, 0, q.m.x, q.m.z, MOVE.radius)) continue;
          if (q.life === 'down') g.standUp(q, DOWN.reviveHp, p);
          heal(g, q, def.heal!, p);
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
    case 'archer': {
      if (s === 'a') shot(g, p, def, 'arrow', undefined, yaw, def.dmg, 0, p.has('pierce') ? 1 : 0);
      else if (s === 'b') addZone(g, 'oil', aim.x, aim.z, (def.shape as { r: number }).r, def.dur!, p);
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

function shot(g: Game, p: Player, def: SkillDef, look: 'arrow' | 'light' | Elem, elem: Elem | undefined, yaw: number, dmg: number, mend = 0, pierce = 0): void {
  const pid = g.nextId(), x = p.m.x, z = p.m.z;
  g.projs.push({ pid, by: p, foe: null, x, z, dx: Math.sin(yaw), dz: Math.cos(yaw), speed: def.speed!, left: def.range!, dmg, elem, mend, pierce, hit: new Set(), from: { x, z } });
  g.ev({ k: 'proj', pid, by: p.id, q: p.ack, look, x, z, yaw, speed: def.speed!, range: def.range! });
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
    heal(g, q, def.heal! * TIE_TICK, p);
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
