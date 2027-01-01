// Chữ và dấu trên hình theo bốn mức nhìn (bảng "Bốn mức nhìn" ở world/viewer.md). Mức tính theo bề cao nhìn thấy, gối 15% để không nhấp nháy ở ranh giới.
import { clamp } from '@hub/core/math.ts';
import type { IconName } from './icons.ts';
import type { Street } from './streets.ts';

export type Level = 0 | 1 | 2 | 3;
/** ranh giữa các mức, mét: trong nhà, phố, khu, thành phố */ const EDGE = [300, 80, 15], GAP = 0.15;
export function levelOf(seen: number, was: Level, /** lùi hết cỡ thì thấy cao bao nhiêu: thành phố nhỏ không tới 300 m */ most: number): Level { let l: Level = 0; for (const [i, e] of [Math.min(EDGE[0], most * 0.62), EDGE[1], EDGE[2]].entries()) if (seen < e * (was > i ? 1 + GAP : 1 - GAP)) l = (i + 1) as Level; return l; }
/** `mark`: chuyện đang diễn ra; `tag`: tên người; `mood`: biểu tượng trên đầu; `street`, `place`: tên phố, tên nơi; `edge`: chuyện lớn ngoài khung, `turn` là hướng mũi tên */
export interface Pin { key: string; x: number; y: number; kind: 'mark' | 'tag' | 'mood' | 'street' | 'place' | 'edge'; tone: 'red' | 'lamp' | 'dark'; icon?: IconName; label?: string; turn?: number; go?: () => void }
export interface Spark { key: string; x: number; y: number; z: number; icon: IconName; label: string; /** tên nơi, tên phố */ where: string; red: boolean; go: () => void }
export interface Name { key: string; x: number; y: number; z: number; label: string; mine: boolean; go?: () => void }
export interface View { level: Level; w: number; h: number; /** phần khung hình không bị bảng che: trái, trên, phải, dưới */ box: [number, number, number, number]; screen(x: number, y: number, z: number): [number, number] | null; /** mặt đất ở (x, z) không bị nhà nào che khỏi máy quay */ open(x: number, z: number): boolean }
const inside = (b: View['box'], x: number, y: number, m = 0) => x > b[0] + m && x < b[2] - m && y > b[1] + m && y < b[3] - m;

/** tên phố nằm dọc theo tim đường, chỗ nào còn trống trong khung; bỏ tên nào đè lên tên đã đặt */
function streetPins(v: View, streets: Street[], taken: [number, number, number][]): Pin[] {
  const out: Pin[] = []; for (const s of streets) {
    if (out.length >= 9) break; let best: [number, number, number] | null = null, far = 1e9; const cx = (v.box[0] + v.box[2]) / 2, cy = (v.box[1] + v.box[3]) / 2;
    for (let i = 0; i + 1 < s.path.length; i++) { const [ax, ay] = s.path[i], [bx, by] = s.path[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 24)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, p = v.screen(x, 0, -y); if (!p || !inside(v.box, p[0], p[1], 46)) continue; const q = v.screen(x + (bx - ax) * 0.02, 0, -(y + (by - ay) * 0.02)); if (!q) continue; let a = Math.atan2(q[1] - p[1], q[0] - p[0]); if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI; if (Math.abs(a) > 1.15) continue; const r = s.name.length * 4.2; if (taken.some((o) => Math.hypot(o[0] - p[0], (o[1] - p[1]) * 1.5) < r + o[2])) continue; const d = Math.hypot(p[0] - cx, p[1] - cy); if (d < far && v.open(x, -y)) { far = d; best = [p[0], p[1], a]; } } }
    if (best) { taken.push([best[0], best[1], s.name.length * 4.2]); out.push({ key: `st${s.name}`, x: best[0], y: best[1], kind: 'street', tone: 'dark', label: s.name, turn: best[2] }); }
  } return out;
}
/** chọn dấu cho khung này. `sparks`: chuyện đang diễn ra, xếp nặng trước; `names`: người đang theo và người trong chuyện; `moods`: ai đang nói, yêu, giận */
export function marks(v: View, sparks: Spark[], names: Name[], moods: { key: string; x: number; y: number; z: number; icon: IconName }[], streets: Street[]): Pin[] {
  if (v.level === 3) return []; const out: Pin[] = [], put = (p: [number, number] | null, o: Omit<Pin, 'x' | 'y'>, m = 0): boolean => { if (!p || !inside([-60, -40, v.w + 60, v.h + 60], p[0], p[1], m)) return false; out.push({ ...o, x: p[0], y: p[1] }); return true; };
  for (const n of names) if (n.mine || v.level === 2) put(v.screen(n.x, n.y, n.z), { key: n.key, kind: 'tag', tone: n.mine ? 'lamp' : 'dark', label: n.label, ...(n.go ? { go: n.go } : {}) });
  let big = 0; for (const s of sparks.slice(0, 5)) {
    const p = v.screen(s.x, s.y, s.z), seen = !!p && inside(v.box, p[0], p[1], 8);
    if (v.level === 2) { // ở mức phố chuyện đang ngay trước mặt, khỏi cần dấu; chuyện lớn ngoài khung thì thành mũi tên ở mép
      if (seen || !s.red) continue; const cx = (v.box[0] + v.box[2]) / 2, cy = (v.box[1] + v.box[3]) / 2, a = p ? Math.atan2(p[1] - cy, p[0] - cx) : Math.PI / 2, x = clamp(cx + Math.cos(a) * 4000, v.box[0] + 34, v.box[2] - 34), y = clamp(cy + Math.sin(a) * 4000, v.box[1] + 34, v.box[3] - 34), k = Math.min(Math.abs((x - cx) / (Math.cos(a) || 1e-6)), Math.abs((y - cy) / (Math.sin(a) || 1e-6))); out.push({ key: `e${s.key}`, x: cx + Math.cos(a) * k, y: cy + Math.sin(a) * k, kind: 'edge', tone: 'red', icon: s.icon, label: s.label, turn: a, go: s.go }); continue;
    }
    const wide = big === 0 && v.level === 0; if (put(p, { key: s.key, kind: 'mark', tone: s.red ? 'red' : 'dark', icon: s.icon, go: s.go, ...(wide ? { label: s.label } : v.level === 1 ? { label: s.where || s.label } : {}) }) && wide) big++;
  }
  if (v.level === 2) for (const m of moods.slice(0, 5)) put(v.screen(m.x, m.y, m.z), { key: m.key, kind: 'mood', tone: 'dark', icon: m.icon });
  if (v.level === 1) out.push(...streetPins(v, streets, out.map((p): [number, number, number] => [p.x, p.y - 20, 60]))); return out;
}
