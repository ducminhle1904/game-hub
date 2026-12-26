// TẠM: việc A
import type { Env } from '../env.ts';

export interface MatchRecord { kind: string; info: object; players: { uid: string; name: string; result: object }[] }
/** Ghi một trận vào lịch sử của những người có tài khoản. Lỗi D1 thì bỏ qua, không làm hỏng phòng. */
export async function recordMatch(_env: Env, _game: string, _room: string, _r: MatchRecord): Promise<void> {}
