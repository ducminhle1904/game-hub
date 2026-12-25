// Trạng thái một người chơi (người thật hoặc bot) phía server.
import { Player as BasePlayer } from '@hub/core/server/player.ts';
import { newMove } from '../shared/world.ts';
import type { Ability, Input, MoveState, RoomPlayer, Team } from '../shared/types.ts';

export interface Snapshot { t: number; x: number; y: number; z: number; yaw: number; d: string | null }

export class Player extends BasePlayer {
  team: Team = 'spec';
  score = 0; kills = 0; finds = 0; survived = 0; alive = false;
  hauntAt = 0;
  /** màu và tính xuyên qua được của món đã biến theo */ tint: number | undefined = undefined; soft = false;
  /** số lần đã làm thợ săn (xoay vai) */ hunted = 0;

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

  info(): RoomPlayer {
    const { team, score, kills, finds, survived, alive } = this;
    return { ...super.info(), team, score, kills, finds, survived, alive };
  }
  resumed(): void { this.queue = []; this.lastQ = 0; this.ack = 0; }
  /** Đang ở trên sân. */
  get active(): boolean { return this.alive && this.team !== 'spec'; }
}
