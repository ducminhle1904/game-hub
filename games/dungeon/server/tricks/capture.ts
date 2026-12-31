// Bịt Mắt: Kẻ Dắt Hồn bắt một người, dắt trong bóng tối, đánh một mình rồi dò tiếng tìm đường về.
import { MAX_FOES, MOVE } from '../../shared/config.ts';
import { BLIND, CUES } from '../../shared/tricks.ts';
import { PF } from '../../shared/types.ts';
import type { EnemyKind, FloorRoom, Pockets, V2 } from '../../shared/types.ts';
import { inside } from '../encounters.ts';
import type { Foes } from '../foes.ts';
import type { Player } from '../player.ts';
import type { Foe, Sim, Trick } from '../sim.ts';
import type { Coffin } from './coffin.ts';
import { pickVictim } from './director.ts';
import type { Mimic } from './mimic.ts';

const GATE_R = 1.3, CUE_GAP = 1.2, FREE_HEAL = 0.3, LATE_HP = 0.4;

export const centre = (r: FloorRoom): V2 => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
/** Chỗ trống cách `at` từ min tới max mét, không xuyên tường; `r`: phải nằm trong phòng này. */
export function freeNear(s: Sim, at: V2, min: number, max: number, r?: FloorRoom | null): V2 {
  for (let k = 0; k < 32; k++) {
    const a = s.rand() * 6.283, d = min + s.rand() * (max - min), q = { x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d };
    if ((!r || inside(r, q, MOVE.radius)) && s.world.free(q.x, q.z, MOVE.radius) && s.world.los(at, q)) return q;
  }
  return { x: at.x, z: at.z };
}
/** Chỗ về cõi chung: cạnh đồng đội, không còn ai thì giữa phòng đang đánh (hoặc phòng `last`). */
export function homeSpot(s: Sim, p: Player, last: FloorRoom | null): V2 {
  const act = s.active, mate = s.alive().find((q) => q !== p && (!act || inside(act, q.m))) ?? s.all().find((q) => q !== p && !q.awaySince && (!act || inside(act, q.m)));
  const r = act ?? (mate ? null : last);
  return freeNear(s, mate?.m ?? (r ? centre(r) : s.floor.spawn[0]), mate ? 1 : 0, mate ? 2 : 3, r);
}

type Phase = 'warn' | 'led' | 'cell' | 'maze';

export class Capture implements Trick {
  readonly id = 'blind' as const;
  on = false;
  phase: Phase = 'warn';
  victim: Player | null = null;
  /** ba tiếng theo thứ tự nghe lúc bị dắt: về thì dò ngược lại */ cues: number[] = [];
  /** số cổng đã qua */ passed = 0;
  /** đổi mỗi lần xáo cổng */ round = 0;
  private room: FloorRoom | null = null;
  private at = 0; private arrived = 0; private said = 0;
  private wave = 0; private pack: Foe[] = [];
  /** quái của đợt này còn chờ chỗ để hiện */ private due: EnemyKind[] = [];
  private cueAt = 0; private cueI = 0; private lit = 0; private shown = false;
  private guideAt = new Map<number, number>();
  private eyes = new Set<number>();
  private s: Sim; private foes: Foes; private to: { coffin: Coffin; mimic: Mimic };
  constructor(s: Sim, foes: Foes, to: { coffin: Coffin; mimic: Mimic }) { this.s = s; this.foes = foes; this.to = to; }

  private get pocket(): NonNullable<Pockets['cell']> { return this.s.floor.pockets.cell!; }

  can(r: FloorRoom): boolean {
    return !this.on && !!this.s.floor.pockets.cell && r.kind === 'fight' && this.s.alive().some((p) => p.hp >= p.mhp * BLIND.minHp && !p.reviving && p.carry < 0);
  }
  start(r: FloorRoom): void {
    const s = this.s, p = this.can(r) ? pickVictim(s) : null;
    if (!p) return;
    this.on = true; this.phase = 'warn'; this.victim = p; this.room = r; this.at = s.now + BLIND.warn;
    s.ev({ k: 'bell', id: p.id, ...freeNear(s, p.m, 3, 5, r), t1: this.at, how: 'cell' });
  }

