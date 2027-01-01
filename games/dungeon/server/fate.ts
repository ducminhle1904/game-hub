// Số phận con cọp: cuộc bỏ phiếu cứu hay giết, và hai phần thưởng theo cả lượt. Phần thưởng suy từ `fate` nên qua tầng, vào lại, khởi động lại server đều còn.
import { DOWN, FOX, HEART_CHEST, TIGER } from '../shared/config.ts';
import type { ChapterId } from '../shared/chapters.ts';
import { BTN } from '../shared/types.ts';
import type { Fate, GameEvent, ObjDef } from '../shared/types.ts';
import type { Player } from './player.ts';
import type { Sim } from './sim.ts';

const V = TIGER.vote;

/** Nanh Cọp: hệ số sát thương của cả nhóm, mỗi chương một số */
export const fangOf = (fate: Fate | undefined, ch: ChapterId): number => (fate !== 'slain' ? 1 : ch === 4 ? FOX.debt.fang : TIGER.fang);
/** Rương tim của chương 3: máu tối đa thêm của mỗi người. Ở tầng 1 phải mở rương đã, xuống tầng sau thì luôn có. */
export const heartOf = (fate: Fate | undefined, ch: ChapterId, n: number, objs: Iterable<ObjDef>): number => {
  if (fate !== 'saved' || ch !== 3) return 0;
  if (n > 1) return TIGER.heart;
  for (const o of objs) if (o.kind === 'chest' && o.v === HEART_CHEST && o.st === 1) return TIGER.heart;
  return 0;
};

/** Số phận của chương 4 lúc bắt đầu lượt: theo số đông người từng chọn, hoà thì cứu, không ai từng chọn thì để trống. */
export function debtOf(players: readonly Pick<Player, 'tiger'>[]): Fate | undefined {
  const of = (f: Fate) => players.filter((p) => p.tiger === f).length, saved = of('saved'), slain = of('slain');
  return saved + slain ? (slain > saved ? 'slain' : 'saved') : undefined;
}

export interface Verdict { fate: Fate; /** người ra tay: bỏ phiếu sau cùng cho bên thắng; không ai chọn thì null */ by: Player | null }
/** Một cuộc bỏ phiếu. Chỉ người còn nối và còn đứng mới có phiếu; người vừa rớt được chờ như chưa bỏ phiếu; cả nhóm rớt mạng thì đồng hồ đứng chờ. */
export class Ballot {
  /** theo thứ tự bỏ phiếu, đổi phiếu thì xuống cuối */ private votes = new Map<number, Fate>();
  private held = new Map<number, { fate: Fate; t: number }>();
  private left: number = V.idle; private begun = false;
  private s: Sim; private bone: ObjDef; private blade: ObjDef;
  constructor(s: Sim, bone: ObjDef, blade: ObjDef) { this.s = s; this.bone = bone; this.blade = blade; this.announce(); }

  tick(dt: number): Verdict | null {
    const s = this.s, here = s.all().filter((p) => !p.awaySince);
    if (!here.length) return null;
    // ngã cùng lúc với cọp thì cả nhóm được đỡ dậy, không tính là gục hết
    if (here.every((p) => p.life !== 'up')) for (const p of here) s.standUp(p, DOWN.clearHp, null);
    const voters = s.alive(), lost = s.all().some((p) => p.life === 'up' && p.awaySince && s.now - p.awaySince < V.seat);
    let cast = false;
    for (const p of s.party()) cast = this.hold(p, dt) || cast;
    this.show();
    if (cast && !this.begun) { this.begun = true; this.left = Math.min(this.left, V.first); }
    if (cast) this.announce();
    this.left -= dt;
    if (this.left > 0 && (lost || !(voters.length && voters.every((p) => this.votes.has(p.id))))) return null;
    return this.count(voters);
  }
  /** Giữ E cạnh một món; đủ lâu thì thành phiếu. Trả true khi phiếu vừa đổi. */
  private hold(p: Player, dt: number): boolean {
    const o = this.reach(p), fate: Fate = o === this.bone ? 'saved' : 'slain', h = this.held.get(p.id);
    if (!o) { if (h) this.held.delete(p.id); return false; }
    if (!h || h.fate !== fate) { this.held.set(p.id, { fate, t: dt }); return false; }
    h.t += dt;
    if (h.t < V.hold - 1e-9 || this.votes.get(p.id) === fate) return false;
    this.votes.delete(p.id); this.votes.set(p.id, fate);
    return true;
  }
  private reach(p: Player): ObjDef | null {
    if (!p.active || p.reviving || p.carry >= 0 || !p.last) return null;
    if (p.last.b & (BTN.SAVE | BTN.SLAY)) return p.last.b & BTN.SAVE ? this.bone : this.blade;
    if (!(p.last.b & BTN.USE)) return null;
    const far = (o: ObjDef) => Math.hypot(o.x - p.m.x, o.z - p.m.z), a = far(this.bone), b = far(this.blade);
    return Math.min(a, b) > V.reach ? null : a <= b ? this.bone : this.blade;
  }
  /** phần trăm đã giữ hiện trên món, như lúc trộm chìa */
  private show(): void {
    for (const [o, fate] of [[this.bone, 'saved'], [this.blade, 'slain']] as const) {
      let t = 0;
      for (const [id, h] of this.held) if (h.fate === fate && this.votes.get(id) !== fate) t = Math.max(t, h.t);
      const v = Math.min(100, Math.floor((t / V.hold) * 10) * 10);
      if (v !== o.v) this.s.setObj(o, 0, v);
    }
  }
  /** Đa số thắng, hoà hay không ai chọn thì cứu. */
  private count(voters: Player[]): Verdict {
    const of = (f: Fate) => [...this.votes].filter(([id, v]) => v === f && voters.some((p) => p.id === id)).map(([id]) => id);
    const save = of('saved'), slay = of('slain'), fate: Fate = slay.length > save.length ? 'slain' : 'saved', last = (fate === 'slain' ? slay : save).at(-1);
    return { fate, by: voters.find((p) => p.id === last) ?? null };
  }
  event(fate?: Fate): Extract<GameEvent, { k: 'fate' }> { return { k: 'fate', fate, votes: [...this.votes], ends: this.s.now + this.left }; }
  private announce(): void { this.s.ev(this.event()); }
  drop(p: Player): void { this.votes.delete(p.id); this.held.delete(p.id); this.announce(); }
}
