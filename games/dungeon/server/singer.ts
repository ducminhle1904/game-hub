// Bóng Áo Trắng: đứng xa hát vào một người, có dải sáng nối tới. Trúng đòn nào cũng ngắt, khuất sau cột đá cũng ngắt; hát trọn thì người đó thành gà. Không gây sát thương.
import { ENEMIES, LEVEL, SINGER, SMOKE } from '../shared/config.ts';
import { isHen } from '../shared/smoke.ts';
import { ACT } from '../shared/types.ts';
import type { GameEvent } from '../shared/types.ts';
import { visible } from './foes.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';
import type { Smoke } from './smoke.ts';

interface Song { who: number; t: number; until: number }

export class Singer implements Part {
  /** đếm cho máy đo: số bài hát, số bài bị ngắt, số bài hát trọn */ readonly tally = { sung: 0, cut: 0, done: 0 };
  private s: Sim; private foes: Foes; private smoke: Smoke;
  constructor(s: Sim, foes: Foes, smoke: Smoke) { this.s = s; this.foes = foes; this.smoke = smoke; foes.brains.set('singer', (f, p, dt) => this.think(f, p, dt)); }

  private live(): Foe[] { return [...this.s.foes.values()].filter((f) => f.ai.song); }
  /** Con nào đang hát mà chết, choáng, thành gà, thành lợn thì `think` không còn chạy tới: dọn ở đây. */
  tick(): void { for (const f of this.live()) if (f.dead || f.ai.songAt !== this.s.now) this.stop(f, false); }
  onHit(e: Extract<GameEvent, { k: 'hit' }>): void {
    const f = e.dmg > 0 ? this.s.foes.get(e.id) : undefined;
    if (f?.kind === 'singer' && f.ai.song) this.stop(f, true);
  }
  private stop(f: Foe, hit: boolean): void {
    const s = this.s, q: Song = f.ai.song;
    f.ai.song = undefined; f.ai.next = s.now + ENEMIES.singer.cd * (f.ai.haste ?? 1);
    this.tally.cut++;
    if (hit) f.stun = Math.max(f.stun, s.now + SINGER.dazed);
    s.ev({ k: 'fox', what: 'song', id: f.id, x: f.x, z: f.z, t: s.now, dur: 0, n: q.who });
  }
  private think(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, foes = this.foes, q: Song | undefined = ai.song;
    f.act = ACT.IDLE;
    if (q) {
      const who = s.alive().find((o) => o.id === q.who);
      if (!who || isHen(who.m) || who.hiddenUntil > s.now || !s.world.los(f, who.m)) return this.stop(f, false);
      foes.turn(f, who.m.x, who.m.z, 9, dt);
      f.act = ACT.CAST; ai.songAt = s.now;
      if (s.now < q.until) return;
      ai.song = undefined; ai.next = s.now + ENEMIES.singer.cd * ai.haste;
      this.tally.done++;
      s.ev({ k: 'fox', what: 'song', id: f.id, x: f.x, z: f.z, t: s.now, dur: 0, n: -q.who });
      this.smoke.hero(who, SINGER.hen);
      return;
    }
    if (!p) return;
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), [near, far] = SINGER.keep;
    foes.turn(f, p.m.x, p.m.z, 7, dt);
    if (s.now >= ai.next && this.live().length < SINGER.at) {
      // người vừa làm gà thì hát cũng vô ích: chọn người khác thấy được, gần nhất
      const to = visible(s.alive(), s.now, false).filter((o) => !isHen(o.m) && s.now >= o.henAt + SMOKE.again && Math.hypot(o.m.x - f.x, o.m.z - f.z) <= ENEMIES.singer.reach && s.world.los(f, o.m))
        .sort((a, b) => Math.hypot(a.m.x - f.x, a.m.z - f.z) - Math.hypot(b.m.x - f.x, b.m.z - f.z))[0];
      if (to) {
        const dur = ENEMIES.singer.windup * LEVEL.windup[s.level];
        ai.song = { who: to.id, t: s.now, until: s.now + dur } satisfies Song; ai.songAt = s.now;
        f.act = ACT.CAST; this.tally.sung++;
        s.ev({ k: 'fox', what: 'song', id: f.id, x: f.x, z: f.z, t: s.now, dur, n: to.id });
        return;
      }
    }
    if (d < near) foes.retreat(f, p.m, dt);
    else if (d > far || !s.world.los(f, p.m)) foes.go(f, p, 1, dt);
  }
  /** cả nhóm gục hay vào lại: báo lại bài đang hát */
  resync(p: Player): void { for (const f of this.live()) { const q: Song = f.ai.song; this.s.evTo(p, { k: 'fox', what: 'song', id: f.id, x: f.x, z: f.z, t: q.t, dur: q.until - q.t, n: q.who }); } }
}