  tick(): void {
    const s = this.s;
    // Mắt Đêm giữ tới hết tầng, kể cả sau wipe
    if (this.eyes.size) for (const q of s.party()) if (this.eyes.has(q.id) && !(q.fx & PF.EYE)) s.flag(q, PF.EYE, true);
    const p = this.victim;
    if (!this.on || !p) return;
    if (this.phase === 'warn') {
      if (!p.active || s.active !== this.room) this.on = false;
      else if (s.now >= this.at) this.lead(p);
      return;
    }
    if (p.awaySince) return this.home(p, 'late');
    if (this.phase === 'led') {
      if (this.said < this.cues.length && s.now >= this.at - BLIND.led + (this.said + 0.5) * (BLIND.led / BLIND.cues))
        s.evTo(p, { k: 'cue', n: this.cues[this.said++], x: p.m.x, z: p.m.z, led: true, obj: -1 });
      if (s.now >= this.at) this.arrive(p);
      return;
    }
    if (s.now >= this.arrived + BLIND.limit) return this.home(p, 'late');
    if (this.phase === 'cell') this.fight(p);
    else this.maze(p);
  }
  private lead(p: Player): void {
    const s = this.s, c = this.pocket, from = { x: p.m.x, z: p.m.z };
    const bag = CUES.map((_, i) => i);
    this.cues = Array.from({ length: BLIND.cues }, () => bag.splice(Math.floor(s.rand() * bag.length), 1)[0]);
    this.said = this.passed = this.wave = 0; this.pack = []; this.due = []; this.guideAt.clear(); this.shown = false;
    this.phase = 'led'; this.at = s.now + BLIND.led;
    s.setObj(s.obj(c.door), 1);
    for (const id of c.gates) s.setObj(s.obj(id), 0);
    s.place(p, c.realm, c.at);
    s.ev({ k: 'taken', id: p.id, ...from });
    s.mind(p, { hold: 'led', obj: -1, sight: 0, until: this.at, left: 0 });
    s.ev({ k: 'trick', what: 'blind', on: true, id: p.id });
  }
  private arrive(p: Player): void {
    this.phase = 'cell'; this.arrived = this.s.now;
    this.s.mind(p, { hold: '', sight: BLIND.sight, until: this.arrived + BLIND.limit });
    this.s.ev({ k: 'room', id: this.pocket.room, what: 'enter', n: 0 });
  }

  private fight(p: Player): void {
    const s = this.s, c = this.pocket, waves = BLIND.waves[p.cls];
    const dead = this.pack.filter((f) => f.dead).length;
    if (dead) {
      this.pack = this.pack.filter((f) => !f.dead);
      s.mind(p, { sight: p.mind.sight + BLIND.perKill * dead });
    }
    if (!this.due.length && !this.pack.length && this.wave < waves.length)
      this.due = Array.from({ length: waves[this.wave] }, (_, i): EnemyKind => (this.wave === 1 && i === 0 ? 'shooter' : 'minion'));
    // phòng đang đầy quái thì con nào có chỗ hiện trước, phần còn lại chờ
    const n = Math.min(this.due.length, MAX_FOES - s.foes.size);
    if (n > 0) {
      const r = s.room(c.room), first = this.due.length === waves[this.wave];
      for (const kind of this.due.splice(0, n)) {
        const a = freeNear(s, p.m, 4, 7, r);
        this.pack.push(this.foes.spawn(kind, a.x, a.z, r.id));
      }
      if (first) s.ev({ k: 'room', id: r.id, what: 'wave', n: this.wave + 1 });
      if (!this.due.length) this.wave++;
    } else if (!this.due.length && !this.pack.length && s.obj(c.door).st === 1) {
      s.ev({ k: 'room', id: c.room, what: 'clear', n: 0 });
      s.setObj(s.obj(c.door), 0);
    }
    if (s.obj(c.door).st === 0 && inside(s.room(c.maze), p.m)) {
      this.phase = 'maze';
      s.mind(p, { left: BLIND.cues, sight: BLIND.mazeSight });
      this.shuffle();
    }
  }
  /** số chỗ phòng giam đang chờ: đợt quái ở phòng chính nhường cho nó */
  owed(): number {
    if (!this.on || this.phase !== 'cell') return 0;
    return this.due.length || (this.pack.length ? 0 : (BLIND.waves[this.victim!.cls][this.wave] ?? 0));
  }
  /** cổng mang tiếng cần tìm ở lượt này */
  rightGate(): number { return this.lit; }
  private shuffle(): void {
    const s = this.s, c = this.pocket, want = this.cues[this.cues.length - 1 - this.passed];
    const rest = CUES.map((_, i) => i).filter((i) => i !== want), sounds = [want];
    while (sounds.length < c.gates.length) sounds.push(rest.splice(Math.floor(s.rand() * rest.length), 1)[0]);
    const ids = [...c.gates];
    sounds.forEach((n, k) => {
      const id = ids.splice(Math.floor(s.rand() * ids.length), 1)[0];
      if (!k) this.lit = id;
      s.setObj(s.obj(id), 1, n);
    });
    this.round++; this.cueI = 0; this.cueAt = s.now + 0.3; this.shown = false;
  }
  private maze(p: Player): void {
    const s = this.s, c = this.pocket;
    if (s.now >= this.cueAt) {
      const o = s.obj(c.gates[this.cueI++ % c.gates.length]);
      this.cueAt = s.now + CUE_GAP;
      s.evTo(p, { k: 'cue', n: o.v, x: o.x, z: o.z, led: false, obj: o.id });
    }
    // chỉ đường: đồng đội bấm G (sáng một lúc) hoặc quá lâu (sáng luôn)
    const right = s.obj(this.lit), glow = s.now >= this.arrived + BLIND.help || (this.shown && s.now < this.at);
    if (right.st !== (glow ? 2 : 1)) s.setObj(right, glow ? 2 : 1);
    const g = c.gates.map((id) => s.obj(id)).find((o) => Math.hypot(p.m.x - o.x, p.m.z - o.z) <= GATE_R);
    if (!g) return;
    const ok = g.id === this.lit;
    if (ok) this.passed++;
    const left = BLIND.cues - this.passed;
    s.ev({ k: 'gate', id: p.id, ok, left });
    s.place(p, c.realm, c.mazeAt);
    if (ok && !left) return this.escape(p);
    s.mind(p, { left });
    this.shuffle();
    if (!ok) s.hurtPlayer(p, BLIND.wrongDmg, { pure: true });
  }
  marked(q: Player, _at: V2, _foe: number): void {
    const s = this.s, p = this.victim;
    if (!this.on || this.phase !== 'maze' || !p || q === p || s.now < (this.guideAt.get(q.id) ?? 0)) return;
    this.guideAt.set(q.id, s.now + BLIND.guideCd);
    this.shown = true; this.at = s.now + BLIND.guide;
    s.setObj(s.obj(this.lit), 2);
    s.ev({ k: 'guide', by: q.id, id: p.id, obj: this.lit });
  }

