// Sát thương, hồi máu, trạng thái và phản ứng, đòn báo trước, đạn.
import { CHAPTER_HARD, CLASSES, CRIT, DOWN, HERCULES, ORPHEUS, DUO, GUARD, HEEL_ARC, HEART, HEAVY_STAGGER, INTERP, PERSEUS, CIRCE, LEVEL, MEND_HARD, MOVE, LION, REACTS, RUPTURE, TOSS, SCALE, SLEEP, SMOKE, STAGGER, STATUS, hardOf } from '../shared/config.ts';
import { wardOf } from '../shared/kieu.ts';
import { angDiff, inShape, yawTo } from '../shared/shapes.ts';
import { WHISPER } from '../shared/tricks.ts';
import { fangOf } from './fate.ts';
import type { Elem, ObjDef, ReactKind, Shape, Slot, V2 } from '../shared/types.ts';
import type { Game } from './game.ts';
import { footing } from './foes.ts';
import { dropCarry, girth, leaveIdol, solidTarget, strike } from './items.ts';
import type { Player } from './player.ts';
import type { Foe, Hit, TeleOpts } from './sim.ts';

export interface Proj {
  pid: number; by: Player | null; foe: Foe | null;
  x: number; z: number; dx: number; dz: number; speed: number; left: number;
  dmg: number; elem?: Elem; /** xuyên thêm mỗi con thì đau thêm ngần này phần */ ramp?: number; /** nốt nhạc còn nảy được mấy lần */ hops?: number; /** tia sáng hồi máu: tỉ lệ hồi máu */ mend: number; pierce: number; hit: Set<number>;
  /** chỗ bắn ra, để xét khiên */ from: V2;
  /** tên: đòn xuyên; nốt nhạc: đòn âm */ sharp?: boolean; sound?: boolean;
  /** vùng đã bay qua và mang theo: id người đặt vùng */ infused?: Partial<Record<'fire' | 'water' | 'oil', number>>;
}
export interface Tele { tid: number; o: TeleOpts; t1: number }

/** choáng, băng, gục: không ra đòn được */
const helpless = (f: Foe, now: number) => f.dead || f.stun > now || f.frozen > now || f.groggy > now || (f.lull ?? 0) > now || (f.pig ?? 0) > now || (f.hen ?? 0) > now;

