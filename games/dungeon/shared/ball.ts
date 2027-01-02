// Quả cầu gỗ lim: lăn, dội, rơi hố. Server tính luật, bot và câu đố dò đường, client lăn tiếp giữa hai snapshot: tất cả gọi cùng hàm này.
import { BALL, DT } from './config.ts';
import type { FloorData, ObjDef, Puzzle, Shape, V2 } from './types.ts';

export interface BallState { x: number; z: number; vx: number; vz: number }
interface Block { x: number; z: number; hx: number; hz: number; c: number; s: number }
/** Sân của một phòng: khung mà tâm quả cầu không bao giờ ra khỏi, và vật dội. */
export interface Pitch { x0: number; z0: number; x1: number; z1: number; blocks: Block[] }

const cache = new WeakMap<FloorData, Map<number, Pitch>>();
/** Chỉ tính vật không bao giờ đổi chỗ, nên lúc nào và máy nào tính cũng ra một đường. Cửa coi như luôn đóng: quả cầu không lọt ra ngoài. */
export function pitchOf(f: FloorData, room: number): Pitch {
  let m = cache.get(f);
  if (!m) cache.set(f, (m = new Map()));
  const had = m.get(room);
  if (had) return had;
  const r = f.rooms.find((q) => q.id === room)!, R = BALL.r, fixed = new Set(f.objs.filter((o) => o.kind === 'chest' || o.kind === 'censer').map((o) => o.id));
  const blocks = f.solids.filter((b) => (b.obj === undefined || fixed.has(b.obj)) && inside(r, b)).map((b) => { const a = (b.r * Math.PI) / 180; return { x: b.x, z: b.z, hx: b.hx, hz: b.hz, c: Math.cos(a), s: Math.sin(a) }; });
  const p = { x0: r.x0 + R, z0: r.z0 + R, x1: r.x1 - R, z1: r.z1 - R, blocks };
  m.set(room, p);
  return p;
}
/** hộp có phần nằm trong phòng; tường thẳng đã do khung lo nên bỏ */
const inside = (r: { x0: number; z0: number; x1: number; z1: number }, b: V2 & { hx: number; hz: number; r: number }): boolean => {
  const a = (b.r * Math.PI) / 180, ex = Math.abs(b.hx * Math.cos(a)) + Math.abs(b.hz * Math.sin(a)), ez = Math.abs(b.hx * Math.sin(a)) + Math.abs(b.hz * Math.cos(a)), e = 0.05;
  return b.x + ex > r.x0 + e && b.x - ex < r.x1 - e && b.z + ez > r.z0 + e && b.z - ez < r.z1 - e;
};
const hit = { nx: 0, nz: 0, out: 0 };
/** quả cầu ở (x,z) lún vào hộp này bao nhiêu, đẩy ra hướng nào */
function bite(o: Block, x: number, z: number): boolean {
  const rx = x - o.x, rz = z - o.z, lx = rx * o.c - rz * o.s, lz = rx * o.s + rz * o.c;
  const qx = Math.min(o.hx, Math.max(-o.hx, lx)), qz = Math.min(o.hz, Math.max(-o.hz, lz));
  let nx = lx - qx, nz = lz - qz, d = nx * nx + nz * nz;
  if (d >= BALL.r * BALL.r) return false;
  if (d > 1e-8) { d = Math.sqrt(d); nx /= d; nz /= d; hit.out = BALL.r - d; }
  else {
    const px = o.hx - Math.abs(lx), pz = o.hz - Math.abs(lz);
    if (px < pz) { nx = lx < 0 ? -1 : 1; nz = 0; hit.out = px + BALL.r; } else { nx = 0; nz = lz < 0 ? -1 : 1; hit.out = pz + BALL.r; }
  }
  hit.nx = nx * o.c + nz * o.s; hit.nz = -nx * o.s + nz * o.c;
  return true;
}
/** chỗ này quả cầu nằm lọt không */
export const fits = (p: Pitch, x: number, z: number): boolean => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && !p.blocks.some((o) => bite(o, x, z));

/** Lăn `dt` giây, sửa trực tiếp `b`. Trả true nếu vừa dội vào vật gì. */
export function roll(p: Pitch, b: BallState, dt: number = DT): boolean {
  const v = Math.hypot(b.vx, b.vz);
  if (v < 1e-3) { b.vx = b.vz = 0; return false; }
  const k = Math.max(0, v - BALL.drag * dt) / v;
  b.vx *= k; b.vz *= k;
  b.x += b.vx * dt; b.z += b.vz * dt;
  let bounced = false;
  const turn = (nx: number, nz: number) => { const n = b.vx * nx + b.vz * nz; if (n < 0) { b.vx -= (1 + BALL.bounce) * n * nx; b.vz -= (1 + BALL.bounce) * n * nz; bounced = true; } };
  for (const o of p.blocks) if (bite(o, b.x, b.z)) { b.x += hit.nx * hit.out; b.z += hit.nz * hit.out; turn(hit.nx, hit.nz); }
  if (b.x < p.x0) { b.x = p.x0; turn(1, 0); } else if (b.x > p.x1) { b.x = p.x1; turn(-1, 0); }
  if (b.z < p.z0) { b.z = p.z0; turn(0, 1); } else if (b.z > p.z1) { b.z = p.z1; turn(0, -1); }
  return bounced;
}
export const speedOf = (b: Pick<BallState, 'vx' | 'vz'>): number => Math.hypot(b.vx, b.vz);
/** rơi vào hố này chưa */
export const falls = (b: V2, g: V2): boolean => Math.hypot(b.x - g.x, b.z - g.z) < BALL.goal.r;
export const goalsOf = (f: FloorData, room: number): ObjDef[] => f.objs.filter((o) => o.kind === 'goal' && o.room === room);

