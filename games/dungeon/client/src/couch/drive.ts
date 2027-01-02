// Một tay cầm -> một Input mỗi tick: đi theo camera, tự ngắm khi chạm, ngắm tay khi kéo. Thuần: không DOM, không three.js.
import type { PadView } from '@hub/core/pad/wire.ts';
import { BALL, CLASSES, DT, ORPHEUS, THROW } from '../../../shared/config.ts';
import type { SkillDef } from '../../../shared/config.ts';
import { BTN, EF, ENEMY_KINDS, PF } from '../../../shared/types.ts';
import type { Input, ObjDef, Slot, SnapEnemy, SnapPlayer, V2 } from '../../../shared/types.ts';
import { inShape } from '../../../shared/shapes.ts';
import type { World } from '../../../shared/world.ts';
import { Early, keepFor, tapsB } from '../early.ts';
import type { Cast } from '../early.ts';

/** số nút trong gói */
export const PAD = { main: 0, dash: 1, b: 2, q: 3, r: 4, act: 5, menu: 6, where: 7, go: 8, alt: 9 } as const;
const BITS = [BTN.A, BTN.DASH, BTN.B, BTN.Q, BTN.R, BTN.USE];
/** quái đáng đánh trước: tính như gần hơn ngần này mét */
const RANK: Partial<Record<(typeof ENEMY_KINDS)[number], number>> = { caster: 3, shooter: 3, skull: 2 };
/** nút có kéo để ngắm: điện thoại về 0 mỗi lần nhấn một nút này */
const AIMS: number[] = [PAD.main, PAD.q, PAD.r];
const SLOT_AT: Record<number, 'q' | 'r'> = { [PAD.q]: 'q', [PAD.r]: 'r' };
const BIT = { b: BTN.B, q: BTN.Q, r: BTN.R };

export interface DriveCtx { self: SnapPlayer; players: readonly SnapPlayer[]; foes: readonly SnapEnemy[]; world: Pick<World, 'los'>; camYaw: number; /** món đang muốn nhấc: quay mặt về nó */ grab?: V2 | null; /** đồ vật trong tầng, để tự ngắm phiến đá khi ném thùng và cần gạt, chậu lửa khi không có quái */ objs?: Iterable<ObjDef>; /** đang chọn số phận con cọp: hai nút chiêu thành nút bỏ phiếu */ vote?: boolean; /** quả cầu đang lăn: `objs` còn giữ chỗ nằm cũ của nó nên không tự ngắm */ rolling?: number; /** chiêu đã hồi xong; thiếu thì coi như luôn sẵn sàng */ ready?: (slot: Cast) => boolean }
export interface DriveOut { i: Omit<Input, 'q'>; /** vòng ngắm đang giữ */ ring: { x: number; z: number; r: number; slot: 'q' | 'r' } | null }

/** hướng trên màn hình (x phải, y lên) -> trên sàn theo góc camera */
export function camDir(x: number, y: number, yaw: number): V2 {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return { x: x * c - y * s + 0, z: -x * s - y * c + 0 };
}
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const r2 = (n: number) => Math.round(n * 100) / 100;

export class Drive {
  /** cú nhấn chưa phát và bit đã phát ở tick trước: hai cú liền nhau phải thành hai lần cạnh lên */
  private queued: number[] = [0, 0, 0, 0, 0, 0];
  private last = 0;
  private owner = -1;
  /** chiêu đặt tầm xa đang giữ: ra lúc nhả */
  private armed = new Map<number, { x: number; y: number; cancel: boolean }>();
  /** chiêu bấm khi còn hồi, và chỗ đã kéo tới (0, 0 = tự ngắm) */
  private early = new Early(); private drag = { b: { x: 0, y: 0 }, q: { x: 0, y: 0 }, r: { x: 0, y: 0 } }; private t = 0;
  /** nút phiếu bấm từ lúc đã mở cuộc chọn: đang giơ khiên khi cọp quỵ thì không thành phiếu */ private ballot = -1;
  private face = 0; private grabT = 0;
  /** quái đang bám khi giữ đánh */
  target = 0;
  /** đánh lúc này là đốn cây: nút chính đổi nhãn */ chop = false;
  /** chỗ quái đứng ở tick trước và vận tốc ước từ đó: đạn bay cần đón đầu */
  private seen = new Map<number, { x: number; z: number; vx: number; vz: number }>();