export function hurtFoe(g: Game, f: Foe, h: Hit): number {
  // phòng chưa vào, hoặc lính canh của câu đố: không đụng được
  if (f.dead || f.ai.ward) return 0;
  const now = g.now, by = h.by, byId = by?.id ?? 0;
  const front = !!h.from && Math.abs(angDiff(yawTo(f.x, f.z, h.from.x, h.from.z), f.yaw)) < 1.2;
  const shell = !!f.shell && !!h.from && Math.abs(angDiff(yawTo(f.x, f.z, h.from.x, h.from.z), f.yaw)) < f.shell;
  if (f.immune || shell || (f.block && front && !h.heavy)) {
    g.ev({ k: 'hit', id: f.id, dmg: 0, by: byId, x: f.x, z: f.z, blocked: true, heavy: h.heavy, el: h.elem });
    return 0;
  }
  if (by && by.lionUntil > now && !h.chained) h = { ...h, heavy: true };
  // hoá đá trước đòn này: chết thì để lại tượng
  const stone = (f.stone ?? 0) > now && f.frozen > now;
  // đòn nào cũng đánh thức quái đang ngủ vì sông Lethe
  const lulled = (f.lull ?? 0) > now;
  if (lulled) f.lull = 0;
  const boss = g.foeMass(f) >= 30, pigged = (f.pig ?? 0) > now;
  let dmg = h.dmg, stagger = h.heavy ? h.stagger ?? HEAVY_STAGGER : 0;
  if (by?.has('might')) dmg *= 1.15;
  if (by?.has(WHISPER.boon)) dmg *= WHISPER.dmg;
  if (by) dmg *= fangOf(g.fate, g.chapter);
  if (h.heavy && by?.has('breaker')) { dmg *= 1.35; stagger *= 1.35; }
  // đánh kẻ đang ngủ
  if (f.ai.sleep) dmg *= SLEEP.mul;
  // phản ứng được gọi sau khi trừ máu của đòn chính
  const reacts: [ReactKind, number][] = [];
  let crit = false;
  if (!h.chained) {
    const bound = (f.bound ?? 0) > now;
    if (h.sound && (bound || f.frozen > now)) {
      reacts.push(['resonate', f.frozen > now ? f.frozenBy : f.boundBy ?? 0]);
      f.frozen = f.stone = 0; unbind(f, now);
    } else if (bound && (h.elem === 'shock' || h.pierce)) reacts.push(['wire', f.boundBy ?? 0]);
    // nọc vừa lan tới trong chính tick này thì đòn đó chưa được nổ nó
    if ((f.venom ?? 0) > now && (h.elem === 'fire' || h.heavy || h.pierce) && now >= (f.ai.ruptAt ?? 0) && f.ai.spread !== now) {
      f.venom = 0; f.ai.ruptAt = now + RUPTURE.gap;
      reacts.push(['rupture', f.venomBy ?? 0]);
    }
    if ((f.tossed ?? 0) > now && (h.heavy || h.pierce)) {
      // rơi ngay xuống: bỏ cú bay và choáng của nó, choáng của Đập Rơi tính lại
      f.tossed = 0; f.leap = undefined; f.stun = 0; f.ai.slam = now;
      reacts.push(['slam', f.tossedBy ?? 0]);
    }
    if (h.heavy && f.frozen > now) { f.frozen = 0; reacts.push(['shatter', f.frozenBy]); }
    if (h.heavy && (f.mark > now || lulled || pigged)) {
      const setter = f.mark > now ? f.markBy : lulled ? f.lullBy ?? 0 : f.pigBy ?? 0;
      f.mark = 0; f.pig = 0; crit = true; stagger = 0;
      dmg *= CRIT.mul * (by && setter && setter !== byId ? DUO : 1);
      reacts.push(['crit', setter]);
    }
    if (h.elem === 'fire') {
      if (f.oiled > now) { f.oiled = 0; reacts.push(['blaze', f.oiledBy]); }
      f.burn = now + STATUS.burn; f.burnBy = byId;
    } else if (h.elem === 'ice') {
      if (f.wet > now) { f.wet = 0; reacts.push(['freeze', f.wetBy]); }
      else f.chill = now + STATUS.chill;
    } else if (h.elem === 'shock' && f.wet > now) reacts.push(['conduct', f.wetBy]);
  }
  if (f.groggy > now) dmg *= STAGGER.more;
  if (f.frail) dmg *= f.frail;
  if ((f.hen ?? 0) > now) dmg *= SMOKE.foe.mul;
  if (f.back && h.from && Math.abs(angDiff(yawTo(f.x, f.z, h.from.x, h.from.z), f.yaw)) > Math.PI / 2) dmg *= f.back;
  // mức khó áp vào sát thương nhận để quái không cần biết mức khó
  dmg /= LEVEL.hp[g.level] * hardOf('hp', g.chapter, g.level, g.size) * ((g.level === 2 && CHAPTER_HARD[g.chapter].floor?.[g.n - 1]) || 1);
  // trùm quỵ chứ không chết (cọp): giữ lại đúng 1 máu, bộ phận của nó lo tiếp
  const lost = Math.min(f.hp, dmg);
  f.hp = f.ai.kneel ? Math.max(1, f.hp - dmg) : f.hp - dmg;
  if (by) by.stats.dmg += lost;
  // lợn mất nhiều máu thì đau quá trở lại nguyên hình
  if (pigged && (f.pig ?? 0) > now && (f.pigHurt = (f.pigHurt ?? 0) + lost) >= CIRCE.heal * f.mhp) f.pig = 0;
  if (h.push && !boss) { const v = h.push.v / g.foeMass(f); f.kx += h.push.x * v; f.kz += h.push.z * v; }
  if (h.stun && !boss) { f.stun = Math.max(f.stun, now + h.stun / Math.max(1, g.foeMass(f))); g.cancel(f); }
  const kill = f.hp <= 0;
  g.ev({ k: 'hit', id: f.id, dmg: Math.round(dmg), by: byId, x: f.x, z: f.z, crit: crit || undefined, heavy: h.heavy, kill: kill || undefined, el: h.elem });
  if (kill) die(g, f, by, stone || !!h.petrify);
  else addStagger(g, f, stagger);
  for (const [kind, setter] of reacts) react(g, f, kind, by, setter);
  return lost;
}

