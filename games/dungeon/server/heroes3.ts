// Perseus, Odysseus, Circe và táo vàng: dụ quái, bẫy, ngựa gỗ, hoá lợn, bầy thú.
import { CIRCE, CLASSES, ODYSSEUS } from '../shared/config.ts';
import { inShape, yawTo } from '../shared/shapes.ts';
import { PF } from '../shared/types.ts';
import type { SnapPet, V2 } from '../shared/types.ts';
import { addStagger, driven, foesIn, hurtFoe } from './combat.ts';
import type { Game } from './game.ts';
import { strikeArea } from './items.ts';
import type { Player } from './player.ts';
import type { Foe } from './sim.ts';
import { addZone, endZone, ignite } from './zones.ts';
import type { Zone } from './zones.ts';

/** Ngựa gỗ, táo vàng kéo quái trong vùng tới giữa vùng. Táo chỉ dụ quái nhỏ; tinh nhuệ theo ngựa nửa thời gian. */
export function lure(g: Game, z: Zone, f: Foe): void {
  const boss = g.foeMass(f) >= 30, elite = g.foeElite(f);
  if (f.dead || boss || f.immune || f.ai.ward || f.ai.sleep || (f.lull ?? 0) > g.now || f.held || f.spawn > g.now || driven(g, f)) return;
  if (elite && z.kind === 'apple') return;
  if ((f.lure?.until ?? 0) > g.now || Math.hypot(f.x - z.x, f.z - z.z) > z.r + f.r) return;
  // đã theo xong một lần thì không bị chính vùng này kéo lại
  if (f.ai.lured === z.zid) return;
  f.ai.lured = z.zid;
  f.lure = { x: z.x, z: z.z, until: elite ? g.now + (z.until - g.now) / 2 : z.until };
  g.cancel(f);
  f.ai.state = 'idle'; f.ai.skull = undefined;
}

export function setTrap(g: Game, p: Player, at: V2): void {
  const def = CLASSES[p.cls].skills.q, mine = g.zones.filter((z) => z.kind === 'snare' && z.by === p);
  if (mine.length >= ODYSSEUS.max) endZone(g, g.zones.indexOf(mine[0]));
  addZone(g, 'snare', at.x, at.z, (def.shape as { r: number }).r, def.dur!, p);
}
/** quái trói được: đứng trên đất, đụng được */
const grounded = (g: Game, f: Foe) => !f.dead && f.kind !== 'moth' && !f.held && !f.immune && !f.ai.ward && f.spawn <= g.now && !(f.leap && f.leap.up > 0 && g.now < f.leap.t1);
/** có quái giẫm vào thì sập; trả true */
export function trip(g: Game, z: Zone): boolean {
  if (![...g.foes.values()].some((f) => grounded(g, f) && Math.hypot(f.x - z.x, f.z - z.z) <= ODYSSEUS.trip)) return false;
  const dmg = CLASSES.odysseus.skills.q.dmg, knot = g.nextId(), tied: Foe[] = [];
  for (const f of g.foes.values()) {
    if (!grounded(g, f) || Math.hypot(f.x - z.x, f.z - z.z) > z.r + f.r) continue;
    if (g.foeMass(f) >= 30) addStagger(g, f, ODYSSEUS.boss);
    else {
      f.snare = g.now + (g.foeElite(f) ? ODYSSEUS.elite : ODYSSEUS.hold);
      const by = z.by?.id ?? 0;
      // trói sau đòn của bẫy, để chính nó không kích dây vừa tạo
      g.later(0, () => { if (!f.dead) { f.bound = f.snare; f.boundBy = by; f.knot = knot; tied.push(f); } });
      // đang lao sát đất thì đứng khựng lại
      if (f.leap && g.now < f.leap.t1) { g.cancel(f); f.ai.state = 'idle'; f.leap = undefined; }
    }
    hurtFoe(g, f, { by: z.by, dmg });
  }
  // chạy sau các lượt trói ở trên; tinh nhuệ trói ngắn hơn nên mỗi hạn một tin
  g.later(0, () => { for (const until of new Set(tied.map((f) => f.bound!))) g.ev({ k: 'bound', knot, ids: tied.filter((f) => f.bound === until).map((f) => f.id), until, rope: true }); });
  return true;
}
/** ngựa gỗ hết giờ thì nổ thành nón phía trước */
export function burst(g: Game, z: Zone): void {
  const def = CLASSES.odysseus.skills.r, shape = ODYSSEUS.cone, at = { x: z.x, z: z.z }, yaw = z.yaw ?? 0;
  g.ev({ k: 'boom', x: z.x, z: z.z, r: shape.r, yaw, a: shape.a });
  for (const f of foesIn(g, z.by, shape, z.x, z.z, yaw)) hurtFoe(g, f, { by: z.by, dmg: def.dmg, heavy: true, elem: 'fire', from: at });
  strikeArea(g, shape, z.x, z.z, yaw, z.by, 'fire', { heavy: true, from: at });
  // chỉ đốt vũng dầu nằm trong nón
  for (const o of g.zones.filter((q) => q.kind === 'oil' && inShape(shape, z.x, z.z, yaw, q.x, q.z, q.r))) ignite(g, o.x, o.z, 0, z.by);
}