  /** bỏ hết cú bấm chưa phát (đổi giai đoạn, mất kết nối) */
  reset(view?: PadView): void {
    for (let i = 0; i < 12; i++) while (view?.takePress(i)) { /* bỏ */ }
    this.queued.fill(0); this.last = 0; this.armed.clear(); this.owner = -1; this.face = this.grabT = 0; this.target = 0; this.seen.clear(); this.early.clear();
  }

  step(view: PadView, c: DriveCtx): DriveOut {
    for (const e of c.foes) {
      const o = this.seen.get(e[0]);
      if (!o) this.seen.set(e[0], { x: e[2], z: e[3], vx: 0, vz: 0 });
      else {
        o.vx = (e[2] - o.x) / DT; o.vz = (e[3] - o.z) / DT; o.x = e[2]; o.z = e[3];
        // nhảy chỗ (dịch chuyển, hồi sinh) không phải là đang chạy
        if (Math.hypot(o.vx, o.vz) > 15) o.vx = o.vz = 0;
      }
    }
    const me = c.self, def = CLASSES[me.cls].skills, stick = Math.hypot(view.x, view.y);
    const move = camDir(view.x, view.y, c.camYaw), over = Math.hypot(move.x, move.z);
    if (over > 1) { move.x /= over; move.z /= over; }
    const hint = stick > 0.1 ? Math.atan2(move.x, move.z) : me.yaw;

    this.t += DT;
    let ring: DriveOut['ring'] = null, pressedB = false, b = 0;
    for (let k = 0; k < BITS.length; k++) {
      let fresh = 0;
      while (view.takePress(k)) fresh++;
      if (fresh && AIMS.includes(k)) this.owner = k;
      if (c.vote && (k === PAD.b || k === PAD.q)) {
        this.armed.delete(k);
        if (fresh) this.ballot = k; else if (this.ballot === k && !view.held(k)) this.ballot = -1;
        if (this.ballot === k) b |= k === PAD.b ? BTN.SAVE : BTN.SLAY;
        continue;
      }
      const slot = SLOT_AT[k], placed = slot && !me.carry && !(me.st & (PF.GHOST | PF.HEN)) && def[slot].range !== undefined;
      if (placed) {
        let a = this.armed.get(k);
        if (fresh && !a) this.armed.set(k, (a = { x: 0, y: 0, cancel: false }));
        if (!a) continue;
        if (this.owner === k) {
          if (view.ax || view.ay) { a.x = view.ax; a.y = view.ay; a.cancel = false; } else if (a.x || a.y) a.cancel = true; // kéo về giữa = thôi
        }
        const at = this.aim(c, slot, a.x, a.y, hint), sh = def[slot].shape;
        if (view.held(k)) { if (!a.cancel) ring = { ...at, r: sh?.k === 'circle' ? sh.r : 0.7, slot }; continue; }
        this.armed.delete(k);
        if (a.cancel) continue;
        this.early.press(slot, this.t); this.drag[slot] = { x: a.x, y: a.y };
        continue;
      }
      if (slot) { if (fresh) this.early.press(slot, this.t); continue; }
      if (k === PAD.b && tapsB(me.cls)) { if (fresh) this.early.press('b', this.t, keepFor(me.cls, 'b')); continue; }
      this.queued[k] = Math.min(3, this.queued[k] + fresh);
      const was = this.last & BITS[k];
      if (this.queued[k] > 0) {
        if (!was) { b |= BITS[k]; this.queued[k]--; if (k === PAD.b) pressedB = true; }
      } else if (view.held(k)) b |= BITS[k];
    }
    if (!c.vote) this.ballot = -1;
    const free = !me.carry && !(me.st & (PF.DOWN | PF.STUN | PF.STUCK | PF.GHOST | PF.HEN));
    const cast = this.early.take(this.t, (s) => free && !(this.last & BIT[s]) && (c.ready?.(s) ?? true));
    if (cast) b |= BIT[cast];
    this.last = b;

    // một Input chỉ có một điểm ngắm: chiêu vừa ra được ưu tiên
    const manual = this.owner === PAD.main && view.held(PAD.main);
    let at: V2 | null = !cast ? null : cast !== 'b' && def[cast].range === undefined ? this.ahead(me, hint, 1) : this.aim(c, cast, this.drag[cast].x, this.drag[cast].y, hint);
    if (!at && pressedB) at = this.aim(c, 'b', 0, 0, hint);
    if (!at && b & BTN.A) at = this.aim(c, 'a', manual ? view.ax : 0, manual ? view.ay : 0, hint);
    if (!at && b & BTN.B) at = this.aim(c, 'b', 0, 0, hint);
    if (!(b & BTN.A)) this.target = 0;
    if (cast && cast !== 'b') this.face = 0.45; else if (b & (BTN.A | BTN.B)) this.face = Math.max(this.face, 0.2);
    if (b & BTN.USE && c.grab) this.grabT = 0.3;

    this.chop = free && !!this.tree(c, hint) && !c.foes.some((e) => Math.hypot(e[2] - me.x, e[3] - me.z) <= this.reach(def.a) + 0.6);
    let yaw = me.yaw;
    const toward = (p: V2) => Math.atan2(p.x - me.x, p.z - me.z);
    const goal = at ?? this.ahead(me, hint, 4);
    if (this.face > 0) yaw = at ? toward(at) : me.yaw;
    else if (this.grabT > 0 && c.grab) yaw = toward(c.grab);
    else if (stick > 0.1) yaw = me.yaw + turnTo(me.yaw, hint) * Math.min(1, DT * 14);
    this.face = Math.max(0, this.face - DT); this.grabT = Math.max(0, this.grabT - DT);
    return { i: { b, mx: r2(move.x), mz: r2(move.z), yaw: Math.round(yaw * 1000) / 1000, ax: r2(goal.x), az: r2(goal.z) }, ring };
  }

