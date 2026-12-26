// TẠM: việc S
import { api } from './api/index.ts';
import type { Env } from './env.ts';
export { RoomDO } from './room.ts';

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith('/api/')) return api(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
