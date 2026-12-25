// Định nghĩa game Prop Hunt cho server chung của @hub/core.
import { fileURLToPath } from 'node:url';
import { startHost } from '@hub/core/server/host.ts';
import type { GameDef } from '@hub/core/server/host.ts';
import { DT } from '../shared/config.ts';
import type { MapProvider } from './game.ts';
import { Player } from './player.ts';
import { Room } from './room.ts';
import { parseGame } from './protocol.ts';

const DIST = fileURLToPath(new URL('../../../dist', import.meta.url));

/** Đọc MAPS lười: map lỗi/chưa có thì server vẫn chạy. */
export async function loadMaps(): Promise<MapProvider> {
  try {
    const m = await import('../shared/maps/index.ts');
    return { ids: m.MAPS.map((x) => x.id), build: m.buildMap };
  } catch (e) {
    console.error('Không tải được map:', (e as Error).message);
    return { ids: [], build: () => { throw new Error('chưa có map'); } };
  }
}

const define = (maps: MapProvider): GameDef<Player, Room> => ({
  id: 'prop-hunt', dt: DT, parse: parseGame,
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock, settings) => new Room(code, maps, clock, settings),
});
export const propHunt = define(await loadMaps());

/** Server chỉ có Prop Hunt, cho test dùng map thử. */
export async function startServer(opts: { port: number; maps?: MapProvider }): Promise<{ close: () => void; rooms: Map<string, Room> }> {
  const game = opts.maps ? define(opts.maps) : propHunt;
  const h = await startHost({ port: opts.port, root: DIST, games: [game] });
  return { close: h.close, rooms: h.rooms[game.id] as Map<string, Room> };
}
