// Diện mạo tầng theo khoá `FloorData.look`: màu trời, đất, trăng, lớp phủ, sương, độ sáng đèn lửa và màu sương vực.
import type { LookId } from '../../../shared/chapters.ts';

export interface Look { sky: number; ground: number; moon: number; shade: number[]; tint: number[]; /** màu nền và sương */ fog?: [color: number, near: number, far: number]; sun?: [number, number, number]; /** độ sáng trời, trăng */ hemi?: number; key?: number; /** sương: màu tuyến tính, độ đặc, đáy, bề dày (mét) */ mist: [r: number, g: number, b: number, density: number, base: number, height: number];
  /** chân trời và màu mặt trời của ảnh môi trường */ horizon?: number; envSun?: number;
  /** viền sáng của vật, mặt cắt của tường hay cây bị hạ, hệ số màu phòng chưa vào (đều là màu tuyến tính) */ rim?: V3; cap?: V3; unseen?: V3;
  /** luồng sáng, vệt của nó trên sàn, lấp lánh, bụi bay; bars = độ rõ bóng chấn song */ shaft?: { ray: V3; pool: V3; spark: V3; dust: V3; bars: number };
  /** bóng lá trên sàn: phần nắng bị che (tối đa 0,6), cỡ đám (m) */ leaves?: [cover: number, size: number];
  /** 0..1 lượng mưa */ rain?: number;
  /** hoa anh đào: phần cây sát sân là anh đào, kèm cánh hoa bay */ sakura?: number }
