import type { RoomDO } from './room.ts';

export interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace<RoomDO>;
  DB: D1Database;
  LIMIT_ROOMS: RateLimit;
  LIMIT_API: RateLimit;
  GOOGLE_CLIENT_ID: string;
}
