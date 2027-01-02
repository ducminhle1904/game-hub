// Luật khói của Hang Cáo: lư hương trúng đòn hay được bấm E thì một nhịp sau phun khói, ai đứng trong vòng cũng thành gà, cả quái lẫn người.
// Đồng hồ làm gà của người nằm ở `MoveState.hen` nên máy mình đoán được lúc hết. Câu đố Chui Lỗ ở puzzle-burrow.ts.
import { ENEMIES, SMOKE } from '../shared/config.ts';
import { inSmoke, isHen, potRest, smoking } from '../shared/smoke.ts';
import type { ObjDef } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import { dropCarry } from './items.ts';
import type { Game } from './game.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';
import { release } from './skills.ts';

export class Smoke implements Part {
  readonly censers: ObjDef[];
  /** đếm cho máy đo: lần người đánh lư, lượt quái và lượt người hoá gà */ readonly tally = { lit: 0, foes: 0, heroes: 0 }; readonly by = new Set<number>();
  private hens = new Set<number>(); private taught = false;
  /** trùm đứng trong khói: luật của nó tự lo (server/fox.ts) */ caught?: (f: Foe, o: ObjDef) => void;
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; this.censers = s.floor.objs.filter((o) => o.kind === 'censer').map((o) => s.obj(o.id)); }

  /** Cửa Hang: ba lính đứng quanh lư. Chúng thành gà (hay bị đánh chết bằng tay) là cửa mở. */
  private teach(): void {
    const s = this.s, S = s.floor.smoke!;
    if (!this.taught) {
      this.taught = true;
      for (const p of S.row) { const f = this.foes.spawn('minion', p.x, p.z, S.rooms[0], true); f.ai.hold = true; f.yaw = Math.atan2(s.floor.spawn[0].x - p.x, s.floor.spawn[0].z - p.z); }
    }
    const gate = s.obj(S.gate);
    if (gate.st === 0 || s.done.size) return;
    // thành gà thì thôi đứng yên: chạy loạn, hết làm gà thì đánh như lính thường
    const row = [...s.foes.values()].filter((f) => !f.dead && f.room === S.rooms[0]);
    if (row.every((f) => (f.hen ?? 0) > s.now)) s.setObj(gate, 0);
  }

  struck(o: ObjDef, by: Player | null): void { if (o.kind === 'censer') this.light(o, by); }
  use(p: Player, o: ObjDef): boolean { if (o.kind !== 'censer') return false; this.light(o, p); return true; }
  private light(o: ObjDef, by: Player | null): void {
    if (o.st !== 0) return;
    if (by) { this.tally.lit++; this.by.add(by.id); by.stats.combos++; }
    this.s.setObj(o, 1, this.s.now + SMOKE.delay);
  }

  tick(dt: number): void {
    const s = this.s, now = s.now;
    this.teach();
    for (const o of this.censers) {
      if (o.st === 1 && now >= o.v) s.setObj(o, 4, now + SMOKE.stay);
      else if (o.st === 4 && now >= o.v) s.setObj(o, 3, now + potRest(s.size));
      else if (o.st === 3 && now >= o.v) s.setObj(o, 0, 0);
      if (!smoking(o)) continue;
      for (const f of s.foes.values()) if (inSmoke(o, f)) { if (ENEMIES[f.kind].boss) this.caught?.(f, o); else this.foe(f); }
      for (const p of s.alive()) if (inSmoke(o, p.m)) this.hero(p);
    }
    for (const p of s.party()) {
      // rớt mạng thì không còn bước nào chạy đồng hồ hộ
      if (p.awaySince && p.m.hen) p.m.hen = Math.max(0, p.m.hen - dt);
      this.turned(p.id, isHen(p.m));
    }
    for (const id of this.hens) if (id < 0) { const f = s.foes.get(-id); this.turned(id, !!f && !f.dead && (f.hen ?? 0) > now); }
  }
  /** hết làm gà thì báo đúng một lần */
  private turned(id: number, on: boolean): void { if (!on && this.hens.delete(id)) this.s.ev({ k: 'hen', id, until: 0 }); }

  /** Lư nào sắp phun hay đang phun khói mà cách chỗ này dưới `r` m. */
  near(at: { x: number; z: number }, r: number): ObjDef | undefined {
    return this.censers.find((o) => (o.st === 1 || smoking(o)) && Math.hypot(at.x - o.x, at.z - o.z) < r);
  }

  /** Hoá gà một con quái; true = vừa thành gà. */
  foe(f: Foe): boolean {
    const s = this.s, now = s.now, d = ENEMIES[f.kind];
    if (f.dead || d.boss || f.held || f.immune || f.ai.ward || f.spawn > now || now < (f.henAt ?? -99) + SMOKE.again) return false;
    f.hen = now + (d.elite ? SMOKE.foe.elite : SMOKE.foe.dur); f.henAt = now;
    // đang là lợn của Circe thì khói thắng: không con nào vừa là lợn vừa là gà
    f.pig = f.lull = 0; f.lure = undefined;
    s.cancel(f); f.ai.state = 'idle'; f.ai.next = Math.max(f.ai.next ?? 0, f.hen + 0.5);
    if (f.room === s.floor.smoke!.rooms[0]) f.ai.hold = false;
    this.tally.foes++; this.hens.add(-f.id);
    s.ev({ k: 'hen', id: -f.id, until: f.hen });
    return true;
  }
  /** Hoá gà một người trong `dur` giây; true = vừa thành gà. Đang bay, gục, hay vừa là gà thì thôi. */
  hero(p: Player, dur: number = SMOKE.hero.dur): boolean {
    const s = this.s, now = s.now;
    if (!p.active || p.skyUntil > now || now < p.henAt + SMOKE.again) return false;
    // gà không có tay: rơi món đang khiêng, buông con đang nhấc, tuột dây sáng, hạ khiên
    dropCarry(s as Game, p); release(s as Game, p);
    p.tie = 0; p.blocking = p.beating = p.gazing = false; p.hiddenUntil = p.mirrorUntil = 0;
    p.m.hen = dur; p.henAt = now;
    this.tally.heroes++; this.hens.add(p.id);
    s.ev({ k: 'hen', id: p.id, until: now + dur });
    return true;
  }

  wiped(): void { for (const o of this.censers) if (o.st !== 0) this.s.setObj(o, 0, 0); this.hens.clear(); }
}
