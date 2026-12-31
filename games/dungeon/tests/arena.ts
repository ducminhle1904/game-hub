// Phòng thử phẳng chạy bằng quái thật, và một "người né giỏi".
import { DT } from '../shared/config.ts';
import { inShape } from '../shared/shapes.ts';
import type { ClassId, GameEvent } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import { fakeFloor } from './fixture.ts';

export function arena(classes: ClassId[] = ['warrior'], level: 0 | 1 | 2 = 1) {
  const clock = { now: 0 };
  const room = new Room('TEST', (n, seed, size) => fakeFloor(n, seed, size), clock, { level }, { seed: () => 7 });
  const events: GameEvent[] = [];
  const players = classes.map((c, i) => {
    const p = new Player(i + 1, `P${i + 1}`, 0, false, (s) => { const m = JSON.parse(s); if (m.t === 's') events.push(...(m.ev ?? [])); });
    room.join(p);
    room.handle(p, { t: 'cls', c });
    return p;
  });
  room.handle(players[0], { t: 'start' });
  const g = room.game;
  const tick = () => { clock.now += DT; room.tick(); };
  const run = (sec: number, each?: () => void) => { for (let i = 0; i < Math.ceil(sec / DT); i++) { each?.(); tick(); } };
  const place = (p: Player, x: number, z: number) => { p.m = newMove({ x, z }); };
  /** Thấy vòng báo nào trùm lên mình thì bước ra chỗ trống gần nhất. */
  const dodge = (p: Player = players[0]) => {
    const hot = g.teles.filter((t) => t.o.kind !== 'ally' && (t.o.dmg > 0 || t.o.shape.k === 'line'))
      .map((t) => ({ shape: t.o.shape, x: t.o.follow?.m.x ?? t.o.x, z: t.o.follow?.m.z ?? t.o.z, yaw: t.o.yaw ?? 0 }));
    for (const j of g.projs) if (j.foe) hot.push({ shape: { k: 'line', l: 9, w: 0.8 }, x: j.x, z: j.z, yaw: Math.atan2(j.dx, j.dz) });
    const safe = (x: number, z: number) => Math.abs(x) < 19 && Math.abs(z) < 19 && hot.every((h) => !inShape(h.shape, h.x, h.z, h.yaw, x, z, 0.6));
    if (safe(p.m.x, p.m.z)) return;
    for (let d = 0.5; d < 20; d += 0.5) for (let a = 0; a < 6.28; a += 0.3) {
      const x = p.m.x + Math.sin(a) * d, z = p.m.z + Math.cos(a) * d;
      if (safe(x, z)) return place(p, x, z);
    }
  };
  return { room, g, clock, players, events, tick, run, place, dodge };
}
