// Màu sRGB sang tuyến tính cho các file dựng model Hầm Ngục.
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const color = (h) => [lin((h >> 16) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];
/** mắt xương và mọi thứ tự phát sáng: màu gốc trắng, game nhân màu theo loài */
export const GLOW = [1, 1, 1];
