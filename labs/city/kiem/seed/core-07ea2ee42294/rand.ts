// Số ngẫu nhiên không trạng thái: cùng (seed, ai, luật, lúc nào) luôn ra cùng một số, không phụ thuộc thứ tự xử lý.
// Nhờ vậy bỏ một sự kiện chỉ đổi những gì nó thật sự dẫn tới (kiểm ở check/6), và ảnh lưu không phải giữ trạng thái bộ sinh số.
// Lõi không được dùng Math.exp, log, pow, sin...: các máy ảo JS không buộc phải trả về cùng bit. Chỉ + - * / sqrt imul floor.
const mix = (h: number, k: number): number => {
  k = Math.imul(k, 0xcc9e2d51); k = (k << 15) | (k >>> 17); h ^= Math.imul(k, 0x1b873593); h = (h << 13) | (h >>> 19);
  return (Math.imul(h, 5) + 0xe6546b64) | 0;
};
export const hash4 = (s: number, a: number, b: number, c: number): number => {
  let h = mix(mix(mix(s | 0, a | 0), b | 0), c | 0) ^ 16;
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};
/** [0, 1) */
export const unit = (s: number, a: number, b: number, c: number): number => hash4(s, a, b, c) / 4294967296;
/** gần chuẩn, trong [0, 1], giữa 0,5: trung bình ba số đều */
export const bell = (s: number, a: number, b: number, c: number): number => (unit(s, a, b, c) + unit(s, a, b + 101, c) + unit(s, a, b + 211, c)) / 3;
/** đường gấp khúc qua các điểm [x, y] xếp theo x: dùng thay cho hàm mũ, dễ chỉnh tay */
export const curve = (pts: readonly (readonly [number, number])[], x: number): number => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x < pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + ((d - b) * (x - a)) / (c - a); }
  return pts[pts.length - 1][1];
};