function die(g: Game, f: Foe, by: Player | null, stone: boolean): void {
  f.hp = 0; f.dead = true;
  g.cancel(f);
  if (stone) leaveIdol(g, f);
  if (by) {
    by.stats.kills++;
    if (by.has('leech')) heal(g, by, 4, by);
  }
  if (g.rand() < HEART.chance) g.addObj({ kind: 'heart', x: f.x, z: f.z, r: 0, st: 0, v: 0, room: f.room });
}

export function addStagger(g: Game, f: Foe, n: number): void {
  if (n <= 0 || f.dead || !g.foeElite(f) || f.groggy > g.now) return;
  f.stagger = Math.min(100, f.stagger + n);
  if (f.stagger < 100) return;
  f.stagger = 0; f.groggy = g.now + STAGGER.groggy;
  g.cancel(f);
  g.ev({ k: 'stagger', id: f.id, dur: STAGGER.groggy });
}

/** quái do bộ phận của tầng lái: đứng ngoài mọi trò dụ, biến hình và hất tung. Hai con của Hang Cáo thì không: bị khói hoá gà được thì cũng hoá lợn được. */
export const driven = (g: Game, f: Foe): boolean => !!f.ai.hold || (g.parts.brains.has(f.kind) && f.kind !== 'vixen' && f.kind !== 'singer');

/** Gỡ trói, cả dây bẫy đang giữ chân. */
function unbind(f: Foe, now: number): void {
  f.bound = 0;
  if ((f.snare ?? 0) > now) f.snare = 0;
}

/** Hất tung: bay lên rồi rơi đúng chỗ cũ, trong lúc bay không ra đòn. Quái quá nặng chỉ cộng choáng. Gây sát thương xong mới gọi. */
export function toss(g: Game, f: Foe, by: Player, dur: number): void {
  const now = g.now;
  // vừa bị đập rơi bởi chính đòn này, hay đang giữa cú nhảy của riêng nó thì thôi
  if (f.dead || f.ai.slam === now || f.ai.ward || f.ai.sleep || f.immune || f.held || f.spawn > now || (f.leap && now < f.leap.t1)) return;
  if (g.foeMass(f) >= TOSS.heavy) return addStagger(g, f, TOSS.stagger);
  if (driven(g, f) || [...g.fakes.values()].includes(f)) return;
  if (g.foeElite(f)) dur /= 2;
  g.cancel(f);
  f.ai.state = 'idle'; f.ai.skull = undefined; f.kx = f.kz = 0;
  f.stun = Math.max(f.stun, now + dur);
  f.tossed = now + dur; f.tossedBy = by.id;
  f.leap = { fx: f.x, fz: f.z, x: f.x, z: f.z, t0: now, t1: now + dur, up: TOSS.up };
  g.ev({ k: 'leap', id: f.id, tid: 0, toss: true, ...f.leap });
}

