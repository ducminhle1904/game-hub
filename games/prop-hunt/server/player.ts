// Trạng thái một người chơi (người thật hoặc bot) phía server.
import { newMove } from '../shared/world.ts';
import type { Ability, Input, MoveState, RoomPlayer, Team } from '../shared/types.ts';

export interface Snapshot { t: number; x: number; y: number; z: number; yaw: number; d: string | null }

export class Player {
  id: number; name: string; skin: number; bot: boolean;
  /** Gửi chuỗi JSON xuống client; bot bỏ trống. */ out: ((s: string) => void) | null;
  team: Team = 'spec';
  ready = false; ping = 0; score = 0; kills = 0; finds = 0; survived = 0; alive = false;
  /** giờ server lúc rớt mạng, 0 = đang nối */ awaySince = 0; hauntAt = 0;
  /** màu và tính xuyên qua được của món đã biến theo */ tint: number | undefined = undefined; soft = false;
  /** số lần đã làm thợ săn (xoay vai) */ hunted = 0;
  chats: number[] = [];

  m: MoveState = newMove({ x: 0, y: 0, z: 0 });
  queue: Input[] = [];
  ack = 0; lastQ = 0; credit = 0; idle = 0; btn = 0;
  d: string | null = null;
  hp = 100; mhp = 100; lock = false;
  w = 0; ammo: number[] = []; reload = 0; reloadEnd = 0; nextFire = 0;
  cd: Partial<Record<Ability, number>> = {};
  uses: Partial<Record<Ability, number>> = {};
  morphs = 0;
  cloakUntil = 0; shieldUntil = 0; revealUntil = 0; respawnAt = 0; moverImmune = 0; lastHurt = -99; emoteAt = 0;
  history: Snapshot[] = [];
  found = new Set<number>(); damagers = new Set<number>();

  constructor(id: number, name: string, skin: number, bot: boolean, out: ((s: string) => void) | null = null) {
    this.id = id; this.name = name; this.skin = skin; this.bot = bot; this.out = out;
  }
  info(): RoomPlayer {
    const { id, name, team, skin, ready, bot, score, kills, finds, survived, alive, ping } = this;
    return { id, name, team, skin, ready, bot, score, kills, finds, survived, alive, ping, away: this.awaySince > 0 };
  }
  /** Đang ở trên sân. */
  get active(): boolean { return this.alive && this.team !== 'spec'; }
}
