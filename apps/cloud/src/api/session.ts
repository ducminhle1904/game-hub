// TẠM: việc A
import type { Env } from '../env.ts';

/** Người dùng của cookie trong request, null = chưa có. */
export async function userOf(_request: Request, _env: Env): Promise<string | null> { return null; }
