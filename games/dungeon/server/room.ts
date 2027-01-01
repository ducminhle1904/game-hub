// Phần phòng riêng của Hầm Ngục: class, cài đặt, lưu lượt. Người chơi, chủ phòng, chat, giữ chỗ ở core.
import { Room as BaseRoom } from '@hub/core/server/room.ts';
import { CHAPTER_IDS, lastFloor, nextChapter, openChapters, testEntry } from '../shared/chapters.ts';
import type { ChapterId, TestEntry } from '../shared/chapters.ts';
import { AWAY_GRACE, AWAY_GRACE_LOBBY, CLASS_IDS, MAX_PLAYERS, TICK, soulsOf } from '../shared/config.ts';
import { PF, isFate } from '../shared/types.ts';
import type { ClientMsg, Fate, RoomInfo, RoomListing, RoomSettings, RunStats } from '../shared/types.ts';
import { Game } from './game.ts';
import type { FloorBuilder, GameOpts, Host } from './game.ts';
import { newStats } from './player.ts';
import type { Player } from './player.ts';
import { sanitizeSettings } from './protocol.ts';

interface Saved {
  host: number; settings: RoomSettings; classes: [id: number, cls: string, boons: string[], tiger?: Fate][];
  run?: { chapter?: ChapterId; floor: number; seed: number; souls: number; draft: boolean; stats: [number, object][]; time?: number; chests?: number[]; /** chương 3, 4: số phận con cọp, thiếu = chưa chọn */ fate?: Fate; /** chương 4: tên những người từng cứu cọp */ savers?: string[] };
}

export class Room extends BaseRoom<Player> implements Host {
  settings: RoomSettings;
  readonly game: Game;
  /** phòng thử (`?thu=c<chương>:<tầng>`): luôn ở chương đó, dù máy người chơi nhớ chương khác */
  private test: TestEntry | undefined;

  constructor(code: string, build: FloorBuilder, clock: { now: number }, settings: unknown = {}, opts: GameOpts = {}) {
    super(code, clock, { maxPlayers: MAX_PLAYERS, awayGrace: AWAY_GRACE, awayGraceLobby: AWAY_GRACE_LOBBY, resync: TICK * 2 });
    this.test = testEntry(opts.force);
    this.settings = this.tested(sanitizeSettings(settings));
    this.game = new Game(this, build, opts);
  }
  get running(): boolean { return this.game.running; }
  get level(): RoomSettings['level'] { return this.settings.level; }
  get chapter(): ChapterId { return this.settings.chapter; }

  ended(win: boolean, stats: RunStats[]): void {
    this.record('run', { win, floor: this.game.n, level: this.settings.level, chapter: this.game.chapter }, stats.flatMap((s) => {
      const p = this.players.get(s.id), { id: _, name: __, ...result } = s;
      return p ? [{ p, result }] : [];
    }));
  }
  save(): unknown {
    const g = this.game;
    const v: Saved = { ...(super.save() as { host: number }), settings: this.settings, classes: [...this.players.values()].map((p) => [p.id, p.cls, p.boons, p.tiger]) };
    if (g.running) v.run = { chapter: g.chapter, floor: g.n, seed: g.seed, souls: g.souls, draft: g.phase === 'draft', stats: [...this.players.values()].map((p) => [p.id, p.stats]), time: g.elapsed, chests: g.openChests(), fate: g.fate, savers: g.savers };
    return v;
  }
  /** Lượt đang chơi dựng lại từ đầu tầng. */
  restore(v: unknown): void {
    super.restore(v);
    const s = (v ?? {}) as Partial<Saved>;
    this.applySettings(s.settings ?? {});
    for (const [id, cls, boons, tiger] of Array.isArray(s.classes) ? s.classes : []) {
      const p = this.players.get(id), c = CLASS_IDS.find((x) => x === cls);
      if (!p || !c) continue;
      p.cls = c; p.picked = true; p.tiger = isFate(tiger) ? tiger : undefined;
      p.boons = Array.isArray(boons) ? boons.filter(Game.knownBoon) : [];
    }
    const run = s.run;
    // bản lưu cũ chưa có chương là chương 1
    const chapter = (this.test ? CHAPTER_IDS : openChapters()).find((c) => c === (run?.chapter ?? 1));
    if (!run || !chapter || !Number.isInteger(run.floor) || run.floor < 1 || run.floor > lastFloor(chapter)) return;
    for (const [id, stats] of Array.isArray(run.stats) ? run.stats : []) {
      const p = this.players.get(id);
      if (p) p.stats = { ...newStats(), ...stats };
    }
    const full = soulsOf(chapter, this.settings.level), souls = Number.isInteger(run.souls) && run.souls > 0 && run.souls <= full ? run.souls : full;
    const fate = isFate(run.fate) ? run.fate : undefined, savers = Array.isArray(run.savers) ? run.savers.filter((v) => typeof v === 'string') : [];
    const time = Number.isFinite(run.time) && run.time! > 0 ? run.time! : 0;
    this.game.resumeRun(run.floor, Number(run.seed) >>> 0, souls, run.draft === true, chapter, time, Array.isArray(run.chests) ? run.chests : [], fate, savers);
  }

