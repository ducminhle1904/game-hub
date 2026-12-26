// Lịch sử trận chơi chung.
import type { Env } from '../env.ts';

export interface MatchRecord { kind: string; info: object; players: { uid: string; name: string; result: object }[] }

/** Ghi một trận vào lịch sử của những người có tài khoản. Lỗi D1 thì bỏ qua, không làm hỏng phòng. */
export async function recordMatch(env: Env, game: string, room: string, r: MatchRecord): Promise<void> {
  const players = r.players.filter((p) => p.uid);
  if (!players.length) return;
  const id = crypto.randomUUID(), at = Date.now();
  try {
    await env.DB.batch([
      // không ai trong số này còn trong users thì khỏi ghi trận
      env.DB.prepare(`INSERT INTO matches (id, game, kind, room, at, info) SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id IN (${players.map(() => '?').join()}))`)
        .bind(id, game, r.kind, room, at, JSON.stringify(r.info), ...players.map((p) => p.uid)),
      ...players.map((p) => env.DB.prepare('INSERT OR IGNORE INTO match_players (user_id, at, match_id, name, result) SELECT id, ?, ?, ?, ? FROM users WHERE id = ?')
        .bind(at, id, p.name, JSON.stringify(p.result), p.uid)),
    ]);
  } catch (e) { console.warn('recordMatch', e); }
}

export async function history(env: Env, userId: string): Promise<object[]> {
  const { results } = await env.DB.prepare('SELECT m.game, m.kind, m.at, m.info, p.result FROM match_players p JOIN matches m ON m.id = p.match_id WHERE p.user_id = ? ORDER BY p.at DESC LIMIT 20')
    .bind(userId).all<{ game: string; kind: string; at: number; info: string; result: string }>();
  return results.map((r) => ({ ...r, info: JSON.parse(r.info), result: JSON.parse(r.result) }));
}