  private escape(p: Player): void {
    if (this.to.mimic.swap(p)) return this.end(p);
    this.home(p, 'free');
    this.s.heal(p, p.mhp * FREE_HEAL, null);
    this.eyes.add(p.id);
    this.s.flag(p, PF.EYE, true);
  }
  /** Dọn phòng giam và mê lộ; không đụng chỗ đứng của nạn nhân. */
  private end(p: Player): void {
    const s = this.s, c = this.pocket;
    this.on = false; this.victim = null; this.pack = []; this.due = [];
    this.foes.clearRoom(c.room);
    s.setObj(s.obj(c.door), 1);
    for (const id of c.gates) s.setObj(s.obj(id), 0);
    s.ev({ k: 'trick', what: 'blind', on: false, id: p.id });
  }
  private home(p: Player, how: 'free' | 'late'): void {
    const s = this.s;
    this.end(p);
    s.place(p, 0, homeSpot(s, p, this.room));
    s.mind(p, { hold: '', obj: -1, sight: 0, until: 0, left: 0 });
    s.ev({ k: 'back', id: p.id, x: p.m.x, z: p.m.z, how });
  }

  fell(p: Player): boolean {
    if (!this.on || p !== this.victim || this.phase === 'warn') return false;
    p.hp = Math.round(p.mhp * LATE_HP);
    this.end(p);
    this.s.mind(p, { sight: 0, until: 0, left: 0 });
    if (!this.to.coffin.lock(p)) {
      this.s.place(p, 0, homeSpot(this.s, p, this.room));
      this.s.mind(p, { hold: '', obj: -1 });
      this.s.ev({ k: 'back', id: p.id, x: p.m.x, z: p.m.z, how: 'late' });
    }
    return true;
  }
  left(p: Player): void {
    this.eyes.delete(p.id);
    if (!this.on || p !== this.victim) return;
    if (this.phase === 'warn') { this.on = false; this.victim = null; }
    else this.end(p);
  }
  wiped(): void {
    const p = this.victim;
    if (!this.on || !p) return;
    if (this.phase === 'warn') { this.on = false; this.victim = null; }
    else this.end(p);
  }
}