/** Trạng thái đã được gỡ ở hurtFoe; đây là phần hậu quả. */
export function react(g: Game, f: Foe, kind: ReactKind, by: Player | null, setter: number): void {
  const now = g.now, def = REACTS[kind], duo = !!by && !!setter && setter !== by.id, mul = duo ? DUO : 1;
  const within = (r: number) => [...g.foes.values()].filter((o) => !o.dead && Math.hypot(o.x - f.x, o.z - f.z) <= r + o.r);
  // dây thì đi theo mã sợi, không theo bán kính
  const tied = kind === 'wire' ? [...g.foes.values()].filter((o) => !o.dead && o.knot === f.knot && (o.bound ?? 0) > now) : [];
  const spread = kind === 'wire' ? tied : kind === 'resonate' || kind === 'rupture' ? within(def.r) : [];
  const to = spread.filter((o) => o !== f && !o.ai.ward).map((o) => ({ x: o.x, z: o.z }));
  g.ev({ k: 'react', id: f.id, kind, x: f.x, z: f.z, duo, by: by?.id ?? 0, to: to.length ? to : undefined });
  if (by) by.stats.combos++;
  addStagger(g, f, def.stagger * mul);
  const area = (r: number, fn: (o: Foe) => void) => within(r).forEach(fn);
  switch (kind) {
    case 'freeze': {
      if (g.foeMass(f) >= 30) { f.chill = now + STATUS.chill; break; }
      f.frozen = now + STATUS.frozen + (by?.has('deepfreeze') ? 1 : 0); f.frozenBy = by?.id ?? 0;
      g.cancel(f);
      break;
    }
    case 'shatter': {
      const r = def.r * (g.anyHas('duoHammer') ? 2 : 1);
      area(r, (o) => { hurtFoe(g, o, { by, dmg: def.dmg * mul, chained: true }); });
      break;
    }
    case 'blaze': area(def.r, (o) => {
      o.burn = now + STATUS.burn; o.burnBy = by?.id ?? 0;
      hurtFoe(g, o, { by, dmg: def.dmg * mul, elem: 'fire', chained: true });
    }); break;
    case 'conduct': area(def.r, (o) => {
      if (o !== f && o.wet <= now) return;
      o.wet = 0;
      hurtFoe(g, o, { by, dmg: def.dmg * mul, elem: 'shock', stun: def.stun, chained: true });
    }); break;
    case 'rupture': area(def.r, (o) => {
      if (o !== f && !o.ai.ward && !o.immune) { o.venom = now + RUPTURE.venom; o.venomBy = by?.id ?? 0; o.ai.spread = now; }
      hurtFoe(g, o, { by, dmg: def.dmg * mul, chained: true });
    }); break;
    case 'resonate': area(def.r, (o) => { hurtFoe(g, o, { by, dmg: def.dmg * mul, chained: true }); }); break;
    case 'wire': for (const o of tied) { unbind(o, now); hurtFoe(g, o, { by, dmg: def.dmg * mul, chained: true }); } if (f.dead) unbind(f, now); break;
    case 'slam': area(def.r, (o) => { hurtFoe(g, o, { by, dmg: def.dmg * mul, stun: def.stun, chained: true }); }); break;
    case 'crit': {
      if (by) heal(g, by, CRIT.heal, by);
      const owner = g.player(setter);
      if (owner?.has('duoHunt')) for (const p of g.up()) heal(g, p, 8, owner);
      break;
    }
  }
}

export function heal(g: Game, p: Player, n: number, by: Player | null = null): number {
  if (p.life !== 'up') return 0;
  const got = Math.min(n, p.mhp - p.hp);
  if (got <= 0) return 0;
  p.hp += got;
  if (by) by.stats.heal += got;
  g.ev({ k: 'heal', id: p.id, n: Math.round(got), by: by?.id ?? 0 });
  return got;
}

export interface HurtOpts { from?: V2; foe?: Foe; stun?: number; push?: number; pure?: boolean; /** không nhân theo mức khó */ raw?: boolean }

/** p đang đứng dưới vòm Gánh Trời của ai đó (xét chỗ đứng lúc này). */
export const domed = (g: Game, p: Player): boolean => g.up().some((q) => !!q.dome && q.dome.until > g.now && q.active && q.dome.realm === p.realm && q.realm === p.realm && Math.hypot(p.m.x - q.m.x, p.m.z - q.m.z) <= DOME_R);
const DOME_R = (CLASSES.heracles.skills.r.shape as { r: number }).r;

