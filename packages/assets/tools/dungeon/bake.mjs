// Dùng chung cho build-dungeon và build-camp: đọc màu texture để nướng vào đỉnh, biến đổi điểm và hướng.
import sharp from 'sharp';

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const images = new Map();
export async function sampler(mat) {
  const t = mat?.getBaseColorTexture();
  if (!t) { const f = mat?.getBaseColorFactor() ?? [1, 1, 1]; return () => [f[0], f[1], f[2]]; }
  const key = Buffer.from(t.getImage()).toString('base64', 0, 3000) + t.getImage().length;
  if (!images.has(key)) images.set(key, await sharp(t.getImage()).raw().toBuffer({ resolveWithObject: true }));
  const { data, info } = images.get(key);
  return (u, v) => {
    const x = Math.min(info.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * info.height)));
    const o = (y * info.width + x) * info.channels;
    return [lin(data[o] / 255), lin(data[o + 1] / 255), lin(data[o + 2] / 255)];
  };
}

export const mulPoint = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[r + 4] * p[1] + m[r + 8] * p[2] + m[r + 12]);
export const mulDir = (m, p) => { const v = [0, 1, 2].map((r) => m[r] * p[0] + m[r + 4] * p[1] + m[r + 8] * p[2]), l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
export const mul = (a, b) => Array.from({ length: 16 }, (_, i) => { const r = i % 4, c = (i - r) / 4; return a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; });
