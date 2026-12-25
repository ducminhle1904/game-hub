// Map thử nhỏ và khung chạy phòng không cần mạng.
import { MapKit } from '../shared/mapkit.ts';
import { DT } from '../shared/config.ts';
import type { Env, GameEvent, MapData, RoomSettings, ServerMsg } from '../shared/types.ts';
import { newPlayerId } from '@hub/core/server/player.ts';
import { Room } from '../server/room.ts';
import { Player } from '../server/player.ts';
import type { MapProvider } from '../server/game.ts';

export const CHAIR = 'dun/chair', CRATE = 'med/crate_A_big', BARREL = 'dun/barrel_small';
export function fixture(seed: number): MapData {
  const k = new MapKit('fix', 'Thử', '', seed, { w: 40, d: 40 }, {} as Env);
  k.put(CHAIR, 0, 0, 0, { prop: true });                    // 0
  k.put(CRATE, 4, 0, 0, { prop: true, fragile: true });     // 1
  k.put(BARREL, -6, 0, 0, { explosive: true });             // 2
  k.put(BARREL, -8, 0, 0, { explosive: true });             // 3
  k.put(CHAIR, 8, 8, 0, { prop: true });                    // 4
  k.block({ x: 0, z: -10, w: 12, h: 4, d: 0.5, color: 0 }); // tường
  k.block({ x: 12, z: -3, w: 3, h: 0.4, d: 3, color: 0 });  // bậc
  k.block({ x: 12, z: 6, w: 3, h: 2, d: 4, color: 0, shape: 'ramp' });
  k.door('proto/Door_A', 0, 10);
  k.hunterSpawn([-15, -15], [-13, -15]);
  k.propSpawn([15, 15], [13, 15], [11, 15], [9, 15]);
  k.pickup([15, -15]);
  return k.build();
}
export const maps: MapProvider = { ids: ['fix'], build: (_, seed) => fixture(seed) };

export function setup(humans = 2, settings: Partial<RoomSettings> = {}) {
  const clock = { now: 0 };
  const room = new Room('TEST', maps, clock, { map: 'fix', fill: 0, hideTime: 3, huntTime: 20, ...settings });
  const events: GameEvent[] = [];
  const players = Array.from({ length: humans }, (_, i) => {
    const p = new Player(newPlayerId(), 'P' + i, 0, false, i ? () => {} : (s) => {
      const m = JSON.parse(s) as ServerMsg;
      if (m.t === 'ev') events.push(...m.l);
    });
    room.join(p);
    return p;
  });
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec / DT); i++) { clock.now += DT; room.tick(); } };
  return { room, game: room.game, clock, players, events, run };
}
/** Vào giai đoạn săn: players[0] là thợ săn, còn lại là prop. */
export function hunt(humans = 3, settings: Partial<RoomSettings> = {}) {
  const t = setup(humans, settings);
  t.room.start();
  t.players.forEach((p, i) => { p.team = i ? 'prop' : 'hunter'; t.game.spawn(p, i); });
  t.run(3.1);
  return t;
}
export const put = (p: Player, x: number, z: number, y = 0) => { Object.assign(p.m, { x, y, z, vx: 0, vy: 0, vz: 0 }); p.history = []; };