/** Khiên của p có đỡ được đòn đến từ điểm này không. */
const facing = (p: Player, from: V2) => Math.abs(angDiff(yawTo(p.m.x, p.m.z, from.x, from.z), p.m.yaw)) <= GUARD.arc / 2;
const shields = (p: Player, from: V2) => p.blocking && facing(p, from);

export function hurtPlayer(g: Game, p: Player, dmg: number, o: HurtOpts = {}): number {
  if (!p.active || (!o.pure && g.now < p.invulnUntil)) return 0;
  if (domed(g, p)) {
    g.ev({ k: 'hurt', id: p.id, dmg: 0, x: p.m.x, z: p.m.z, fx: o.from?.x, fz: o.from?.z, blocked: true });
    return 0;
  }
  if (!o.raw) dmg *= LEVEL.dmg[g.level] * SCALE.dmg[g.size - 1];
  if (g.kieu && !o.pure) dmg *= wardOf(g.kieu, p.m);
  const heel = CLASSES[p.cls].heel;
  if (heel && !o.pure && o.from && Math.abs(angDiff(yawTo(p.m.x, p.m.z, o.from.x, o.from.z), p.m.yaw)) > HEEL_ARC) dmg *= heel;
  // da sư tử: đỡ phần lớn sát thương, không choáng không đẩy
  const lion = p.lionUntil > g.now && !o.pure;
  if (lion) dmg *= HERCULES.lion;
  // gương: đòn đánh gần từ phía trước giảm nửa, kẻ đánh choáng
  const parry = !o.pure && !!o.foe && !!o.from && p.mirrorUntil > g.now && facing(p, o.from) && Math.hypot(o.foe.x - p.m.x, o.foe.z - p.m.z) <= PERSEUS.reach + o.foe.r;
  if (parry) {
    const f = o.foe!;
    dmg *= PERSEUS.cut;
    if (g.foeMass(f) >= 30) addStagger(g, f, PERSEUS.boss);
    else { f.stun = Math.max(f.stun, g.now + PERSEUS.stun); g.cancel(f); }
  }
  const blocked = !o.pure && !!o.from && shields(p, o.from);
  if (blocked) {
    p.charge = Math.min(GUARD.charge, p.charge + dmg);
    p.guard -= dmg * GUARD.cut * GUARD.cost * (p.has('wall') ? 0.6 : 1);
    if (p.guard <= 0) { p.guard = 0; p.blocking = false; p.brokenUntil = g.now + GUARD.broken; }
    dmg *= 1 - GUARD.cut;
    if (p.has('wall') && g.now >= p.waveAt) {
      p.waveAt = g.now + 1;
      for (const f of g.foes.values()) {
        const dx = f.x - p.m.x, dz = f.z - p.m.z, d = Math.hypot(dx, dz) || 1;
        if (d <= 3 + f.r) hurtFoe(g, f, { by: p, dmg: 10, chained: true, push: { x: dx / d, z: dz / d, v: 9 } });
      }
    }
  } else if (!o.pure && !lion && !parry) {
    if (o.stun) p.m.stun = Math.max(p.m.stun, o.stun);
    if (o.push && o.from) {
      const dx = p.m.x - o.from.x, dz = p.m.z - o.from.z, d = Math.hypot(dx, dz) || 1;
      p.m.kx += (dx / d) * o.push; p.m.kz += (dz / d) * o.push;
    }
  }
  const soak = Math.min(p.sh, dmg);
  p.sh -= soak;
  const lost = Math.min(p.hp, dmg - soak);
  p.hp -= lost; p.stats.taken += lost;
  g.ev({ k: 'hurt', id: p.id, dmg: Math.round(lost), x: p.m.x, z: p.m.z, fx: o.from?.x, fz: o.from?.z, blocked: blocked || undefined });
  // máu lẻ dưới nửa điểm hiện là 0 nên coi là gục
  if (p.hp < 0.5) {
    p.hp = 0;
    if (g.fell(p)) return lost;
    p.life = 'down'; p.m.hen = 0; p.hiddenUntil = p.mirrorUntil = p.skyUntil = 0; p.tie = 0; p.blocking = false; p.sh = 0; p.revive = 0; p.charge = 0;
    p.downUntil = g.now + DOWN.bleed; p.stats.downs++;
    dropCarry(g, p);
    g.ev({ k: 'down', id: p.id });
  } else if (p.has('lion') && p.hp < p.mhp * LION.under && g.now >= p.lionAt) { p.lionUntil = g.now + LION.dur; p.lionAt = g.now + LION.cd; }
  return lost;
}