  protected entering(p: Player): void {
    p.ready = false; p.queue = []; p.lastQ = 0; p.ack = 0; p.last = null; p.boons = []; p.stats = newStats();
    p.cls = this.game.freeClass(p); p.picked = true;
  }
  protected joined(p: Player): void {
    if (this.game.running) this.game.addLate(p);
    else this.game.resend(p);
  }
  protected removed(p: Player): void { this.game.removed(p); }
  resume(p: Player): void { this.game.resend(p); }
  protected applySettings(settings: unknown): void { this.settings = this.tested(sanitizeSettings(settings, this.settings)); }
  private tested(s: RoomSettings): RoomSettings { return this.test ? { ...s, chapter: this.test.chapter } : s; }
  /** Thắng một chương: chủ phòng đưa cả nhóm sang chương sau, cùng phòng, cùng class và mức khó, thành một lượt mới; số phận con cọp của lượt vừa xong đi theo. */
  private onward(): void {
    const next = this.game.won ? nextChapter(this.game.chapter) : undefined;
    if (!next) return;
    this.settings = { ...this.settings, chapter: next };
    this.game.start(this.game.fate);
  }

  /** Chơi một mình cũng được: chủ phòng bấm là vào. */
  start(): void { if (this.game.phase === 'lobby' && this.players.size) this.game.start(); }
  stop(): void { this.game.stop(); }
  abort(): void { this.game.stop(); }
  handle(p: Player, m: ClientMsg): void {
    switch (m.t) {
      case 'in': case 'pick': case 'mark': case 'emote': this.game.handle(p, m); break;
      // người đang câm không chat được
      case 'chat': if (!(p.fx & PF.MUTE)) super.handle(p, m); break;
      case 'cls':
        // đang giữa lượt thì chỉ nhớ cho lượt sau
        p.tiger = m.fate ?? p.tiger;
        if (this.game.phase === 'lobby') { p.cls = m.c; p.picked = true; this.changed(); }
        break;
      case 'again': if (p.id === this.hostId && this.game.phase === 'over') this.game.stop(); break;
      case 'next': if (p.id === this.hostId) this.onward(); break;
      default: super.handle(p, m);
    }
  }
  info(): RoomInfo {
    const base = super.info(), g = this.game;
    return { ...base, players: base.players as RoomInfo['players'], settings: this.settings, phase: g.phase, floor: g.n, souls: g.souls, chapter: this.shown };
  }
  listing(): RoomListing { return { ...super.listing(), floor: this.game.n, phase: this.game.phase, chapter: this.shown }; }
  /** chương hiện cho người ngoài: ở sảnh là chương đang chọn */
  private get shown(): ChapterId { return this.game.phase === 'lobby' ? this.chapter : this.game.chapter; }
  protected step(): void { this.game.tick(); }
}
