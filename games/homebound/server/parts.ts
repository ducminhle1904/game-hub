// Hợp đồng giữa các phần của server. game.ts nối dây; foes.ts, prologue.ts, robot.ts chỉ biết các giao diện này.
import type { GameEvent, Input, ShipState, SnapFoe, UseKind, V2, V3 } from '../shared/types.ts';
import type { World } from '../shared/world.ts';
import type { Player } from './player.ts';

export interface Host {
  readonly world: World; readonly now: number;
  rand(): number; players(): Player[]; ev(e: GameEvent): void;
  /** đang kéo hoặc khiêng đồ nặng */ carrying(p: Player): boolean;
  /** trừ máu, tuột đồ, gục nếu hết. foe 0 = lửa, nhựa, nổ */ hurt(p: Player, dmg: number, foe: number): void;
}
export interface FoeHost extends Host {
  readonly day: number; /** 0..1 như nightOf */ readonly night: number; /** đang bão: quái thường nằm im trong ổ */ readonly storming: boolean;
  /** củ đèn đang sáng: Gai và quái bay thường không bước vào LAMP.r (quái của đợt tấn công thì mặc kệ) */ lamps(): readonly V2[];
  /** khiên còn thì quái không qua được CAMP_R mà đứng cắn; hết khiên thì vào */ readonly shield: number; biteShield(n: number): void;
  /** vũng nhựa còn lại sau cú phun */ pool(at: V2): void;
  /** bit i: kho giấu map.caches[i] đã mở, Nấm Con không về đó nữa */ readonly caches: number;
  /** lấy tối đa n món cùng loại từ kho, null = kho trống */ steal(n: number): { k: number; n: number } | null;
  /** rơi món xuống đất */ spill(at: V2, k: number, n: number): void;
}
export interface FoeBody extends V3 { id: number; k: number; yaw: number; st: SnapFoe['st']; hp: number; max: number; /** thuộc đợt tấn công */ raid: boolean }
export interface FoesApi {
  readonly list: readonly FoeBody[]; tick(): void; reset(): void;
  /** chỗ quái đứng lúc t, để bù trễ khi bắn */ past(f: FoeBody, t: number): V3;
  /** bán kính, chiều cao thân; quái bay thì y của past đã là đáy thân đang lượn */ size(f: FoeBody): { r: number; h: number };
  /** true nếu gục */ hit(f: FoeBody, dmg: number, by: number): boolean;
  /** hạt nổ: trúng mọi con trong r, đẩy lùi. Tự phát foeHit, foeDie */ blast(at: V3, r: number, dmg: number, by: number): void;
  /** thả một đợt n con ở rìa, cách trại 40 tới 55 m, từ một hoặc hai hướng; boss: kèm Mẹ Gai */ raid(n: number, boss: boolean): void;
  readonly raiders: number;
}
export interface PrologueApi {
  readonly state: ShipState; /** hết giờ, hoặc cả đội trong khoang và đã gạt cần */ readonly over: boolean;
  tick(): void;
  /** một tick giữ E đúng chỗ (fire, leak); trả 0..1 tiến độ */ work(k: UseKind, id: number, p: Player): number;
  /** bấm E: nhặt hoặc đặt thùng */ crate(i: number, p: Player): void; letgo(p: Player): void;
  /** gạt cần xong */ launch(): void;
  /** thùng đã cất, theo chỉ số ITEMS */ loot(): number[];
}
/** Robot đi cùng người chơi một mình: tạo input như người. */
export interface RobotApi { think(p: Player): Input }
