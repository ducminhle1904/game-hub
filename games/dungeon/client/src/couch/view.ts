// Camera ôm cả nhóm lẫn trận đánh, và dây mềm ở mép màn. Thuần.
import type { V2 } from '../../../shared/types.ts';

/** khớp camera của Gfx và IsoRig: fov dọc 28°, ngửa 0.9 rad */
const TAN = Math.tan((14 * Math.PI) / 180), PITCH = 0.9;
/** mép sàn thấy được, tính từ tâm nhìn theo khoảng cách camera; `y` -1..1 là độ cao trên màn hình */
const edge = (y: number) => Math.sin(PITCH) / Math.tan(PITCH - Math.atan(y * TAN)) - Math.cos(PITCH);
/** phần sàn còn trống: dưới là dải thẻ máu, trên là dòng tầng và mục tiêu. Nhìn nghiêng nên phía dưới hẹp hơn phía trên. */
const LOW = -edge(-0.74), HIGH = edge(0.8);
/** m: chừa chân ở dưới; đầu và bảng tên ở trên */
const FEET = 0.8, HEAD = 2.6;
/** m: khoảng cách camera. NEAR khi cả nhóm đứng sát và yên, BASE lúc thường, FAR xa hết cỡ; lề chừa quanh người ngoài cùng */
export const NEAR = 26, BASE = 29, FAR = 40, MARGIN = 3;
/** ba mức xa gần người chơi tự chọn: Gần, Vừa, Xa */
export const ZOOM = [0.9, 1, 1.12] as const;
/** vùng chết quanh tâm (m), nhìn trước tối đa (m), dây bắt đầu ghì từ mấy mét trước mép */
const DEAD = 0.5, AHEAD = 2.8, SOFT = 3;

const axes = (yaw: number) => ({ s: Math.sin(yaw), c: Math.cos(yaw) });
/** toạ độ theo màn hình: r sang phải, f ra xa */
const onScreen = (p: V2, s: number, c: number) => ({ r: p.x * c - p.z * s, f: -p.x * s - p.z * c });
/** nửa bề ngang, nửa bề sâu trên sàn mà người còn đứng được khi camera đã xa hết cỡ */
export const room = (aspect: number) => ({ r: FAR * TAN * aspect - MARGIN, f: (FAR * (LOW + HIGH) - FEET - HEAD) / 2 });

/** khung nhỏ nhất chứa các điểm: tâm và khoảng cách cần (chưa kẹp) */
function box(list: readonly V2[], yaw: number, aspect: number): { x: number; z: number; need: number } {
  const { s, c } = axes(yaw), q = list.map((p) => onScreen(p, s, c));
  const r0 = Math.min(...q.map((p) => p.r)), r1 = Math.max(...q.map((p) => p.r)), f0 = Math.min(...q.map((p) => p.f)), f1 = Math.max(...q.map((p) => p.f));
  const r = (r0 + r1) / 2, f = (f0 + f1) / 2;
  return { x: r * c - f * s + 0, z: -r * s - f * c + 0, need: Math.max(((r1 - r0) / 2 + MARGIN) / (TAN * aspect), (f1 - f0 + FEET + HEAD) / (LOW + HIGH)) };
}

/** kẹp vào [lo, hi]; khoảng rỗng thì lấy giữa */
const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

export interface Who extends V2 { id: number }
export interface Scene { /** quái của phòng đang đánh */ foes?: readonly V2[]; /** phòng đang đánh */ room?: { x0: number; z0: number; x1: number; z1: number } | null; zoom?: number }

