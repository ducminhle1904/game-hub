// TẠM: việc S
import { DurableObject } from 'cloudflare:workers';
import type { Env } from './env.ts';

export class RoomDO extends DurableObject<Env> {}