type V3 = [number, number, number];
/** phần để trống của `Look`: màu của hầm */
export const BASE = { horizon: 0x4a3c70, envSun: 0xffb070, rim: [0.45, 0.55, 1], cap: [0.05, 0.045, 0.09], unseen: [0.16, 0.17, 0.3], shaft: { ray: [0.42, 0.56, 1], pool: [0.08, 0.3, 0.95], spark: [0.6, 0.8, 1], dust: [0.75, 0.8, 1], bars: 1 }, leaves: [0, 14], rain: 0 } satisfies Partial<Look>;
/** Màu của vỏ rừng. earth, moss: sàn đánh nhau, phải tối và ngả lam xám để vòng báo đòn nổi; far: đất ngoài sân */
export interface WildLook { earth: number; moss: number; far: number; bark: number; leaf: [number, number, number]; /** bụi, cỏ */ low: number; stone: number; /** sàn ướt */ wet?: boolean }
export interface FloorLook extends Look { /** hệ số độ sáng đèn lửa: tầng sâu nhiều nến, để nguyên thì cả phòng đỏ một màu, át ánh trăng */ lamps: number; /** màu sương dưới vực */ abyss: number; wild?: WildLook;
  /** trời đổi sang đây khi hạ trùm: chỉ đổi số nên không dịch lại shader */ after?: Partial<Look> }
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
  // Chương 3. Sớm mù: lạnh, xám, sáng đều khắp sân
  grove: {
    sky: 0xd4e6ea, ground: 0x4c5654, moon: 0xe8f2f4, sun: [0.3, 1, 0.35], hemi: 1.2, key: 1.5, fog: [0xa8b8b6, 29, 58], shade: [0.012, 0.022, 0.026], tint: [1, 1, 1], mist: [0.3, 0.36, 0.36, 0.5, -0.5, 1.1], lamps: 0.5, abyss: 0x2c4a38,
    horizon: 0xa8b8b6, envSun: 0xe8f2f4, rim: [0.55, 0.66, 0.66], cap: [0.3, 0.24, 0.15], unseen: [0.5, 0.54, 0.58], leaves: [0.42, 2.2],
    shaft: { ray: [0.34, 0.41, 0.41], pool: [0.05, 0.065, 0.065], spark: [0.5, 0.6, 0.6], dust: [0.5, 0.58, 0.56], bars: 0 },
    wild: { earth: 0x5b6068, moss: 0x4b5d60, far: 0x4a5c50, bark: 0x6a625c, leaf: [0x7f9a8c, 0x98ab9c, 0x6a8880], low: 0x6f8c78, stone: 0x8a9294 },
  },
  // Nắng xiên cuối chiều: vàng chỉ nằm trên tán và thân, sàn giữ mát
  river: {
    sky: 0xa8c8b0, ground: 0x4a3a20, moon: 0xffdca8, sun: [0.75, 0.62, 0.25], hemi: 0.7, key: 2.2, fog: [0x4a5a34, 34, 70], shade: [0.008, 0.03, 0.026], tint: [1.03, 1, 0.96], mist: [0.2, 0.19, 0.08, 0.4, -0.5, 1], lamps: 0.5, abyss: 0x3a5048,
    horizon: 0x8a8a50, envSun: 0xffc070, rim: [1, 0.78, 0.4], cap: [0.42, 0.27, 0.12], unseen: [0.4, 0.46, 0.46], leaves: [0.6, 2.2],
    shaft: { ray: [0.62, 0.45, 0.21], pool: [0.13, 0.095, 0.035], spark: [1, 0.8, 0.45], dust: [1, 0.82, 0.5], bars: 0 },
    wild: { earth: 0x40506a, moss: 0x304a5c, far: 0x46562e, bark: 0x7a5436, leaf: [0x7d9a48, 0xa8a850, 0x5f8448], low: 0x6c8a40, stone: 0x7c8480 },
  },
  // Mưa đêm xám than; hạ trùm thì tạnh, trời hửng
  village: {
    sky: 0xa4b0ba, ground: 0x303236, moon: 0xdce6ee, sun: [-0.35, 1, 0.3], hemi: 0.95, key: 1.35, fog: [0x262b30, 30, 60], shade: [0.012, 0.015, 0.02], tint: [1, 1, 1.01], mist: [0.05, 0.06, 0.07, 0.7, -0.5, 1.1], lamps: 1, abyss: 0x2a3440,
    horizon: 0x3a4048, envSun: 0xc8d4dc, rim: [0.5, 0.58, 0.66], cap: [0.2, 0.15, 0.1], unseen: [0.34, 0.36, 0.42], leaves: [0.12, 2.2], rain: 0.6,
    shaft: { ray: [0, 0, 0], pool: [0, 0, 0], spark: [0, 0, 0], dust: [0, 0, 0], bars: 0 },
    wild: { earth: 0x62605e, moss: 0x585a5a, far: 0x3e4642, bark: 0x54483f, leaf: [0x5f6e66, 0x6e7c70, 0x525c58], low: 0x55665a, stone: 0x6e7478, wet: true },
    after: {
      sky: 0xe6dcc8, ground: 0x5a5248, moon: 0xffe2b4, hemi: 1.15, key: 1.9, fog: [0xa89c88, 34, 68], shade: [0.02, 0.018, 0.022], tint: [1.03, 1, 0.96], mist: [0.34, 0.27, 0.18, 0.4, -0.5, 1.1],
      rim: [1, 0.84, 0.6], unseen: [0.5, 0.48, 0.46], leaves: [0.35, 2.2], rain: 0, shaft: { ray: [0.7, 0.55, 0.32], pool: [0.13, 0.1, 0.05], spark: [1, 0.85, 0.6], dust: [1, 0.86, 0.6], bars: 0 },
    },
  },
  // Chương 4, màu đầu tiên. Đêm hội: nền lam, đèn lồng ấm
  fair: {
    sky: 0x86a4e0, ground: 0x2c2636, moon: 0xb0c8ff, hemi: 0.95, key: 1.4, fog: [0x1c2744, 30, 62], shade: [0.016, 0.026, 0.06], tint: [1.03, 1, 0.99], mist: [0.05, 0.07, 0.15, 0.7, -0.5, 1.1], lamps: 1, abyss: 0x22345c, sakura: 0.55,
    horizon: 0x3a4470, envSun: 0xffb46a, rim: [0.5, 0.62, 1], cap: [0.2, 0.15, 0.12], unseen: [0.26, 0.3, 0.44],
    // giữa trời thì trăng rơi thành mảng mềm, không song cửa
    shaft: { ray: [0.16, 0.22, 0.42], pool: [0.035, 0.05, 0.1], spark: [1, 0.8, 0.5], dust: [1, 0.82, 0.55], bars: 0 },
    wild: { earth: 0x4c5468, moss: 0x405262, far: 0x2e3c48, bark: 0x54483f, leaf: [0x4f6a6c, 0x5e7a70, 0x455c62], low: 0x4c6a62, stone: 0x6c7484 },
  },
  // Đường lên đền cáo: vào đèo còn đêm lam, tới miệng hang thì sương ửng hồng. Trời đổi theo quãng đường kiệu đã đi (`gfx.dawn`)
  pass: {
    sky: 0x90a8dc, ground: 0x2e2e42, moon: 0xb8ccf4, sun: [0.55, 0.8, 0.3], hemi: 0.95, key: 1.3, fog: [0x2b3650, 30, 62], shade: [0.014, 0.024, 0.052], tint: [1.01, 1, 1], mist: [0.08, 0.11, 0.19, 0.7, -1.4, 1.6], lamps: 1, abyss: 0x2a3a58,
    horizon: 0x58608a, envSun: 0xffb884, rim: [0.5, 0.62, 0.95], cap: [0.2, 0.18, 0.2], unseen: [0.34, 0.38, 0.5], leaves: [0.16, 3],
    shaft: { ray: [0.14, 0.2, 0.36], pool: [0.03, 0.045, 0.085], spark: [1, 0.8, 0.5], dust: [1, 0.84, 0.6], bars: 0 },
    wild: { earth: 0x565e6e, moss: 0x48586a, far: 0x46525e, bark: 0x6a5248, leaf: [0x4e7468, 0x5c8272, 0x42665e], low: 0x58766c, stone: 0x868e9c },
    after: {
      sky: 0xd8cede, ground: 0x4c4450, moon: 0xffd8bc, hemi: 1.1, key: 1.65, fog: [0x9a8c9c, 32, 64], shade: [0.02, 0.02, 0.03], tint: [1.02, 1, 0.98], mist: [0.34, 0.27, 0.3, 0.6, -1.4, 1.6],
      horizon: 0xe0a898, envSun: 0xffc8a0, rim: [0.95, 0.76, 0.72], cap: [0.3, 0.25, 0.24], unseen: [0.48, 0.46, 0.52], leaves: [0.28, 3],
      shaft: { ray: [0.5, 0.38, 0.3], pool: [0.1, 0.075, 0.055], spark: [1, 0.85, 0.65], dust: [1, 0.86, 0.68], bars: 0 },
    },
  },
  // Hang ngọc lam, nến cưới đỏ, khói tím
  foxden: { sky: 0x7ccfc4, ground: 0x341a30, moon: 0x94dcd6, shade: [0.02, 0.05, 0.06], tint: [1.04, 0.99, 0.99], hemi: 0.95, key: 1.45, mist: [0.09, 0.05, 0.15, 1.2, -0.9, 1.5], lamps: 0.85, abyss: 0x1c5050 },
};
