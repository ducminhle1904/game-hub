// Trạng thái một người chơi trong lượt, phía server.
import { Player as BasePlayer } from '@hub/core/server/player.ts';
import { CLASSES } from '../shared/config.ts';
import { newMove } from '../shared/world.ts';
import type { ClassId, Elem, Fate, Input, Mind, MoveState, RunPlayer, RunStats, Slot, V2 } from '../shared/types.ts';

export type Life = 'up' | 'down' | 'ghost' | 'shade';
/** bóng đi theo Orpheus `by`: sống lại lúc `until`, bị ngoảnh nhìn thì về `back` (gục còn `left` giây) */
export interface Shade { by: number; since: number; until: number; back: 'down' | 'ghost'; left: number; seen: number }
export type Stats = Omit<RunStats, 'id' | 'name' | 'cls'>;
export const newStats = (): Stats => ({ dmg: 0, heal: 0, taken: 0, kills: 0, downs: 0, revives: 0, combos: 0 });

export class Player extends BasePlayer {
  cls: ClassId = 'warrior';
  /** đã chọn class hoặc được gán: không gán lại */ picked = false;
  boons: string[] = [];
  stats: Stats = newStats();
  /** lần gần nhất người này gặp cọp: hồ sơ trên máy họ gửi lên, hết lượt chương 3 thì theo lượt đó */ tiger?: Fate;

  m: MoveState = newMove({ x: 0, z: 0 });
  queue: Input[] = [];
  last: Input | null = null;
  ack = 0; lastQ = 0; credit = 0; idle = 0;

  life: Life = 'up';
  hp = 100; mhp = 100;
  /** máu tối đa thêm từ rương tim, Game đặt */ heart = 0;
  sh = 0; shUntil = 0;
  guard = 100; /** sát thương đã chặn, đầy `GUARD.charge` thì nạp Húc khiên */ charge = 0; brokenUntil = 0; blocking = false; waveAt = 0;
  cd: Record<Slot, number> = { a: 0, b: 0, q: 0, r: 0 };
  combo = 0; comboAt = 0;
  /** id quái đang nhấc trên đầu, 0 = không */ held = 0; heldUntil = 0;
  /** lần gần nhất bị hoá gà; còn là gà hay không xem `m.hen` */ henAt = -99;
  lionUntil = 0; /** giờ phép Da Sư Tử dùng lại được */ lionAt = 0;
  /** vòm Gánh Trời đang đỡ */ dome: { until: number; realm: number } | null = null;
  /** đoàn hồn đang theo: đường vừa đi, nhịp đánh kế, giờ tan */ train: { trail: V2[]; next: number; until: number } | null = null;
  /** giờ nhịp đàn kế (0 = chưa gảy), số thứ tự nhịp */ beatAt = 0; beatN = 0;
  /** đang giữ nút đàn, đang hé mắt */ beating = false; gazing = false;
  shade: Shade | null = null;
  /** giờ hết đội Mũ Hades, hết giơ gương, đáp xuống */ hiddenUntil = 0; mirrorUntil = 0; skyUntil = 0;
  el: Elem = 'fire';
  /** id đồng đội đang nối dây sáng, 0 = không */ tie = 0; tieAt = 0;
  /** id món đang khiêng, -1 = không */ carry = -1;
  invulnUntil = 0;
  downUntil = 0; revive = 0; reviving = false;
  seer = false;
  emoteAt = 0;
  /** cõi đang đứng, 0 = cõi chung */ realm = 0;
  /** các bit PF do trò gây ra (BLIND, MUTE, DEAF, VEIL, EYE, DREAM) */ fx = 0;
  mind: Mind = { hold: '', obj: -1, sight: 0, until: 0, left: 0 };

  has(boon: string): boolean { return this.boons.includes(boon); }
  /** Còn đứng, đang nối và không bị giữ (bị dắt, trong quan tài, sau gương). */
  get active(): boolean { return this.life === 'up' && !this.awaySince && !this.mind.hold; }

  /** Đặt lại trạng thái khi vào tầng hoặc đứng dậy sau wipe; không đụng class, phép, số liệu. */
  freshen(hpFrac = 1): void {
    this.charge = 0; this.henAt = -99;
    this.held = this.heldUntil = this.lionUntil = this.lionAt = this.beatAt = this.beatN = 0; this.dome = this.train = null; this.beating = this.gazing = false; this.shade = null;
    this.hiddenUntil = this.mirrorUntil = this.skyUntil = 0;
    this.mhp = CLASSES[this.cls].hp + (this.has('vigor') ? 30 : 0) + this.heart;
    this.hp = Math.round(this.mhp * hpFrac);
    this.life = 'up';
    this.sh = this.shUntil = this.brokenUntil = this.waveAt = this.combo = this.tie = this.tieAt = 0;
    this.comboAt = -99; this.guard = 100; this.blocking = false; this.carry = -1;
    this.cd = { a: 0, b: 0, q: 0, r: 0 };
    this.invulnUntil = this.downUntil = this.revive = 0; this.reviving = false; this.seer = false;
    this.realm = this.fx = 0; this.mind = { hold: '', obj: -1, sight: 0, until: 0, left: 0 };
    this.queue = []; this.last = null; this.credit = 0; this.idle = 0;
  }
  info(): RunPlayer { return { ...super.info(), cls: this.cls, boons: this.boons }; }
  resumed(): void { this.queue = []; this.last = null; this.lastQ = 0; this.ack = 0; }
}
