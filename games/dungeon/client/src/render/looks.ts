// Diện mạo tầng theo khoá `FloorData.look`: màu trời, đất, trăng, lớp phủ, sương, độ sáng đèn lửa và màu sương vực.
import type { LookId } from '../../../shared/chapters.ts';

export interface Look { sky: number; ground: number; moon: number; shade: number[]; tint: number[]; /** màu nền và sương */ fog?: [color: number, near: number, far: number]; sun?: [number, number, number]; /** độ sáng trời, trăng */ hemi?: number; key?: number; /** sương: màu tuyến tính, độ đặc, đáy, bề dày (mét) */ mist: [r: number, g: number, b: number, density: number, base: number, height: number] }
export interface FloorLook extends Look { /** hệ số độ sáng đèn lửa: tầng sâu nhiều nến, để nguyên thì cả phòng đỏ một màu, át ánh trăng */ lamps: number; /** màu sương dưới vực */ abyss: number }
export const LOOKS: Record<LookId, FloorLook> = {
  crypt: { sky: 0x8fb4ff, ground: 0x2a2346, moon: 0xa9c4ff, shade: [0.02, 0.045, 0.085], tint: [1.04, 1.0, 0.98], mist: [0.035, 0.065, 0.17, 1.5, -0.9, 1.5], lamps: 1, abyss: 0x1f3d6b },
  rite: { sky: 0x92a8ff, ground: 0x2a1c46, moon: 0xaab4ff, shade: [0.04, 0.026, 0.092], tint: [1.04, 0.99, 1.0], mist: [0.065, 0.035, 0.17, 1.5, -0.9, 1.5], lamps: 1, abyss: 0x3a2a6c },
  throne: { sky: 0x7f9cf0, ground: 0x2e1838, moon: 0x9fb8ff, shade: [0.045, 0.028, 0.09], tint: [1.04, 0.99, 0.99], hemi: 0.95, key: 1.65, mist: [0.1, 0.028, 0.1, 1.5, -0.9, 1.5], lamps: 0.75, abyss: 0x4c2250 },
  // Giếng Ngập: đá lam lục lạnh, ánh hắt từ nước
  tide: { sky: 0x86d8d0, ground: 0x14303a, moon: 0x9ce0e8, shade: [0.012, 0.06, 0.07], tint: [1.04, 1.0, 0.96], mist: [0.02, 0.11, 0.12, 1.4, -0.9, 1.5], lamps: 0.9, abyss: 0x145058 },
  // Điện Ngủ: tím đậm và đỏ rượu, nến ấm, khói hương là là mặt sàn
  sleep: { sky: 0x9a7ce0, ground: 0x3a1430, moon: 0xb09ae8, shade: [0.07, 0.018, 0.075], tint: [1.06, 0.95, 1.0], hemi: 0.9, key: 1.5, mist: [0.11, 0.035, 0.1, 0.55, -0.2, 0.9], lamps: 0.85, abyss: 0x45184a },
  // đêm tím của đám rước: trăng yếu để quầng đèn nổi hẳn
  lantern: { sky: 0x9a86ff, ground: 0x2c1a48, moon: 0xb0a0ff, shade: [0.05, 0.02, 0.1], tint: [1.05, 0.98, 1.02], hemi: 0.95, key: 1.4, mist: [0.09, 0.03, 0.17, 1.4, -0.9, 1.5], lamps: 0.8, abyss: 0x40246c },
  // Chương 3, màu TẠM để ba tầng không lẫn vào nhau: sớm mù, nắng xiên, mưa đêm
  grove: { sky: 0xb8d0c0, ground: 0x24301f, moon: 0xd0e0d0, shade: [0.03, 0.05, 0.04], tint: [1.0, 1.02, 0.98], mist: [0.09, 0.13, 0.1, 1.2, -0.9, 1.5], lamps: 0.8, abyss: 0x2c4a38 },
  river: { sky: 0xffe0b0, ground: 0x2c3420, moon: 0xffdca0, shade: [0.05, 0.045, 0.03], tint: [1.04, 1.0, 0.94], mist: [0.12, 0.11, 0.07, 1.0, -0.9, 1.5], lamps: 0.8, abyss: 0x3a5048 },
  village: { sky: 0x8090a0, ground: 0x1c2024, moon: 0x98a8b8, shade: [0.03, 0.035, 0.045], tint: [1.0, 1.0, 1.02], mist: [0.05, 0.06, 0.08, 1.3, -0.9, 1.5], lamps: 0.8, abyss: 0x2a3440 },
};