// ── Đòn báo trước ──
export function tele(g: Game, o: TeleOpts): number {
  const tid = g.nextId(), t1 = g.now + o.delay;
  g.teles.push({ tid, o, t1 });
  g.ev({ k: 'tele', tid, kind: o.kind, shape: o.shape, x: o.x, z: o.z, yaw: o.yaw ?? 0, t0: g.now, t1, follow: o.follow?.id });
  return tid;
}
export function cancel(g: Game, f: Foe): void {
  // đang giữa cú nhảy thì rơi xuống ngay, không kẹt trong cột hay treo trên không
  // cú bị hất tung không phải của nó: ngắt đòn không làm nó rơi
  if (f.leap && g.now < f.leap.t1 && !((f.tossed ?? 0) > g.now)) {
    const at = footing(g, f, f.x, f.z, { x: f.leap.fx, z: f.leap.fz });
    f.x = at.x; f.z = at.z; f.leap = undefined;
  }
  for (let i = g.teles.length - 1; i >= 0; i--) if (g.teles[i].o.foe === f) {
    g.ev({ k: 'teleEnd', tid: g.teles[i].tid, hit: false });
    g.teles.splice(i, 1);
  }
}
export function tickTeles(g: Game): void {
  for (let i = 0; i < g.teles.length; i++) {
    const { tid, o, t1 } = g.teles[i];
    const broken = o.foe && helpless(o.foe, g.now);
    if (!broken && g.now < t1) continue;
    g.teles.splice(i--, 1);
    g.ev({ k: 'teleEnd', tid, hit: !broken });
    if (broken) continue;
    const x = o.follow ? o.follow.m.x : o.x, z = o.follow ? o.follow.m.z : o.z;
    const hit = g.up().filter((p) => inShape(o.shape, x, z, o.yaw ?? 0, p.m.x, p.m.z, MOVE.radius));
    if (o.kind !== 'ally' && o.dmg > 0) {
      const share = o.kind === 'stack' ? o.dmg / Math.max(1, hit.length) : o.dmg;
      // vòng chụm đánh từ trên xuống nên khiên không đỡ
      const from = o.kind === 'stack' ? undefined : o.foe ?? { x, z };
      for (const p of hit) hurtPlayer(g, p, share, { from, foe: o.foe, stun: o.stun, push: o.push });
    }
    o.then?.(hit);
  }
}

// ── Đạn ──
/** đạn của người chơi có thể trúng những món này */
const STRIKABLE: ReadonlySet<ObjDef['kind']> = new Set(['lever', 'brazier', 'barrel', 'crack', 'coffin', 'candle', 'pylon', 'valve', 'tree', 'ball', 'censer', 'turn']);

/** khoảng cách dọc theo đoạn bay tới chỗ chạm vòng (x,z,r), -1 = trượt */
function along(q: Proj, len: number, x: number, z: number, r: number): number {
  const t = Math.min(len, Math.max(0, (x - q.x) * q.dx + (z - q.z) * q.dz));
  return Math.hypot(q.x + q.dx * t - x, q.z + q.dz * t - z) <= r ? t : -1;
}

