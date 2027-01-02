// Vùng dưới đất: dầu, lửa, suối, mưa tên, sương giá.
import { ATALANTA, MEDUSA, ODYSSEUS, PROPS, STATUS, ZONES } from '../shared/config.ts';
import { burst, lure, trip } from './heroes3.ts';
import type { GameEvent, ZoneKind } from '../shared/types.ts';
import { heal, hurtFoe, hurtPlayer } from './combat.ts';
import type { Game } from './game.ts';
import { explode } from './items.ts';
import type { Player } from './player.ts';

export interface Zone {
  zid: number; kind: ZoneKind; x: number; z: number; r: number; until: number;
  /** null = của quái, hại người */ by: Player | null; next: number; storm: number; /** hồi máu mỗi giây của suối */ heal: number; /** hướng nón của ngựa gỗ */ yaw?: number;
}
export const zoneEvent = (z: Zone): Extract<GameEvent, { k: 'zone' }> => ({ k: 'zone', zid: z.zid, kind: z.kind, x: z.x, z: z.z, r: z.r, until: z.until, ...(z.yaw === undefined ? {} : { yaw: z.yaw }) });

export function addZone(g: Game, kind: ZoneKind, x: number, z: number, r: number, dur: number, by: Player | null, yaw?: number): Zone {
  const zone: Zone = { zid: g.nextId(), kind, x, z, r, until: g.now + dur, by, next: kind === 'snare' ? g.now + ODYSSEUS.arm : g.now, storm: g.now + 2, heal: 0, yaw };
  g.zones.push(zone);
  g.ev(zoneEvent(zone));
  return zone;
}
export function endZone(g: Game, i: number): void {
  g.ev({ k: 'zoneEnd', zid: g.zones[i].zid });
  g.zones.splice(i, 1);
}
/** Lửa chạm vũng dầu thì vũng thành vùng lửa. */
export function ignite(g: Game, x: number, z: number, r: number, by: Player | null): void {
  for (let i = g.zones.length - 1; i >= 0; i--) {
    const o = g.zones[i];
    if (o.kind !== 'oil' || Math.hypot(o.x - x, o.z - z) > o.r + r) continue;
    endZone(g, i);
    addZone(g, 'fire', o.x, o.z, o.r, PROPS.oilDur * (g.anyHas('duoOil') ? 1 : 0.5), o.by ? by ?? o.by : null);
  }
}
/** Mưa tên đuổi dấu Máu đầu: quái mang dấu ngoài vòng, gần tâm nhất, cũng ăn tên. */
function chase(g: Game, z: Zone): void {
  const d = (f: { x: number; z: number }) => Math.hypot(f.x - z.x, f.z - z.z);
  const out = [...g.foes.values()]
    .filter((f) => !f.dead && f.mark > g.now && d(f) > z.r + f.r && f.spawn <= g.now && !f.ai.ward && !f.immune && g.realmOf(f.room) === z.by!.realm)
    .sort((a, b) => d(a) - d(b)).slice(0, ATALANTA.max);
  if (!out.length) return;
  g.ev({ k: 'chase', at: out.map((f) => ({ x: f.x, z: f.z })) });
  for (const f of out) hurtFoe(g, f, { by: z.by, dmg: ATALANTA.dmg });
}
export function tickZones(g: Game): void {
  const now = g.now;
  for (let i = g.zones.length - 1; i >= 0; i--) {
    const z = g.zones[i];
    if (!z) continue; // ignite vừa xoá bớt
    if (now >= z.until) { endZone(g, i); if (z.kind === 'horse') burst(g, z); continue; }
    if (z.kind === 'snare') { if (now >= z.next && trip(g, z)) endZone(g, i); continue; }
    if (z.kind === 'horse' || z.kind === 'apple') { for (const f of g.foes.values()) lure(g, z, f); continue; }
    const storm = z.kind === 'spring' && now >= z.storm && !!z.by?.has('duoStorm');
    if (storm) z.storm = now + 2;
    if (now < z.next && !storm) continue;
    const tick = now >= z.next, def = ZONES[z.kind];
    if (tick) z.next = now + def.tick;
    const inside = (x: number, y: number, pad: number) => Math.hypot(x - z.x, y - z.z) <= z.r + pad;
    for (const f of g.foes.values()) {
      if (f.dead || !inside(f.x, f.z, f.r)) continue;
      const by = z.by;
      if (z.kind === 'wine') {
        f.wet = now + STATUS.wet; f.wetBy = by?.id ?? 0; f.chill = Math.max(f.chill, now + def.tick + 0.1);
      } else if (z.kind === 'spring') {
        f.wet = now + STATUS.wet; f.wetBy = by?.id ?? 0;
        if (storm) hurtFoe(g, f, { by, dmg: 12, elem: 'shock' });
      } else if (z.kind === 'nest') {
        f.chill = Math.max(f.chill, now + def.tick + 0.1); f.venom = now + MEDUSA.venomDur; f.venomBy = by?.id ?? 0;
      } else if (z.kind === 'oil') { f.oiled = now + STATUS.oiled; f.oiledBy = by?.id ?? 0; }
      else if (by && tick) {
        if (z.kind === 'frost') f.chill = now + STATUS.chill;
        hurtFoe(g, f, { by, dmg: def.dmg, elem: z.kind === 'fire' ? 'fire' : undefined });
      }
    }
    if (!tick) continue;
    if (z.kind === 'rain' && z.by) chase(g, z);
    // lửa làm thùng nổ phát nổ
    if (z.kind === 'fire') for (const o of g.objs.values()) if (o.kind === 'barrel' && o.st === 0 && inside(o.x, o.z, 0.4)) explode(g, o, z.by);
    for (const p of g.up()) {
      if (!inside(p.m.x, p.m.z, 0)) continue;
      if (z.by) { if (z.kind === 'spring') heal(g, p, z.heal * def.tick, z.by); continue; }
      if (z.kind === 'oil' || z.kind === 'frost') p.m.slow = Math.max(p.m.slow, def.tick + 0.1);
      if (def.dmg) hurtPlayer(g, p, def.dmg);
    }
  }
}
