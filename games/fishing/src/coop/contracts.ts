// Hợp đồng giữa các module chơi chung ở trình duyệt. Trạng thái và tin nhắn ở shared/coop.ts.
import type { Nag } from '../ui/cue.ts';
import type * as THREE from 'three';
import type { Boat, Catch, IsleId, SaveData, Pulled } from '../contracts.ts';
import type { FightPose, GiantState, Job, Order, PotState, PState, RoomInfo, RoomListing, Zone } from '../../shared/coop.ts';

/** Một người chơi khác, đã nội suy. */
export interface Mate extends PState { name: string; skin: number; away: boolean; /** thứ tự trong phòng, để chọn màu giống HUD */ order: number }

/** Hình của người khác và các thứ chỉ có khi chơi chung. */
export interface CrewView {
  group: THREE.Group;
  /** dây của mình mà update vừa vẽ (trùm, thùng, cá của bạn), null = không vẽ */ readonly pulled: Pulled | null;
  /** tải nhân vật, chỉ gọi khi vào phòng lần đầu */ load(): Promise<void>;
  /** gọi mỗi khung, không cấp phát. me = id mình; mine = đầu cần của mình, để vẽ dây tới mực; helping = id người mình đang kéo cùng, 0 = không; boat = thuyền mình đang lái, order = thứ tự của mình trong phòng, để đặt bạn đi nhờ */
  update(dt: number, t: number, s: { mates: readonly Mate[]; me: number; order: number; boat: Boat | null; mine: THREE.Vector3; helping: number; chum: Zone | null; giant: GiantState | null; job: Job | null; pot: PotState; /** giờ server */ now: number; camera: THREE.Camera }): void;
  /** dựng sẵn hình trùm của đảo (ẩn) để mồi shader; gọi sau load */ prime(kind: GiantState['kind']): void;
  /** cột sáng đánh dấu chỗ có cá, tự tắt sau 6 giây */ point(x: number, z: number, color: number): void;
  emote(id: number, n: number): void; /** vung vợt */ scoop(id: number): void;
  /** đào được kho báu, kéo được thùng: hiện chiến lợi phẩm ở đó vài giây */ loot(kind: 'crate' | 'chest', x: number, z: number): void;
  /** nồi canh chín: khói thơm bung ra */ feast(): void;
  /** rời phòng: dọn hết */ clear(): void;
}
/** Màu từng người (vòng dưới chân, tên, dấu chỉ), theo thứ tự trong phòng. */
export const MATE_COLORS = [0xffb938, 0x4fc3f7, 0xef6f9b, 0x8bd450] as const;

export interface CoopHud {
  room: RoomInfo; me: number; /** ms */ ping: number; up: boolean; /** giờ server */ now: number;
  mates: readonly Mate[]; meter: number; streak: number; streakEnds: number; giant: GiantState | null;
  voyage: { isle: IsleId; name: string; left: number; mine: boolean; voted: boolean; yes: number; all: number } | null;
  /** đang kéo cùng ai: trận của người đó */ helping: { name: string; f: FightPose } | null;
  order: Order | null; job: Job | null; pot: PotState;
  /** số việc chung mình đã xong */ crew: number; /** m tới kho báu, chỉ có khi đang tìm */ chest: number | null;
  /** đang mắc dây vào mực hoặc thùng: dây của mình */ line: { tension: number; wear: number } | null;
}
export interface CoopUiEvents {
  /** mở màn chơi chung: bắt đầu kết nối và hỏi danh sách phòng */ open(): void; close(): void; refresh(): void;
  profile(name: string, skin: number): void; create(): void; join(code: string): void; leave(): void; chat(text: string): void; /** phiếu đi đảo */ vote(on: boolean): void;
}
export interface CoopUi {
  /** màn chọn phòng; null = đóng. up = đã nối server */ showLobby(s: { up: boolean; name: string; skin: number; list: RoomListing[]; error: string | null; busy: boolean } | null): void;
  /** null = chơi một mình, ẩn hết */ update(dt: number, s: CoopHud | null): void;
  /** như Ui.nag, cho hai tấm nhắc trên dây vào trùm hay thùng hàng */ nag(what: Nag | null): void;
  /** dòng chat hoặc tin của phòng; color = màu người nói, null = tin hệ thống */ line(name: string | null, text: string, color: number | null): void;
  /** mở ô gõ chat; trả false nếu đang ở màn chặn */ openChat(): boolean; readonly typing: boolean;
  /** thẻ nhỏ khi người khác bắt được cá, hoặc mình được chia */ catchCard(name: string, c: Catch, info: { shared: boolean; bonus: number; streak: number; net: string | null }): void;
  /** lời mời trong menu tạm dừng: mã phòng, link, nút rời */ showInvite(room: RoomInfo | null, lan: string[]): void;
}
export type { SaveData };
