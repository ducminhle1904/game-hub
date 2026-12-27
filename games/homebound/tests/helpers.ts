// Đồ dùng chung cho test: phòng không cần mạng, bản đồ phẳng và cách đẩy input.
import { newPlayerId } from '@hub/core/server/player.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import { DT } from '../shared/config.ts';
import { buildMap } from '../shared/map.ts';
import type { Circle, MapData } from '../shared/map.ts';
import type { GameEvent, Input, ServerMsg, Setup } from '../shared/types.ts';
import { World } from '../shared/world.ts';

/** phòng vào thẳng Rêu (trừ khi opts nói khác) */
export function setup(size: number, seed: number, opts: Setup = { skip: true }) {
  const clock = { now: 1 }, room = new Room('TEST', clock, seed, opts), events: GameEvent[] = [], mail: ServerMsg[] = [];
  const players = Array.from({ length: size }, (_, i) => {
    const p = new Player(newPlayerId(), `bạn${i + 1}`, i, false, i ? null : (s) => { const m = JSON.parse(s) as ServerMsg; if (m.t !== 's') mail.push(m); });
    room.join(p);
    return p;
  });
  // không ai nối thật nên đọc sự kiện ngay tại nguồn
  const ev = room.game.ev.bind(room.game);
  room.game.ev = (e) => { events.push(e); ev(e); };
  const tick = () => { clock.now += DT; room.tick(); };
  return { clock, room, game: room.game, players, events, mail, tick };
}

/** đất phẳng, trống: không quái, không mạch, không đá; lõi ở (30, 0), ba phần tàu để xa */
export const flat = (solids: Circle[] = [], over: Partial<MapData> = {}): MapData => ({
  ...buildMap(1), height: () => 0, solids, walls: [], water: null, nests: [], nodes: [], rocks: [], caches: [],
  loads: { core: { x: 30, z: 0 }, nose: { x: -60, z: 0 }, engine: { x: -60, z: 10 }, cell: { x: -60, z: 20 } }, ...over,
});
export const input = (q: number, o: Partial<Input> = {}): Input => ({ q, b: 0, mx: 0, mz: 0, yaw: 0, pit: 0, v: 0, ...o });

/** chạy sec giây, mỗi tick mỗi người đang nối một input */
export function runner(t: ReturnType<typeof setup>) {
  let q = 0;
  return (sec: number, each: (p: Player, k: number) => Partial<Input> = () => ({})) => {
    for (let n = Math.round(sec * 60); n > 0; n--) {
      t.players.forEach((p, k) => { if (!p.awaySince) t.game.input(p, [input(++q, each(p, k))]); });
      t.tick();
    }
  };
}
/** phòng trên đất phẳng */
export function arena(size: number, solids: Circle[] = [], over: Partial<MapData> = {}, opts?: Setup) {
  const t = setup(size, 1, opts);
  t.game.mount(new World(flat(solids, over)));
  for (const p of t.players) t.game.spawn(p);
  return { ...t, run: runner(t) };
}