  private ahead(me: V2, yaw: number, d: number): V2 { return { x: me.x + Math.sin(yaw) * d, z: me.z + Math.cos(yaw) * d }; }

  /** đồ vật chưa dùng gần nhất và gần hướng đang chỉ, trong tầm và không bị tường che */
  private mark(c: DriveCtx, kind: ObjDef['kind'], reach: number, hint: number): V2 | null {
    const me = c.self;
    let best: V2 | null = null, bs = Infinity;
    for (const o of c.objs ?? []) {
      if (o.kind !== kind || o.st !== 0) continue;
      const d = Math.hypot(o.x - me.x, o.z - me.z);
      // cây tự chắn tầm nhìn tới gốc của nó: nhìn tới mặt ngoài của thân
      const k = kind === 'tree' ? Math.max(0, 1 - 0.8 / Math.max(0.01, d)) : 1;
      if (d > reach + 0.6 || !c.world.los(me, { x: me.x + (o.x - me.x) * k, z: me.z + (o.z - me.z) * k })) continue;
      const s = d + Math.abs(turnTo(hint, Math.atan2(o.x - me.x, o.z - me.z))) * 2;
      if (s < bs) { bs = s; best = { x: o.x, z: o.z }; }
    }
    return best;
  }

  /** Quả cầu nằm ngay trước mặt mà chưa con nào áp sát hơn: người chơi đã bước tới nó là muốn đánh nó, đừng quay đòn sang quái ở xa. */
  private ball(c: DriveCtx, hint: number): V2 | null {
    const me = c.self, far = (x: number, z: number) => Math.hypot(x - me.x, z - me.z);
    for (const o of c.objs ?? []) {
      if (o.kind !== 'ball' || o.st !== 0 || o.id === c.rolling) continue;
      const d = far(o.x, o.z);
      if (d <= BALL.r + 1.4 && Math.abs(turnTo(hint, Math.atan2(o.x - me.x, o.z - me.z))) < 1.4 && !c.foes.some((e) => far(e[2], e[3]) < d)) return { x: o.x, z: o.z };
    }
    return null;
  }
  /** cây gần nhất đánh tới được; đánh xa cũng chỉ tự ngắm cây trong 6 m, kẻo bấm bừa là hết cây của sân */
  private tree(c: DriveCtx, hint: number): V2 | null { return this.mark(c, 'tree', Math.min(6, this.reach(CLASSES[c.self.cls].skills.a)), hint); }
  private reach(d: SkillDef): number { return d.range ?? (d.shape?.k === 'cone' ? d.shape.r + 1.5 : d.shape?.k === 'line' ? d.shape.l + 0.7 : 6); }