// ── Circe: hoá lợn ──
export function hex(g: Game, p: Player, at: V2): void {
  const def = CLASSES[p.cls].skills.q, shape = def.shape as { k: 'circle'; r: number };
  for (const f of foesIn(g, p, shape, at.x, at.z, 0)) {
    if (f.dead || f.ai.ward || f.ai.sleep || f.immune || f.held || (f.hen ?? 0) > g.now || f.frozen > g.now || f.spawn > g.now || driven(g, f) || [...g.fakes.values()].includes(f)) continue;
    if (f.kind === 'lurker' && !(p.fx & (PF.VEIL | PF.EYE))) continue;
    if (g.foeMass(f) >= 30) { addStagger(g, f, CIRCE.boss); continue; }
    const drunk = g.zones.some((z) => z.kind === 'wine' && z.by === p && Math.hypot(f.x - z.x, f.z - z.z) <= z.r + f.r);
    f.pig = g.now + (g.foeElite(f) ? CIRCE.elite : def.dur!) + (drunk ? CIRCE.wine : 0); f.pigBy = p.id; f.pigHurt = 0; f.lull = 0; f.lure = undefined;
    g.cancel(f);
    f.ai.state = 'idle';
  }
  hexCrates(g, at, shape.r);
}

export interface PigCrate { obj: number; to: V2 }
/** thùng đang nằm đất thành lợn, tự đi tới phiến đá trống gần nhất trong phòng. Cống (thùng trôi) và Rước Đèn (thùng che bóng) có luật riêng nên không đụng. */
function hexCrates(g: Game, at: V2, r: number): void {
  for (const o of g.objs.values()) {
    if (o.kind !== 'crate' || o.st !== 0 || Math.hypot(o.x - at.x, o.z - at.z) > r + 0.5 || g.pigCrates.some((c) => c.obj === o.id)) continue;
    const room = g.floor.rooms.find((q) => q.id === o.room), kind = room?.puzzle?.kind;
    if (kind === 'sluice' || kind === 'shadow') continue;
    const taken = (x: number, z: number) => [...g.objs.values()].some((q) => q.kind === 'crate' && q.st === 0 && Math.hypot(q.x - x, q.z - z) < 0.6) || g.pigCrates.some((c) => Math.hypot(c.to.x - x, c.to.z - z) < 0.6);
    const plate = [...g.objs.values()].filter((q) => q.kind === 'plate' && q.room === o.room && !taken(q.x, q.z))
      .sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0];
    if (!plate) continue;
    g.pigCrates.push({ obj: o.id, to: { x: plate.x, z: plate.z } });
    g.ev({ k: 'hexbox', obj: o.id, on: true });
  }
}
const OUT = { x: 0, z: 0 };
export function tickPigCrates(g: Game, dt: number): void {
  for (let i = g.pigCrates.length - 1; i >= 0; i--) {
    const c = g.pigCrates[i], o = g.objs.get(c.obj);
    const stop = () => { g.pigCrates.splice(i, 1); g.ev({ k: 'hexbox', obj: c.obj, on: false }); };
    // ai nhặt giữa đường thì thành thùng lại
    if (!o || o.st !== 0) { stop(); continue; }
    const left = Math.hypot(c.to.x - o.x, c.to.z - o.z), step = CIRCE.crate * dt;
    // chính hộp của thùng không được chắn đường nó
    const dir = g.world.suppose([], o.id, () => g.parts.nav.dir(o.x, o.z, c.to.x, c.to.z, OUT));
    if (left <= step) { o.x = c.to.x; o.z = c.to.z; } else { o.x += dir.x * step; o.z += dir.z * step; }
    // không có đường thì đứng yên, thành thùng lại tại chỗ
    const stuck = !dir.x && !dir.z;
    g.setObj(o, 0, 0);
    if (left <= step || stuck) stop();
  }
}