export function tickProjs(g: Game, dt: number): void {
  for (let i = 0; i < g.projs.length; i++) {
    const q = g.projs[i];
    const full = Math.min(q.left, q.speed * dt), wall = g.world.ray(q.x, q.z, q.dx, q.dz, full);
    let len = wall, end = false, hit = false;
    if (q.foe) {
      let best: Player | null = null;
      for (const p of g.players()) {
        if (!p.active) continue;
        const t = along(q, len, p.m.x, p.m.z, MOVE.radius + 0.2);
        if (t >= 0) { len = t; best = p; }
      }
      if (best) {
        // người giơ khiên đứng ngay trước mặt thì đỡ thay
        const v: Player = best, cover = g.up().find((w) => w !== v && shields(w, q.from)
          && Math.hypot(v.m.x - w.m.x, v.m.z - w.m.z) <= GUARD.cover
          && (v.m.x - w.m.x) * Math.sin(w.m.yaw) + (v.m.z - w.m.z) * Math.cos(w.m.yaw) < 0);
        const w = cover ?? v;
        if (w.mirrorUntil > g.now && facing(w, q.from)) reflect(g, q, w);
        else hurtPlayer(g, w, q.dmg, { from: q.from, foe: q.foe });
        end = hit = true;
      }
    } else {
      const lag = g.lag(q.by);
      let target: Foe | null = null;
      for (const f of g.foes.values()) {
        // air: cọp trả ơn và hồn cọp, đạn bay xuyên
        if (f.dead || f.ai.air || q.hit.has(f.id)) continue;
        const past = g.past(f, g.now - lag);
        let t = along(q, len, past.x, past.z, f.r + 0.25);
        const t2 = along(q, len, f.x, f.z, f.r + 0.25);
        if (t2 >= 0 && (t < 0 || t2 < t)) t = t2;
        if (t >= 0) { len = t; target = f; }
      }
      // món đồ có hộp va chạm riêng nên tia dừng trước tâm món một chút
      const slack = wall < full ? wall + 0.8 : len;
      let obj: ObjDef | null = null, at = target ? len : Infinity;
      for (const o of g.objs.values()) {
        if (!(STRIKABLE.has(o.kind) || (o.kind === 'mirror' && !!q.by && !!CLASSES[q.by.cls].turnMirror) || (o.kind === 'lantern' && q.elem === 'fire' && g.lamp?.r === 0)) || !solidTarget(o)) continue;
        const t = along(q, slack, o.x, o.z, girth(o, 0.65));
        if (t >= 0 && t < at) { at = t; obj = o; }
      }
      // bay qua vùng của phe người chơi thì mang theo vùng đó, mỗi loại một lần
      if (q.by) for (const z of g.zones) {
        const what = z.kind === 'fire' ? 'fire' : z.kind === 'oil' ? 'oil' : z.kind === 'spring' || z.kind === 'wine' ? 'water' : null;
        if (!what || !z.by || q.infused?.[what] !== undefined || along(q, len, z.x, z.z, z.r) < 0 || (what === 'fire' && q.elem)) continue;
        (q.infused ??= {})[what] = z.by.id;
        if (what === 'fire') q.elem = 'fire';
        g.ev({ k: 'infuse', pid: q.pid, what });
      }
      if (obj) { strike(g, obj, q.by, q.elem, { from: q.from, yaw: Math.atan2(q.dx, q.dz) }); len = Math.min(at, len); end = hit = true; }
      else if (target) {
        q.hit.add(target.id);
        // ướt, dầu dính trước để đòn này kích được phản ứng
        const { water, oil } = q.infused ?? {};
        if (water !== undefined && !target.ai.ward) { target.wet = g.now + STATUS.wet; target.wetBy = water; }
        if (oil !== undefined && !target.ai.ward) { target.oiled = g.now + STATUS.oiled; target.oiledBy = oil; }
        const done = hurtFoe(g, target, { by: q.by, dmg: q.dmg * (1 + (q.ramp ?? 0) * (q.hit.size - 1)), elem: q.elem, from: q.from, pierce: q.sharp, sound: q.sound });
        if (q.mend && done > 0 && q.by) mendWeakest(g, q.by, q.dmg * q.mend);
        hit = true;
        if (q.pierce-- <= 0) end = true;
        if (q.hops) bounce(g, q, target);
      }
      if (q.elem === 'fire') g.ignite(q.x + q.dx * len, q.z + q.dz * len, 0.3, q.by);
    }
    q.x += q.dx * len; q.z += q.dz * len; q.left -= full;
    if (!end && (wall < full || q.left <= 1e-6)) end = true;
    if (end) { g.projs.splice(i--, 1); g.ev({ k: 'projEnd', pid: q.pid, x: q.x, z: q.z, hit }); }
  }
}

