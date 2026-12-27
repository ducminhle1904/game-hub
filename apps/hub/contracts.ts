// Hợp đồng giữa cảnh biển 3D và trang hub, và giữa hub với từng game (games/<id>/hub/*.ts, hub tự tìm).
import type * as THREE from 'three';

/** Đồ dựng đảo: model lấy từ /models/hub/hub.glb, đã ở mét, gốc ở tâm đáy, có màu đỉnh. */
export interface IsleKit { prop(name: string): THREE.BufferGeometry; solid: THREE.Material; rand(): number }
/** Một hòn đảo nằm gọn trong vòng bán kính 10 m quanh gốc, mặt nước y = 0, mặt đẹp nhìn về +Z. */
export interface Isle {
  group: THREE.Group; /** m, chỗ treo bảng tên phía trên đảo */ top: number;
  /** night 0..1: đèn, lửa, khói… không cấp phát mỗi khung */ update?(dt: number, t: number, night: number): void;
}
/** games/<id>/hub/isle.ts xuất `isle: IsleBuilder`. Game chưa có thì hub dựng đảo cát trống với lá cờ. */
export type IsleBuilder = (kit: IsleKit) => Isle;

export interface SeaView {
  /** đảo đang được trỏ hoặc đang focus bằng bàn phím: nhô lên, camera nghiêng nhẹ về phía nó */ focus(id: string | null): void;
  /** camera lao vào đảo rồi gọi lại, khoảng 0,7 giây; giảm chuyển động thì gọi lại ngay */ enter(id: string): Promise<void>;
  /** toạ độ px của điểm `top` từng đảo trong canvas, cập nhật tại chỗ mỗi khung */ readonly anchors: ReadonlyMap<string, { x: number; y: number }>;
  /** gọi sau mỗi khung để trang đặt bảng tên */ onFrame: (() => void) | null;
  /** chuột trỏ vào / bấm vào đảo trong cảnh */ onHover: ((id: string | null) => void) | null; onPick: ((id: string) => void) | null;
  /** 0 = chiều, 1 = đêm, chuyển mượt */ night(on: boolean): void;
  /** mất WebGL và không phục hồi được: trang bỏ cảnh, về ảnh tĩnh */ onLost: (() => void) | null;
  dispose(): void;
}
/** Ném lỗi nếu máy không có WebGL2; trang giữ ảnh tĩnh. ids theo thứ tự thẻ game. */
export type CreateSea = (canvas: HTMLCanvasElement, ids: readonly string[]) => Promise<SeaView>;

/** games/<id>/hub/progress.ts xuất `progress(): Progress | null`, đọc save trong localStorage của chính game đó. null = chưa chơi. */
export interface Progress {
  /** một câu về chỗ đang dở, ví dụ "Đang ở Đảo Băng Tâm, 340 xu" */ resume: string;
  stats: { label: string; value: string }[];
  /** thành tích nổi bật; ảnh nằm trong docs/images của game */ badges: { name: string; hint: string; got: boolean; image?: string }[];
}
