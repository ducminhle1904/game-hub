// Định nghĩa game câu cá cho server chung của @hub/core.
import { fileURLToPath } from 'node:url';
import { startHost } from '@hub/core/server/host.ts';
import { fishing } from './def.ts';
import type { Room } from './room.ts';

const DIST = fileURLToPath(new URL('../../../dist', import.meta.url));

export { fishing };

/** Server chỉ có game câu, cho test. */
export async function startServer(opts: { port: number }): Promise<{ close: () => void; rooms: Map<string, Room> }> {
  const h = await startHost({ port: opts.port, root: DIST, games: [fishing] });
  return { close: h.close, rooms: h.rooms[fishing.id] as Map<string, Room> };
}