  /** điểm ngắm của một chiêu: kéo (ax, ay) thì ngắm tay, không thì tự ngắm */
  private aim(c: DriveCtx, slot: Slot, ax: number, ay: number, hint: number): V2 {
    const me = c.self, d: SkillDef = me.carry ? { ...CLASSES[me.cls].skills.a, range: THROW.range, shape: undefined } : CLASSES[me.cls].skills[slot];
    /** chiêu đặt vùng: kéo dài bao nhiêu thì xa bấy nhiêu */
    const placed = d.range !== undefined && d.shape?.k === 'circle';
    const reach = this.reach(d);
    /** chiêu chạy theo đường thẳng tầm xa: chọn hướng qua nhiều quái nhất */
    const lane = d.range !== undefined && d.shape?.k === 'line' && !d.lunge ? d.shape : null;
    if (ax || ay) {
      const v = camDir(ax, ay, c.camYaw), l = Math.hypot(v.x, v.z) || 1, k = (placed ? Math.min(1, l) * reach : reach) / l;
      return { x: me.x + v.x * k, z: me.z + v.z * k };
    }
    if (CLASSES[me.cls].tie && !me.carry && (slot === 'b' || slot === 'q')) {
      let best: SnapPlayer | null = slot === 'q' ? me : null;
      for (const q of c.players) {
        if (q.id === me.id || q.ho || q.st & (PF.DOWN | PF.GHOST | PF.AWAY) || Math.hypot(q.x - me.x, q.z - me.z) > reach) continue;
        if (!best || q.hp / q.mhp < best.hp / best.mhp) best = q;
      }
      return best ? { x: best.x, z: best.z } : { x: me.x, z: me.z };
    }
    // ném thùng: phiến đá còn trống gần hướng đang chỉ
    if (me.carry) { const p = this.mark(c, 'plate', reach, hint); if (p) return p; }
    // Orpheus đang dẫn bóng: không tự ngắm về phía khiến mình ngoảnh lại nhìn họ
    const shades = CLASSES[me.cls].beat ? c.players.filter((q) => q.st & PF.SHADE) : [];
    let best: SnapEnemy | null = null, bs = Infinity, keep: SnapEnemy | null = null, ks = Infinity;
    for (const e of c.foes) {
      // cọp trả ơn và hồn cọp: không đánh được
      if (ENEMY_KINDS[e[1]] === 'tiger' && e[6] & EF.IMMUNE) continue;
      const dist = Math.hypot(e[2] - me.x, e[3] - me.z);
      if (dist > reach + 0.6 || !c.world.los(me, { x: e[2], z: e[3] })) continue;
      const to = Math.atan2(e[2] - me.x, e[3] - me.z);
      if (shades.some((q) => Math.abs(turnTo(to, Math.atan2(q.x - me.x, q.z - me.z))) <= ORPHEUS.half + 0.1)) continue;
      // gần và gần hướng đang chỉ; quái còn khiên hay chưa trồi lên xong để sau cùng
      let s = dist + Math.abs(turnTo(hint, Math.atan2(e[2] - me.x, e[3] - me.z))) * 2 + (e[6] & (EF.IMMUNE | EF.SPAWN) ? 20 : 0) - (RANK[ENEMY_KINDS[e[1]]] ?? 0);
      // chiêu đặt vùng: chỗ đông quái đáng hơn chỗ gần
      if (placed) for (const f of c.foes) if (f !== e && Math.hypot(f[2] - e[2], f[3] - e[3]) <= (d.shape as { r: number }).r) s -= 3;
      if (lane) for (const f of c.foes) if (f !== e && inShape(lane, me.x, me.z, Math.atan2(e[2] - me.x, e[3] - me.z), f[2], f[3], 0.5)) s -= 3;
      if (s < bs) { bs = s; best = e; }
      if (e[0] === this.target) { keep = e; ks = s; }
    }
    if (slot === 'a') {
      if (keep && ks < bs + 1.5) best = keep;
      const ball = me.carry ? null : this.ball(c, hint);
      this.target = ball ? 0 : best?.[0] ?? 0;
      if (ball) return ball;
    }
    if (best) {
      const v = this.seen.get(best[0]), t = d.speed ? Math.min(0.6, Math.hypot(best[2] - me.x, best[3] - me.z) / d.speed) : d.delay ?? 0;
      return { x: best[2] + (v?.vx ?? 0) * t, z: best[3] + (v?.vz ?? 0) * t };
    }
    // hết quái: cung thủ ngắm cần gạt xa, pháp sư hệ lửa ngắm chậu chưa cháy, ai cũng ngắm cây ở gần
    const thing = slot === 'a' && !me.carry ? CLASSES[me.cls].pull ? this.mark(c, 'lever', 22, hint) : CLASSES[me.cls].elem && me.el === 'fire' ? this.mark(c, 'brazier', 14, hint) : null : null;
    return thing ?? (slot === 'a' && !me.carry ? this.tree(c, hint) : null) ?? this.ahead(me, hint, placed ? reach * 0.6 : reach);
  }
}
