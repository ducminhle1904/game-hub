// Một thời kỳ là một file dữ liệu theo khuôn này. Lõi chỉ biết tới thẻ (`tag`), không biết tên nơi hay tên nghề.
import type { Act, Help, Need } from '../core/types.ts';

/** nơi này để làm gì. Lõi tìm nơi theo thẻ: 'heal' là bệnh viện hay tu viện đều được */
export type Tag = 'home' | 'heal' | 'law' | 'fire' | 'tow' | 'teach' | 'booze' | 'food' | 'shop' | 'green' | 'pray' | 'grave' | 'make' | 'hall' | 'gate';
/** vật thông minh: nơi chốn tự rao làm gì được, bù nhu cầu nào mỗi giờ */
export interface Offer { act: Act; give: Partial<Record<Need, number>>; cost: number; /** phút */ dur: [number, number]; /** giờ mở */ hours: [number, number]; booze?: number }
export interface PostDef { role: string; /** số chỗ cố định */ n: number; /** thêm bấy nhiêu cho mỗi 100 dân */ per100?: number; wage: number; /** giờ vào của từng ca */ shifts: number[]; hours: number; edu?: number; /** việc nặng, dễ tai nạn */ risk?: number }
export interface VenueDef { kind: string; /** loại mặt bằng trên bản đồ của `art` (toà nhà, công viên, cổng) */ site: string; tag: Tag; name: string; names?: string[]; /** một nơi cho bao nhiêu dân */ per: number; min: number; /** 0 giữa thành phố, 1 rìa */ zone: number; cap: number; offers: Offer[]; posts: PostDef[]; income: 'retail' | 'export' | 'public' | 'none'; /** hàng bán ra ngoài: tiền mỗi giờ công */ yield?: number; /** giá vốn */ costK?: number; /** đóng cửa ngày nghỉ */ rest?: true }
export interface IllDef { id: string; name: string; /** lây mỗi giờ ở chung với một người bệnh */ spread: number; hatch: [number, number]; days: [number, number]; /** tỉ lệ chết nếu không chữa, với người khoẻ */ kill: number; season: number; perYear: number; immune: boolean }
export interface RescueDef { tag: Tag; role: string; unit: string; v: number; /** số dân mỗi đội */ per: number; /** giây chuẩn bị */ ready: number; crew: number; seats: number }
export interface Era {
  id: string; name: string; year: number;
  /** đồ đi lại riêng của mỗi nhà */
  ride: { name: string; verb: string; v: number; own: number; price: number; risk: number; age: number };
  walk: number; /** báo tin: gọi được ngay, hay phải chạy bộ tới nơi */ call: 'phone' | 'run';
  venues: VenueDef[]; home: { name: string; cap: number; names: string[] };
  rescue: Record<Help, RescueDef>; ills: IllDef[];
  law: { adult: number; wed: number; retire: number; school: number; divorce: boolean; /** ngày tù theo mức nặng 0..1 */ jail: number; /** tiền chữa mỗi ngày nằm viện */ heal: number; dole: number; pension: number; tax: number };
  /** thầy thuốc giỏi cỡ nào, 0..1 */ medicine: number; /** đời sống tốn bao nhiêu mỗi người mỗi ngày */ living: number; /** nguy cơ cháy nhà mỗi ngày */ blaze: number;
  /** chết trong năm theo tuổi */ mortality: [number, number][]; fertility: number;
  feast: { name: string; day: number };
  names: { last: string[]; mid: [string[], string[]]; first: [string[], string[]] };
  /** từ để kể: core dùng khoá, thời kỳ cho chữ */ words: Record<string, string>;
}
