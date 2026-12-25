// Toán nhỏ dùng chung giữa các game. Thuần: không three.js, không DOM.
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** phần đường còn lại đi được trong dt giây khi bám đích theo hàm mũ (không phụ thuộc nhịp khung) */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-dt * rate);
/** đưa góc về (-π, π] */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