/** Vận tốc sau một cú đánh theo hướng `yaw`: bỏ phần lăn lệch, giữ phần đang lăn cùng chiều, nên đánh đâu đi đó. */
export function struckBy(b: BallState, yaw: number, push: number): void {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), v = Math.min(BALL.max, push + Math.max(0, b.vx * dx + b.vz * dz) * BALL.keep);
  b.vx = dx * v; b.vz = dz * v;
}

/** Đường lăn từ chỗ này với vận tốc này: đi tới lúc dừng, lọt hố, hoặc dội đủ `bounces` lần. */
export interface Path { /** điểm đầu, các chỗ dội, điểm cuối */ points: V2[]; goal: ObjDef | null; end: V2; sec: number }
export function trace(p: Pitch, goals: readonly ObjDef[], from: BallState, bounces = 99, each?: (b: BallState, t: number) => void): Path {
  const b = { ...from }, points: V2[] = [{ x: b.x, z: b.z }];
  let t = 0, n = 0, goal: ObjDef | null = null;
  while (t < 20 && speedOf(b) > 0.05) {
    const turned = roll(p, b);
    t += DT; each?.(b, t);
    goal = goals.find((g) => falls(b, g)) ?? null;
    if (goal) break;
    if (turned) { if (++n >= bounces) break; points.push({ x: b.x, z: b.z }); }
  }
  points.push({ x: b.x, z: b.z });
  return { points, goal, end: { x: b.x, z: b.z }, sec: t };
}

// ── Cú đánh của Đô Vật ──
/** Đường lăn đỏ của Đô Vật: từ quả cầu thẳng theo `yaw` tới vật đầu tiên nó chạm. Vùng báo và lúc quả cầu hết đỏ cùng lấy từ đây. */
export function hotLane(p: Pitch, goals: readonly ObjDef[], at: V2, yaw: number): { shape: Extract<Shape, { k: 'line' }>; len: number; goal: ObjDef | null } {
  const { end, goal } = trace(p, goals, { x: at.x, z: at.z, vx: Math.sin(yaw) * BALL.hot.speed, vz: Math.cos(yaw) * BALL.hot.speed }, 1), len = Math.hypot(end.x - at.x, end.z - at.z);
  return { shape: { k: 'line', l: len + BALL.r, w: BALL.r * 2 + 0.2 }, len, goal };
}

// ── Câu đố Đưa Cầu ──
export type PuttDef = Extract<Puzzle, { kind: 'putt' }>;
export interface Shot { goal: number; /** hướng đánh ở giữa khoảng trúng */ yaw: number; /** nửa khoảng trúng, rad */ half: number; points: V2[] }
const DEG = Math.PI / 180;
/** Mọi cú đánh ở câu đố cùng một lực, nên đường lăn chỉ tuỳ hướng. */
export const puttShot = (at: V2, yaw: number): BallState => ({ x: at.x, z: at.z, vx: Math.sin(yaw) * BALL.putt.speed, vz: Math.cos(yaw) * BALL.putt.speed });
const solved = new WeakMap<FloorData, Shot[]>();
/** Với mỗi hố, khoảng hướng rộng nhất đưa được cầu vào. Dò cả vòng tròn, mỗi nửa độ một cú. */
export function shotsOf(f: FloorData, room: number, z: PuttDef): Shot[] {
  let out = solved.get(f);
  if (out) return out;
  const p = pitchOf(f, room), goals = goalsOf(f, room), tee = f.objs[z.ball], n = 720, into = Array.from({ length: n }, (_, i) => trace(p, goals, puttShot(tee, i * 0.5 * DEG)).goal?.id ?? -1);
  out = z.goals.map((goal) => {
    let best = { from: 0, len: 0 };
    for (let i = 0; i < n; i++) {
      if (into[i] !== goal || into[(i + n - 1) % n] === goal) continue;
      let len = 1;
      while (len < n && into[(i + len) % n] === goal) len++;
      if (len > best.len) best = { from: i, len };
    }
    const yaw = (best.from + (best.len - 1) / 2) * 0.5 * DEG;
    return { goal, yaw, half: (best.len / 2) * 0.5 * DEG, points: trace(p, goals, puttShot(tee, yaw)).points };
  });
  solved.set(f, out);
  return out;
}
/** Hướng lăn thật của một cú đánh ở câu đố: gần đúng đường vào hố thì kéo hẳn về đường đó. */
export function puttYaw(shots: readonly Shot[], yaw: number): number {
  let best = yaw, off: number = BALL.putt.snap;
  for (const s of shots) { const d = Math.abs(Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw))); if (d < off) { off = d; best = s.yaw; } }
  return best;
}
