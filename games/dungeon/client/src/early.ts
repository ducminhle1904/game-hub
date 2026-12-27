// Nhớ cú bấm chiêu (input buffering): server chỉ nhận Q, R, chuột phải ở đúng khung vừa nhấn, nên bấm lúc còn hồi thì giữ lại đây, hồi xong mới gửi.
import { CLASSES } from '../../shared/config.ts';
import type { ClassId } from '../../shared/types.ts';

export type Cast = 'b' | 'q' | 'r';
/** bấm sớm tối đa ngần này giây vẫn ra chiêu */
export const EARLY = 0.12;
/** Chuột phải là chiêu bấm (Pháp sư, Cung thủ); hai lớp kia giữ nút nên không nhớ. */
export const tapsB = (cls: ClassId) => CLASSES[cls].skills.b.cd > 0;
/** Nhớ cú bấm bao lâu. Chiêu hồi chưa tới nửa giây (đổi nguyên tố) thì nhớ qua cả lượt hồi: bấm đúp là muốn đổi hai lần. */
export const keepFor = (cls: ClassId, s: Cast) => { const { cd } = CLASSES[cls].skills[s]; return cd < 0.5 ? cd + EARLY : EARLY; };

export class Early {
  /** hạn chót của từng cú bấm, -Infinity = không có */
  private until: Record<Cast, number> = { b: -Infinity, q: -Infinity, r: -Infinity };
  press(s: Cast, now: number, keep = EARLY): void { this.until[s] = now + keep; }
  get waiting(): boolean { return Math.max(this.until.b, this.until.q, this.until.r) > -Infinity; }
  /** Gọi mỗi bước mô phỏng. Chiêu ra ở bước này: mỗi cú bấm đúng một lần, mỗi bước một chiêu vì một Input chỉ có một điểm ngắm. */
  take(now: number, ready: (s: Cast) => boolean): Cast | null {
    let out: Cast | null = null;
    for (const s of ['r', 'q', 'b'] as const) {
      if (this.until[s] === -Infinity) continue;
      // xét sẵn sàng trước hạn: khung hình đứng lâu ngay sau cú bấm thì cú đó vẫn được thử một lần
      if (!out && ready(s)) { out = s; this.until[s] = -Infinity; } else if (now > this.until[s]) this.until[s] = -Infinity;
    }
    return out;
  }
  clear(): void { this.until.b = this.until.q = this.until.r = -Infinity; }
}
