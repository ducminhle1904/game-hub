// Điện Chín Đuôi tính theo ngai: server dùng cho luật, client dùng để vẽ và đặt camera. Tầng lật được cả hai trục nên không chỗ nào viết cứng đông tây nam bắc.
import { FOX } from './config.ts';
import { trackOf } from './kieu.ts';
import type { Track } from './kieu.ts';
import type { FloorData, FloorRoom, V2 } from './types.ts';

export interface Hall {
  room: FloorRoom; /** tâm điện */ cx: number; cz: number; /** từ ngai nhìn ra cửa là phía z này; phía x dương lúc chưa lật */ f: 1 | -1; s: 1 | -1;
  ball: V2; /** tuyến kiệu từ cửa tới bệ */ route: V2[]; /** chỗ đậu ở rìa, y = độ cao chân */ perches: (V2 & { y: number })[];
  /** id bốn lư hương */ pots: number[]; /** cửa sau, chỗ nó chạy trốn */ out: V2;
}
const cache = new WeakMap<FloorData, Hall | null>();
export function hallOf(f: FloorData): Hall | null {
  let h = cache.get(f);
  if (h === undefined) {
    const d = f.smoke?.hall, room = d && f.rooms.find((r) => r.id === d.room), cx = room ? (room.x0 + room.x1) / 2 : 0, cz = room ? (room.z0 + room.z1) / 2 : 0;
    const s = d && d.route[1].x > cx ? -1 : 1, z = d && d.route[0].z < cz ? -1 : 1;
    const doors = room ? room.doors.map((id) => f.objs[id]) : [];
    cache.set(f, (h = d && room ? { room, cx, cz, f: z, s, ball: d.ball, route: d.route, perches: d.perches, pots: f.objs.filter((o) => o.kind === 'censer' && o.room === room.id).map((o) => o.id), out: doors.reduce((a, b) => ((b.z - cz) * z < (a.z - cz) * z ? b : a)) } : null));
  }
  return h;
}
/** chỗ trong điện: x tính từ giữa, z tính từ giữa về phía cửa */
export const spot = (h: Hall, x: number, z: number): V2 => ({ x: h.cx + h.s * x, z: h.cz + h.f * z });
/** hướng mặt nhìn ra cửa */
export const frontYaw = (h: Hall): number => (h.f > 0 ? 0 : Math.PI);

/** đường rước dâu: từ cửa điện vào tới giữa bệ */
const paths = new WeakMap<Hall, V2[]>();
export function bridePath(h: Hall): V2[] { let p = paths.get(h); if (!p) paths.set(h, (p = [...h.route, spot(h, FOX.debt.dais[0], FOX.debt.dais[1])])); return p; }
export const bridal = (h: Hall): Track => trackOf(bridePath(h));

/** còn mấy đuôi ở đoạn này */
export const tailsOf = (phase: number): number => FOX.tails - 3 * (phase - 1);
export const phaseOf = (hp: number): number => 1 + FOX.phases.filter((m) => hp <= m).length;

/** Các bước của cảnh con cọp mở đoạn cuối, là `n` của tin `fox` debt. Cả ba đường cùng bắt đầu bằng sing, hens, growl.
 * lunge: lao tới ăn (x,z) · burst: rèm bung, cọp chặn nó ở (x,z) giữa không trung · cloak: khoác da cọp · fang: Nanh Cọp sáng lên · done: hết cảnh, mọi người trở lại · bow: hạ xong, cọp cúi đầu */
export const DEBT = { sing: 1, hens: 2, growl: 3, lunge: 4, burst: 5, cloak: 6, fang: 7, done: 8, watch: 9, bow: 10 } as const;
/** kiệu đang: chờ người, đi, bị bóng giả níu, bị kéo lùi, đã tới bệ. Là `n` của tin `fox` kieu */
export const LITTER = { wait: 0, go: 1, stop: 2, back: 3, home: 4 } as const;
