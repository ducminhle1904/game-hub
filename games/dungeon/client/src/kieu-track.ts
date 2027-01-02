// Kiệu hoa phía client: snapshot chỉ là mốc (mét đã đi, m/giây), giữa hai mốc thì tự đi tiếp trên đúng tuyến của server tới giờ server lúc này.
// Nhờ vậy máy trễ nhiều hay ít đều thấy kiệu ở cùng một chỗ. Mốc mới lệch với hình đang vẽ thì trượt dần về.
import { damp } from '@hub/core/math.ts';
import { legOf, routeOf, spotAt } from '../../shared/kieu.ts';
import type { Spot, Track } from '../../shared/kieu.ts';
import { KIEU } from '../../shared/config.ts';
import { EF, ENEMY_KINDS } from '../../shared/types.ts';
import type { FloorData, SnapEnemy, V2 } from '../../shared/types.ts';

/** giây để nửa độ lệch tan đi; lệch hơn `SNAP` m là vừa vào lại hay về đầu phòng, đặt thẳng vào chỗ; đi tiếp không có mốc mới lâu nhất `BLIND` giây */
const HALF = 0.06, SNAP = 4, BLIND = 0.4;

/** đang mất tự chủ hay chưa hiện hết hình thì không giữ được kiệu */
const LOOSE = EF.SPAWN | EF.HELD | EF.STUN | EF.FROZEN | EF.GROGGY | EF.LULL | EF.PIG;
/** Con quái này đang giữ kiệu kiểu gì: cầm dây, bám sát hay không. Đọc từ snapshot, cùng luật với `rule` ở server/kieu.ts (nới sẵn mép như lúc nó đang bám). */
export function gripOf(e: SnapEnemy, at: V2): 'rope' | 'cling' | null {
  if (ENEMY_KINDS[e[1]] === 'snatcher' && e[6] & EF.OPEN) return 'rope';
  return e[6] & LOOSE || Math.hypot(e[2] - at.x, e[3] - at.z) > KIEU.foe + 0.4 ? null : 'cling';
}

export class KieuTrack {
  /** chỗ đang vẽ */ x = 0; z = 0; yaw = 0;
  /** chặng, tuyến, mét đang vẽ, m/giây của mốc gần nhất */ leg = 0; route = 0; dist = 0; v = 0;
  private f: FloorData; private track: Track; private at = 0; private t = -1; private fresh = true; private ex = 0; private ez = 0;
  private spot: Spot = { x: 0, z: 0, yaw: 0 };
  constructor(f: FloorData) { this.f = f; this.track = routeOf(f, 0, 0); this.update(0, 0); this.fresh = true; }

  get len(): number { return this.track.len; }
  /** server đổi chặng hay đổi tuyến; đổi chặng thì mét đếm lại từ đầu */
  set(leg: number, route: number, snap = false): void {
    if (snap) this.fresh = true;
    if (leg === this.leg && route === this.route) return;
    if (leg !== this.leg) { this.at = 0; this.v = 0; }
    this.leg = leg; this.route = route; this.track = routeOf(this.f, leg, route);
  }
  /** mốc của server ở giờ `t` */
  push(t: number, dist: number, v: number): void { if (t >= this.t) { this.t = t; this.at = dist; this.v = v; } }

  update(now: number, dt: number): void {
    this.dist = Math.min(this.track.len, Math.max(0, this.at + this.v * Math.min(BLIND, Math.max(0, now - this.t))));
    const a = spotAt(this.track, this.dist, this.spot), dx = this.x - this.ex, dz = this.z - this.ez;
    // bước nhảy của mốc mới dồn vào độ lệch, rồi độ lệch tan dần: hình không giật
    const jump = this.v * dt, lx = a.x - dx, lz = a.z - dz, l = Math.hypot(lx, lz);
    if (this.fresh || l > SNAP) { this.ex = this.ez = 0; this.yaw = a.yaw; this.fresh = false; }
    else {
      if (l > Math.abs(jump) * 1.5 + 0.02) { const k = (l - Math.abs(jump)) / l; this.ex -= lx * k; this.ez -= lz * k; }
      const k = 0.5 ** (dt / HALF); this.ex *= k; this.ez *= k;
      let d = (a.yaw - this.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * damp(5, dt);
    }
    this.x = a.x + this.ex; this.z = a.z + this.ez;
  }
  /** 0..1 quãng đường của cả tầng, tính theo tuyến chính */
  get progress(): number {
    const legs = this.f.kieu!.legs; let all = 0, gone = 0;
    legs.forEach((_, i) => { const l = routeOf(this.f, i, 0).len; all += l; if (i < this.leg) gone += l; else if (i === this.leg) gone += l * (this.dist / this.track.len); });
    return gone / all;
  }
  get room(): number { return legOf(this.f, this.leg).room; }
}
