// Mặt trời, mặt trăng theo thiên văn. Hàm thuần. Trục thế giới: +X đông, +Y lên, -Z bắc.

const RAD = Math.PI / 180;
/** đảo ở nam bán cầu, mùa hè (tháng 2): mặt trời mọc khoảng 5,4h, lặn khoảng 19,4h; trăng tròn đi ngang phía trước cầu */
export const LAT = -45 * RAD, DEC = -15 * RAD;
/** giữa trưa thật theo giờ đồng hồ: lệch giờ mặt trời như ngoài đời */
export const NOON = 12.4;
/** cầu không quay đúng hướng bắc: cả bầu trời xoay theo chiều kim đồng hồ chừng này (nhìn từ trên) */
export const YAW = 22 * RAD;
/** tuần trăng rút còn 8 ngày game (thật là 29,5) để người chơi gặp đủ các pha */
export const MOON_DAYS = 8;

export interface Dir { x: number; y: number; z: number }
const dir = (): Dir => ({ x: 0, y: 0, z: 0 });

/** xoay hướng từ trục địa lý sang trục thế giới */
function yawed(x: number, y: number, z: number, out: Dir): Dir {
  out.x = x * Math.cos(YAW) - z * Math.sin(YAW); out.y = y; out.z = z * Math.cos(YAW) + x * Math.sin(YAW);
  return out;
}
/** thiên cực bắc (ở nam bán cầu nằm dưới chân trời, phía trước cầu): sao quay quanh trục này, cực nam ở sau lưng cao 45° */
export const POLE: Readonly<Dir> = yawed(0, Math.sin(LAT), -Math.cos(LAT), dir());
/** góc giờ của mặt trời lúc `hour` */
export const hourAngle = (hour: number) => (hour - NOON) * 15 * RAD;

/** hướng tới thiên thể có góc giờ H (0 = qua kinh tuyến, dương = về tây) và xích vĩ dec */
function horizontal(H: number, dec: number, out: Dir): Dir {
  return yawed(
    -Math.cos(dec) * Math.sin(H),
    Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H),
    Math.sin(LAT) * Math.cos(dec) * Math.cos(H) - Math.cos(LAT) * Math.sin(dec), out);
}
export const sunDir = (hour: number, out: Dir = dir()) => horizontal(hourAngle(hour), DEC, out);

/**
 * Pha 0..1: 0 = không trăng, 0,5 = tròn. Gốc đặt để đêm đầu tiên (ngày 0, 22h) trăng tròn:
 * phòng mới và save cũ bắt đầu ở đêm gần tròn.
 */
export function moonPhase(day: number, hour: number): number {
  const p = (day * 24 + hour - 22) / (MOON_DAYS * 24) + 0.5;
  return p - Math.floor(p);
}
/** phần đĩa trăng được chiếu sáng 0..1 */
export const moonLit = (phase: number) => (1 - Math.cos(phase * 2 * Math.PI)) / 2;
/** Trăng đi sau mặt trời một góc bằng tuần trăng (mỗi ngày mọc muộn thêm 3h); trăng tròn đối diện hẳn mặt trời. */
export function moonDir(day: number, hour: number, out: Dir = dir()): Dir {
  const e = moonPhase(day, hour) * 2 * Math.PI;
  return horizontal(hourAngle(hour) - e, DEC * Math.cos(e), out);
}
/** Khối khí Kasten–Young (1989): quãng đường nắng đi qua khí quyển, 1 khi ở đỉnh đầu, ~38 ở chân trời. el: độ cao (độ). */
export function airMass(el: number): number {
  const h = Math.max(0, el);
  return 1 / (Math.sin(h * RAD) + 0.50572 * (h + 6.07995) ** -1.6364);
}