/** Gương của Perseus: đạn quay ngược về kẻ bắn, thành đạn của người giơ gương. */
function reflect(g: Game, q: Proj, p: Player): void {
  const f = q.foe!, x = p.m.x, z = p.m.z, yaw = yawTo(x, z, f.dead ? q.from.x : f.x, f.dead ? q.from.z : f.z), pid = g.nextId(), range = 20, speed = q.speed;
  g.projs.push({ pid, by: p, foe: null, x, z, dx: Math.sin(yaw), dz: Math.cos(yaw), speed, left: range, dmg: q.dmg * (p.has('aegis') ? PERSEUS.aegis : PERSEUS.reflect), mend: 0, pierce: 0, hit: new Set(), from: { x, z } });
  g.ev({ k: 'proj', pid, by: p.id, q: -1, look: 'bolt', x, z, yaw, speed, range });
}

/** Nốt nhạc nảy sang con gần nhất nhìn thấy được. */
function bounce(g: Game, q: Proj, from: Foe): void {
  let best: Foe | null = null, bd = ORPHEUS.bounce;
  for (const f of g.foes.values()) {
    const d = Math.hypot(f.x - from.x, f.z - from.z);
    if (!f.dead && !f.ai.ward && !q.hit.has(f.id) && d <= bd && d > 1e-3 && g.world.los(from, f)) { best = f; bd = d; }
  }
  if (!best) return;
  const pid = g.nextId(), yaw = yawTo(from.x, from.z, best.x, best.z), x = from.x, z = from.z, range = ORPHEUS.bounce + 1;
  g.projs.push({ ...q, pid, x, z, dx: Math.sin(yaw), dz: Math.cos(yaw), left: range, hops: q.hops! - 1, pierce: 0, hit: new Set(q.hit), from: { x, z } });
  // q = -1: máy người bắn chưa đoán viên này nên phải vẽ
  g.ev({ k: 'proj', pid, by: q.by!.id, q: -1, look: 'note', x, z, yaw, speed: q.speed, range });
}
/** lượng máu một chiêu của Asclepius hồi được ở lượt này */
export const mendOf = (g: Game, s: Slot, n: number): number => (g.level === 2 && g.size > 1 ? n * (s === 'a' ? MEND_HARD.a : MEND_HARD.rest) : n);
function mendWeakest(g: Game, by: Player, n: number): void {
  let best: Player | null = null;
  for (const p of g.up()) {
    if (Math.hypot(p.m.x - by.m.x, p.m.z - by.m.z) > 12) continue;
    if (!best || p.hp / p.mhp < best.hp / best.mhp) best = p;
  }
  if (best) heal(g, best, mendOf(g, 'a', n), by);
}

/** Quái trong vùng, xét cả vị trí lùi theo độ trễ của người đánh. */
export function foesIn(g: Game, by: Player | null, shape: Shape, x: number, z: number, yaw: number): Foe[] {
  const out: Foe[] = [], t = g.now - g.lag(by);
  for (const f of g.foes.values()) {
    if (f.dead) continue;
    const past = g.past(f, t);
    if (inShape(shape, x, z, yaw, past.x, past.z, f.r) || inShape(shape, x, z, yaw, f.x, f.z, f.r)) out.push(f);
  }
  return out;
}
export const INTERP_MAX = 0.25;
export const lagOf = (p: Player | null) => (p ? Math.min(INTERP_MAX, p.ping / 2000 + INTERP) : 0);
