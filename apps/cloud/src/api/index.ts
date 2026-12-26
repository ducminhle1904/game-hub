// TẠM: việc A
import type { Env } from '../env.ts';

export async function api(_request: Request, _env: Env, _ctx: ExecutionContext): Promise<Response> {
  return Response.json({ error: 'Chưa có' }, { status: 404 });
}
export async function cleanup(_env: Env): Promise<void> {}