// ── Circe: bầy thú ──
export interface Pet { id: number; by: Player; kind: 0 | 1; x: number; z: number; yaw: number; until: number; next: number; bit: number; realm: number; /** sư tử chưa vồ cú đầu */ fresh?: boolean; /** đang vồ: con nhắm và lúc trúng */ leap?: { id: number; at: number } }
export function herd(g: Game, p: Player): void {
  const def = CLASSES[p.cls].skills.r, big = p.has('herd'), until = g.now + def.dur! + (big ? CIRCE.herd : 0);
  g.pets = g.pets.filter((q) => q.by !== p);
  const kinds: (0 | 1)[] = big ? [0, 0, 0, 1] : [0, 0, 1];
  kinds.forEach((kind, i) => {
    const a = p.m.yaw + (i - (kinds.length - 1) / 2) * 0.9, x = p.m.x + Math.sin(a), z = p.m.z + Math.cos(a);
    const at = g.world.free(x, z, 0.4) ? { x, z } : { x: p.m.x, z: p.m.z };
    g.pets.push({ id: g.nextId(), by: p, kind, ...at, yaw: p.m.yaw, until, next: g.now + 0.4, bit: 0, realm: p.realm, fresh: kind === 1 });
  });
}
export function tickPets(g: Game, dt: number): void {
  for (let i = g.pets.length - 1; i >= 0; i--) {
    const q = g.pets[i], p = q.by;
    if (g.now >= q.until || !p.active || p.realm !== q.realm) { g.pets.splice(i, 1); continue; }
    const room = g.floor.rooms.find((r) => p.m.x >= r.x0 && p.m.x <= r.x1 && p.m.z >= r.z0 && p.m.z <= r.z1);
    if (q.leap) {
      // đang vồ: lao ngang tới con nhắm, hết giờ mới trúng
      const f = g.foes.get(q.leap.id), left = q.leap.at - g.now;
      if (f && !f.dead) {
        const k = Math.min(1, dt / Math.max(dt, left)), gap = Math.max(0, Math.hypot(f.x - q.x, f.z - q.z) - f.r - 0.6), a = yawTo(q.x, q.z, f.x, f.z);
        const m = { x: q.x + Math.sin(a) * gap * k, z: q.z + Math.cos(a) * gap * k, vx: 0, vz: 0 };
        g.world.push(m, 0.35);
        q.x = m.x; q.z = m.z; q.yaw = a;
      }
      if (left > 0) continue;
      q.leap = undefined;
      if (f && !f.dead) { q.next = g.now + CIRCE.lion.cd; q.bit = g.now + 0.25; hurtFoe(g, f, { by: p, dmg: CIRCE.lion.dmg, from: { x: q.x, z: q.z } }); }
      else q.fresh = true;
      continue;
    }
    // thú không đụng quái đang ngủ; lợn và tượng để cuối
    let best: Foe | null = null, bs = Infinity;
    for (const f of g.foes.values()) {
      if (f.dead || f.room !== room?.id || f.ai.ward || f.ai.sleep || (f.lull ?? 0) > g.now || f.immune || f.held || f.spawn > g.now || f.kind === 'lurker' || [...g.fakes.values()].includes(f)) continue;
      const s = Math.hypot(f.x - q.x, f.z - q.z) + ((f.pig ?? 0) > g.now || (f.stone ?? 0) > g.now ? 100 : 0);
      if (s < bs) { bs = s; best = f; }
    }
    const to = best ?? p.m, d = Math.hypot(to.x - q.x, to.z - q.z), reach = best ? 0.9 + best.r : 1.8;
    if (d > reach) {
      const dir = g.parts.nav.dir(q.x, q.z, to.x, to.z, OUT), m = { x: q.x + dir.x * CIRCE.speed * dt, z: q.z + dir.z * CIRCE.speed * dt, vx: 0, vz: 0 };
      g.world.push(m, 0.35);
      q.x = m.x; q.z = m.z;
      if (dir.x || dir.z) q.yaw = Math.atan2(dir.x, dir.z);
    }
    if (best && d <= reach + 0.2 && g.now >= q.next) {
      if (q.fresh) {
        q.fresh = false; q.leap = { id: best.id, at: g.now + CIRCE.pounce }; q.yaw = yawTo(q.x, q.z, best.x, best.z);
        g.ev({ k: 'pounce', x: q.x, z: q.z, tx: best.x, tz: best.z, dur: CIRCE.pounce });
        continue;
      }
      const bite = q.kind ? CIRCE.lion : CIRCE.wolf;
      q.next = g.now + bite.cd; q.bit = g.now + 0.25; q.yaw = yawTo(q.x, q.z, best.x, best.z);
      hurtFoe(g, best, { by: p, dmg: bite.dmg, from: { x: q.x, z: q.z } });
    }
  }
}
export const petSnap = (g: Game, realm: number): SnapPet[] => g.pets.filter((q) => q.realm === realm).map((q) => [q.id, q.kind, q.x, q.z, q.yaw, q.bit > g.now ? 1 : 0]);
