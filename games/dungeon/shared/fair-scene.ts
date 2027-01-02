// Cảnh cuối tầng Hội Cầu Đêm: ai đứng đâu ở giây nào. Hàm thuần của giờ cảnh: server chỉ báo lúc bắt đầu, máy nào vào lại giữa chừng cũng dựng đúng chỗ đang diễn.
import { yawTo } from './shapes.ts';
import type { BallDef, Fate, V2 } from './types.ts';

/** saved: cọp từ sương ra, cúi đầu, chui vào kiệu · slain: người áo trắng khoác tấm da cọp · none: bà hàng nước kể chuyện */
export type SceneAct = 'walk' | 'turn' | 'bow' | 'board' | 'in' | 'take' | 'wear' | 'gone';
export interface ScenePose extends V2 { yaw: number; act: SceneAct; /** 0..1 trong việc đang làm */ k: number; /** m/giây, để chân bước đúng nhịp */ v: number }
export const SCENE = {
  /** camera nhìn cảnh lâu nhất chừng này giây rồi trả lại, người chơi vẫn đi được suốt */ hold: 8,
  /** turn: giây để bước quay người tại chỗ, trước khi cúi và lúc ngẩng dậy, mỗi lần nhiều nhất `side` radian; nhanh hơn thì chân không bước kịp, lê trên đất */ tiger: { walk: 3, turn: 0.9, side: Math.PI / 2, bow: 1.9, board: 1.1 }, singer: { walk: 2.2, take: 0.9, wear: 2, gone: 0.8 }, tale: 7,
} as const;

const legTime = (a: V2, b: V2, v: number) => Math.hypot(b.x - a.x, b.z - a.z) / v;
/** số giây từng chặng của con cọp: tới chỗ cúi đầu, quay người, cúi, tới cửa kiệu, chui vào */
const tigerLegs = (s: BallDef['scene']) => { const [a, b, c] = s.path, T = SCENE.tiger; return [legTime(a, b, T.walk), T.turn, T.bow, legTime(b, c, T.walk), T.board]; };
const singerLegs = (s: BallDef['scene']) => { const [a, b] = s.path, T = SCENE.singer; return [legTime(a, b, T.walk), T.take, T.wear, T.gone]; };
export const sceneTime = (s: BallDef['scene'], fate: Fate | undefined): number => (fate === 'saved' ? tigerLegs(s) : fate === 'slain' ? singerLegs(s) : [SCENE.tale]).reduce((a, b) => a + b, 0);
/** số giây từ đầu cảnh tới lúc xong nhịp chính: cọp cúi đầu xong, hay tấm da đã khoác lên vai. Cổng xuống tầng chờ tới lúc đó; 0 = không có gì phải chờ. */
export const beatTime = (s: BallDef['scene'], fate: Fate | undefined): number => (!fate || !s.path.length ? 0 : (fate === 'saved' ? tigerLegs(s) : singerLegs(s)).slice(0, 3).reduce((a, b) => a + b, 0));

/** Diễn viên của cảnh ở giây `t` kể từ lúc bắt đầu; null = chưa ra hay đã đi khuất. `crowd` là chỗ người chơi đứng, để nó cúi đầu về phía họ. */
export function scenePose(s: BallDef['scene'], fate: Fate | undefined, t: number, crowd: V2): ScenePose | null {
  if (!fate || t < 0) return null;
  const legs = fate === 'saved' ? tigerLegs(s) : singerLegs(s), [a, b, c, d] = s.path;
  let i = 0, at = t;
  while (i < legs.length && at >= legs[i]) at -= legs[i++];
  if (i >= legs.length) return fate === 'saved' ? { ...d, yaw: yawTo(c.x, c.z, d.x, d.z), act: 'in', k: 1, v: 0 } : null;
  const k = at / legs[i], go = (p: V2, q: V2) => ({ x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, yaw: yawTo(p.x, p.z, q.x, q.z) });
  if (i === 0) return { ...go(a, b), act: 'walk', k, v: fate === 'saved' ? SCENE.tiger.walk : SCENE.singer.walk };
  const face = yawTo(b.x, b.z, crowd.x, crowd.z);
  if (fate === 'saved' && i < 3) {
    // ba điểm thẳng hàng nên quay ra đúng bằng góc quay vào; người đứng sau lưng thì cọp chỉ quay nửa chừng
    const T = SCENE.tiger, way = yawTo(a.x, a.z, b.x, b.z), side = Math.max(-T.side, Math.min(T.side, Math.atan2(Math.sin(face - way), Math.cos(face - way))));
    return { ...b, yaw: way + side * (i === 1 ? k : Math.min(1, (T.bow - at) / T.turn)), act: i === 1 ? 'turn' : 'bow', k, v: 0 };
  }
  if (fate === 'saved') return i === 3 ? { ...go(b, c), act: 'walk', k, v: SCENE.tiger.walk } : { ...go(c, d), act: 'board', k, v: Math.hypot(d.x - c.x, d.z - c.z) / legs[i] };
  return { ...b, yaw: i === 1 ? face + Math.PI : face, act: (['', 'take', 'wear', 'gone'] as const)[i] as SceneAct, k, v: 0 };
}
