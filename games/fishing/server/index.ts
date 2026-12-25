// Định nghĩa game câu cá cho server chung của @hub/core.
import { fileURLToPath } from 'node:url';
import { startHost } from '@hub/core/server/host.ts';
import type { GameDef } from '@hub/core/server/host.ts';
import { DT } from '../shared/coop.ts';
import { Player } from './player.ts';
import { parseGame } from './protocol.ts';
import { Room } from './room.ts';

const DIST = fileURLToPath(new URL('../../../dist', import.meta.url));

export const fishing: GameDef<Player, Room> = {
  id: 'fishing', dt: DT, parse: parseGame,
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock, settings) => new Room(code, clock, settings),
};

/** Server chỉ có game câu, cho test. */
export async function startServer(opts: { port: number }): Promise<{ close: () => void; rooms: Map<string, Room> }> {
  const h = await startHost({ port: opts.port, root: DIST, games: [fishing] });
  return { close: h.close, rooms: h.rooms[fishing.id] as Map<string, Room> };
}
