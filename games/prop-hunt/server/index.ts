// Định nghĩa game Prop Hunt cho server chung của @hub/core.
import { fileURLToPath } from 'node:url';
import { startHost } from '@hub/core/server/host.ts';
import { define, propHunt } from './def.ts';
import type { MapProvider } from './game.ts';
import type { Room } from './room.ts';

const DIST = fileURLToPath(new URL('../../../dist', import.meta.url));

export { propHunt };

/** Server chỉ có Prop Hunt, cho test dùng map thử. */
export async function startServer(opts: { port: number; maps?: MapProvider }): Promise<{ close: () => void; rooms: Map<string, Room> }> {
  const game = opts.maps ? define(opts.maps) : propHunt;
  const h = await startHost({ port: opts.port, root: DIST, games: [game] });
  return { close: h.close, rooms: h.rooms[game.id] as Map<string, Room> };
}