/** chỗ camera nên nhìn. `ahead`: mỗi người một điểm dời theo hướng đang đi. */
export function fit(players: readonly V2[], yaw: number, aspect: number, scene: Scene = {}, ahead: readonly V2[] = players): { x: number; z: number; dist: number } {
  const zoom = scene.zoom ?? 1, team = box(players, yaw, aspect), lead = box(ahead, yaw, aspect);
  const mid = { x: players.reduce((n, p) => n + p.x, 0) / players.length, z: players.reduce((n, p) => n + p.z, 0) / players.length };
  const near = (scene.foes ?? []).filter((f) => Math.hypot(f.x - mid.x, f.z - mid.z) < 10);
  let { x, z } = lead, need = lead.need;
  if (near.length) {
    // quái tính nhẹ hơn người: chỉ kéo khung nửa đường
    const all = box([...ahead, ...near], yaw, aspect);
    x = (x + all.x) / 2; z = (z + all.z) / 2; need = (need + all.need) / 2;
  }
  const r = scene.room;
  if (r) {
    const whole = box([{ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z1 }, { x: r.x0, z: r.z1 }, { x: r.x1, z: r.z0 }], yaw, aspect);
    // phòng lọt vừa khung thì nghiêng về giữa phòng cho hình đứng yên
    if (whole.need - MARGIN <= FAR) { x += (whole.x - x) * 0.6; z += (whole.z - z) * 0.6; need = Math.max(need, (need + whole.need) / 2); }
  }
  const floor = !near.length && (players.length === 1 || team.need < NEAR) ? NEAR : BASE;
  // người thật luôn phải lọt khung, kể cả khi tâm đã lệch đi
  const { s, c } = axes(yaw), o = onScreen({ x, z }, s, c);
  for (const p of players) {
    const q = onScreen(p, s, c);
    need = Math.max(need, (Math.abs(q.r - o.r) + MARGIN) / (TAN * aspect), (o.f - q.f + FEET) / LOW, (q.f - o.f + HEAD) / HIGH);
  }
  const dist = Math.min(FAR, Math.max(floor * zoom, need * Math.max(1, zoom)));
  // đã xa hết cỡ mà vẫn có người ngoài khung: dời tâm về phía họ
  const q = players.map((p) => onScreen(p, s, c)), side = dist * TAN * aspect - MARGIN;
  const r1 = within(o.r, Math.max(...q.map((p) => p.r)) - side, Math.min(...q.map((p) => p.r)) + side);
  const f1 = within(o.f, Math.max(...q.map((p) => p.f)) - dist * HIGH + HEAD, Math.min(...q.map((p) => p.f)) + dist * LOW - FEET);
  if (r1 !== o.r || f1 !== o.f) { x = r1 * c - f1 * s + 0; z = -r1 * s - f1 * c + 0; }
  return { x, z, dist };
}

/** dây mềm: càng gần mép càng chậm phần hướng ra ngoài, tới hết cỡ thì thôi */
export function leash(me: V2, others: readonly V2[], move: V2, yaw: number, aspect: number): V2 {
  if (!others.length) return move;
  const { s, c } = axes(yaw), max = room(aspect), p = onScreen(me, s, c), v = onScreen(move, s, c), q = others.map((o) => onScreen(o, s, c));
  for (const [k, half] of [['r', max.r], ['f', max.f]] as const) {
    const spread = v[k] > 0 ? p[k] - Math.min(...q.map((o) => o[k])) : Math.max(...q.map((o) => o[k])) - p[k];
    v[k] *= Math.min(1, Math.max(0, (2 * half - spread) / SOFT));
  }
  return { x: v.r * c - v.f * s + 0, z: -v.r * s - v.f * c + 0 };
}

/** lò xo tắt dần tới hạn, `w` càng lớn càng nhanh */
function spring(x: number, v: number, to: number, w: number, dt: number): [number, number] {
  const e = Math.exp(-w * dt), d = x - to, k = (v + w * d) * dt;
  return [to + (d + k) * e, (v - w * k) * e];
}

export class GroupCam {
  x = 0; z = 0; dist = BASE; private fresh = true;
  private vx = 0; private vz = 0; private vd = 0;
  /** vị trí tick trước và độ nhìn trước đã làm mượt của từng người */
  private seen = new Map<number, { x: number; z: number; ax: number; az: number }>();
  reset(): void { this.fresh = true; this.seen.clear(); }
  update(list: readonly Who[], dt: number, yaw: number, aspect: number, scene: Scene = {}): void {
    if (!list.length || dt <= 0) return;
    const k = 1 - Math.exp(-2.5 * dt);
    const ahead = list.map((p) => {
      let m = this.seen.get(p.id);
      if (!m) this.seen.set(p.id, (m = { x: p.x, z: p.z, ax: 0, az: 0 }));
      let vx = (p.x - m.x) / dt, vz = (p.z - m.z) / dt;
      const speed = Math.hypot(vx, vz);
      // nhảy chỗ không phải là đang đi
      if (speed > 15) vx = vz = 0;
      const to = speed > 0.5 && speed <= 15 ? Math.min(AHEAD, speed * 0.6) / speed : 0;
      m.ax += (vx * to - m.ax) * k; m.az += (vz * to - m.az) * k; m.x = p.x; m.z = p.z;
      return { x: p.x + m.ax, z: p.z + m.az };
    });
    const to = fit(list, yaw, aspect, scene, ahead);
    if (this.fresh) { this.fresh = false; this.x = to.x; this.z = to.z; this.dist = to.dist; this.vx = this.vz = this.vd = 0; return; }
    const dx = to.x - this.x, dz = to.z - this.z, l = Math.hypot(dx, dz), pull = l > DEAD ? (l - DEAD) / l : 0;
    [this.x, this.vx] = spring(this.x, this.vx, this.x + dx * pull, 6, dt);
    [this.z, this.vz] = spring(this.z, this.vz, this.z + dz * pull, 6, dt);
    // lùi ra nhanh cho kịp thấy, tiến vào chậm cho đỡ chóng mặt
    [this.dist, this.vd] = spring(this.dist, this.vd, to.dist, to.dist > this.dist ? 5 : 1.5, dt);
  }
}
