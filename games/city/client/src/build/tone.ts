// Màu nhà tạm theo bảng của nhóm `skyline` (gạch nâu đỏ, đá kem, mái sỏi xám, kính xám xanh, đồng xanh), tới khi có nhà thật của họ. Chỉ đổi màu đỉnh lúc đóng gói, hình giữ nguyên.
import type { Packed } from './kit.ts';

const enc = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055), dec = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const memo = new Map<number, readonly [number, number, number]>(), mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** `deck`: mặt mái bằng, ngả thêm về màu sỏi */
function tone(r: number, g: number, b: number, deck: boolean): readonly [number, number, number] {
  const key = ((r >> 9) << 15) | ((g >> 9) << 8) | ((b >> 9) << 1) | +deck, had = memo.get(key); if (had) return had;
  const R = enc(r / 65535), G = enc(g / 65535), B = enc(b / 65535), hi = Math.max(R, G, B), lo = Math.min(R, G, B), d = hi - lo; let l = (hi + lo) / 2, s = d < 1e-4 ? 0 : d / (1 - Math.abs(2 * l - 1)), h = d < 1e-4 ? 0 : hi === R ? ((G - B) / d + 6) % 6 : hi === G ? (B - R) / d + 2 : (R - G) / d + 4; h *= 60;
  if (s > 0.1) {
    if (h > 244 && h < 288) { if (l > 0.75) { h = 40; s = 0.32; } else { h = 158; s = 0.42; l = Math.min(l, 0.4); } } // tím: mái đồng xanh
    else if (h >= 288 && h < 354) { if (l > 0.75) { h = 38; s = 0.34; } else { h = 14; s = 0.44; l = Math.min(0.5, Math.max(0.3, l * 0.78)); } } // hồng: tường kem, còn lại là gạch
    else if (h > 200 && h <= 244) { h = 212; s *= l > 0.75 ? 0.5 : 0.36; l *= 0.88; } // xanh dương: đá phiến
    else if (h > 76 && h <= 200) s *= 0.62;
    else if (h < 30 && l > 0.6) { h = Math.max(h, 24); s *= 0.7; } // tường cam hồng: đá nâu nhạt
    else s *= s > 0.6 ? 0.74 : 0.9;
  }
  const C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - C / 2, q = Math.floor(h / 60) % 6, o = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][q].map((v) => v + m); if (deck) { const y = 0.2 + 0.62 * (o[0] * 0.3 + o[1] * 0.59 + o[2] * 0.11); [1.03, 1, 0.94].forEach((k, i) => { o[i] = mix(o[i], y * k, 0.52); }); }
  const out = o.map((v) => Math.round(dec(Math.min(1, Math.max(0, v))) * 65535)) as [number, number, number]; memo.set(key, out); return out;
}
export function retone(p: Packed): Packed {
  const n = p.pos.length / 3; for (let i = 0; i < n; i++) { const k = p.tag[i * 4 + 3], x = p.tag[i * 4]; if ((x > 0 && k < 20) || k === 13 || k === 3) continue; /* kính, lá, bóng đèn giữ nguyên */ const c = tone(p.col[i * 4], p.col[i * 4 + 1], p.col[i * 4 + 2], p.nor[i * 4 + 1] > 114 && p.pos[i * 3 + 1] > 2.6); p.col[i * 4] = c[0]; p.col[i * 4 + 1] = c[1]; p.col[i * 4 + 2] = c[2]; } return p;
}
