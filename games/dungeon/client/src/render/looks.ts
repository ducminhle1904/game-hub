// Diện mạo tầng theo khoá `FloorData.look`: màu trời, đất, trăng, lớp phủ, sương, độ sáng đèn lửa và màu sương vực.
import type { LookId } from '../../../shared/chapters.ts';

export interface Look { sky: number; ground: number; moon: number; shade: number[]; tint: number[]; /** màu nền và sương */ fog?: [color: number, near: number, far: number]; sun?: [number, number, number]; /** độ sáng trời, trăng */ hemi?: number; key?: number; /** sương: màu tuyến tính, độ đặc, đáy, bề dày (mét) */ mist: [r: number, g: number, b: number, density: number, base: number, height: number];
  /** chân trời và màu mặt trời của ảnh môi trường */ horizon?: number; envSun?: number;
  /** viền sáng của vật, mặt cắt của tường hay cây bị hạ, hệ số màu phòng chưa vào (đều là màu tuyến tính) */ rim?: V3; cap?: V3; unseen?: V3;
  /** luồng sáng, vệt của nó trên sàn, lấp lánh, bụi bay; bars = độ rõ bóng chấn song */ shaft?: { ray: V3; pool: V3; spark: V3; dust: V3; bars: number };
  /** vệt trăng, nắng xuyên kẽ trong sương: độ đặc mỗi mét (0 = tắt), viền sáng của vệt */ beam?: [density: number, glow: number];
  /** bóng lá trên sàn: phần nắng bị che (tối đa 0,6), cỡ đám (m) */ leaves?: [cover: number, size: number];
  /** vùng báo của quái: [đặc tới đâu, ngả sáng bao nhiêu], để trống là như mọi tầng (`BOLD` ở tele.ts) */ bold?: [fill: number, light: number];
  /** 0..1 lượng mưa */ rain?: number;
  /** hoa anh đào: phần cây sát sân là anh đào, kèm cánh hoa bay */ sakura?: number }
type V3 = [number, number, number];
/** phần để trống của `Look`: màu của hầm */
export const BASE = { /** trăng rọi từ sau lưng cảnh, bên trái: bóng đổ về phía người xem nên khối nào cũng đọc ra. Rọi từ phía camera thì bóng nấp sau vật, hình bẹt */ sun: [-0.62, 1, 0.16], horizon: 0x4a3c70, envSun: 0xffb070, rim: [0.45, 0.55, 1], cap: [0.05, 0.045, 0.09], unseen: [0.16, 0.17, 0.3], shaft: { ray: [0.42, 0.56, 1], pool: [0.08, 0.3, 0.95], spark: [0.6, 0.8, 1], dust: [0.75, 0.8, 1], bars: 1 }, leaves: [0, 14], rain: 0, beam: [0.02, 0.02] } satisfies Partial<Look>;
/** Màu của vỏ rừng. earth, moss: sàn đánh nhau, phải tối và ngả lam xám để vòng báo đòn nổi; far: đất ngoài sân */
export interface WildLook { earth: number; moss: number; far: number; bark: number; leaf: [number, number, number]; /** bụi, cỏ */ low: number; stone: number; /** sàn ướt */ wet?: boolean }
export interface FloorLook extends Look { /** hệ số độ sáng đèn lửa: tầng sâu nhiều nến, để nguyên thì cả phòng đỏ một màu, át ánh trăng */ lamps: number; /** màu sương dưới vực */ abyss: number; wild?: WildLook;
  /** trời đổi sang đây khi hạ trùm: chỉ đổi số nên không dịch lại shader */ after?: Partial<Look> }
export const LOOKS: Record<LookId, FloorLook> = {
  crypt: { sky: 0x7fa6f8, ground: 0x1c1a36, moon: 0x86b4ff, shade: [0.012, 0.032, 0.075], tint: [1.05, 1.0, 0.96], hemi: 0.66, key: 1.9, mist: [0.025, 0.05, 0.13, 0.6, -0.9, 1.5], lamps: 1.0, abyss: 0x2a4c80 },
  rite: { sky: 0x869cf8, ground: 0x1e1838, moon: 0x92a8ff, shade: [0.024, 0.022, 0.08], tint: [1.04, 1.0, 0.98], hemi: 0.66, key: 1.9, mist: [0.045, 0.03, 0.125, 0.55, -0.9, 1.5], lamps: 1.0, abyss: 0x45367c },
  throne: { sky: 0x7c98e8, ground: 0x201830, moon: 0x8caaff, shade: [0.028, 0.018, 0.068], tint: [1.04, 1.0, 0.98], hemi: 0.72, key: 1.9, mist: [0.065, 0.022, 0.08, 0.6, -0.9, 1.5], lamps: 0.95, abyss: 0x5a2858 },
  // Giếng Ngập: đá lam lục lạnh, ánh hắt từ nước
  tide: { sky: 0x78d0cc, ground: 0x10262e, moon: 0x86dcea, shade: [0.006, 0.045, 0.058], tint: [1.04, 1.0, 0.96], hemi: 0.68, key: 1.9, mist: [0.014, 0.085, 0.095, 0.5, -0.9, 1.5], lamps: 0.95, abyss: 0x1c6a70 },
  // Điện Ngủ: tím đậm và đỏ rượu ở bóng tối và nền, đá dưới nến gần màu thật, khói hương mỏng
  sleep: { beam: [0, 0], sky: 0x8a90dc, ground: 0x22142c, moon: 0x8ea4ff, shade: [0.038, 0.008, 0.052], tint: [1.04, 0.99, 0.98], hemi: 0.68, key: 1.9, mist: [0.045, 0.022, 0.07, 0.35, -0.2, 0.9], lamps: 0.9, abyss: 0x5a1c50 },
  // đêm tím của đám rước: trăng yếu để quầng đèn nổi hẳn
  lantern: { sky: 0x8890f0, ground: 0x1e1638, moon: 0x909cff, shade: [0.026, 0.016, 0.08], tint: [1.04, 0.99, 1.0], hemi: 0.75, key: 1.9, mist: [0.05, 0.025, 0.12, 0.5, -0.9, 1.5], lamps: 0.95, abyss: 0x4c2c84 },
  // Chương 3. Sớm mù: lạnh, xám, sáng đều khắp sân
  grove: {
    beam: [0.07, 0.05], sky: 0xd4e6ea, ground: 0x4c5654, moon: 0xe8f2f4, sun: [0.3, 1, 0.35], hemi: 1.2, key: 1.5, fog: [0xa8b8b6, 29, 58], shade: [0.012, 0.022, 0.026], tint: [1, 1, 1], mist: [0.3, 0.36, 0.36, 0.5, -0.5, 1.1], lamps: 0.5, abyss: 0x2c4a38,
    horizon: 0xa8b8b6, envSun: 0xe8f2f4, rim: [0.55, 0.66, 0.66], cap: [0.3, 0.24, 0.15], unseen: [0.5, 0.54, 0.58], leaves: [0.42, 2.2],
    shaft: { ray: [0.34, 0.41, 0.41], pool: [0.05, 0.065, 0.065], spark: [0.5, 0.6, 0.6], dust: [0.5, 0.58, 0.56], bars: 0 },
    wild: { earth: 0x5b6068, moss: 0x4b5d60, far: 0x4a5c50, bark: 0x6a625c, leaf: [0x7f9a8c, 0x98ab9c, 0x6a8880], low: 0x6f8c78, stone: 0x8a9294 },
  },
  // Nắng xiên cuối chiều: vàng chỉ nằm trên tán và thân, sàn giữ mát
  river: {
    beam: [0.08, 0.045], sky: 0xa8c8b0, ground: 0x4a3a20, moon: 0xffdca8, sun: [0.75, 0.62, 0.25], hemi: 0.7, key: 2.2, fog: [0x4a5a34, 34, 70], shade: [0.008, 0.03, 0.026], tint: [1.03, 1, 0.96], mist: [0.2, 0.19, 0.08, 0.4, -0.5, 1], lamps: 0.5, abyss: 0x3a5048,
    horizon: 0x8a8a50, envSun: 0xffc070, rim: [1, 0.78, 0.4], cap: [0.42, 0.27, 0.12], unseen: [0.4, 0.46, 0.46], leaves: [0.6, 2.2],
    shaft: { ray: [0.3, 0.25, 0.13], pool: [0.13, 0.095, 0.035], spark: [1, 0.8, 0.45], dust: [1, 0.82, 0.5], bars: 0 },
    wild: { earth: 0x40506a, moss: 0x304a5c, far: 0x46562e, bark: 0x7a5436, leaf: [0x7d9a48, 0xa8a850, 0x5f8448], low: 0x6c8a40, stone: 0x7c8480 },
  },
  // Mưa đêm xám than; hạ trùm thì tạnh, trời hửng
  village: {
    beam: [0.03, 0.02], sky: 0xa4b0ba, ground: 0x303236, moon: 0xdce6ee, sun: [-0.35, 1, 0.3], hemi: 0.95, key: 1.35, fog: [0x262b30, 30, 60], shade: [0.012, 0.015, 0.02], tint: [1, 1, 1.01], mist: [0.05, 0.06, 0.07, 0.7, -0.5, 1.1], lamps: 1, abyss: 0x2a3440,
    horizon: 0x3a4048, envSun: 0xc8d4dc, rim: [0.5, 0.58, 0.66], cap: [0.2, 0.15, 0.1], unseen: [0.34, 0.36, 0.42], leaves: [0.12, 2.2], rain: 0.6,
    shaft: { ray: [0, 0, 0], pool: [0, 0, 0], spark: [0, 0, 0], dust: [0, 0, 0], bars: 0 },
    wild: { earth: 0x62605e, moss: 0x585a5a, far: 0x3e4642, bark: 0x54483f, leaf: [0x5f6e66, 0x6e7c70, 0x525c58], low: 0x55665a, stone: 0x6e7478, wet: true },
    after: {
      beam: [0.08, 0.045], sky: 0xe6dcc8, ground: 0x5a5248, moon: 0xffe2b4, hemi: 1.15, key: 1.9, fog: [0xa89c88, 34, 68], shade: [0.02, 0.018, 0.022], tint: [1.03, 1, 0.96], mist: [0.34, 0.27, 0.18, 0.4, -0.5, 1.1],
      rim: [1, 0.84, 0.6], unseen: [0.5, 0.48, 0.46], leaves: [0.35, 2.2], rain: 0, shaft: { ray: [0.7, 0.55, 0.32], pool: [0.13, 0.1, 0.05], spark: [1, 0.85, 0.6], dust: [1, 0.86, 0.6], bars: 0 },
    },
  },
  // Chương 4, màu đầu tiên. Đêm hội: nền lam, đèn lồng ấm
  fair: {
    beam: [0.05, 0.045], sky: 0x86a4e0, ground: 0x2c2636, moon: 0xb0c8ff, hemi: 0.95, key: 1.4, fog: [0x1c2744, 30, 62], shade: [0.016, 0.026, 0.06], tint: [1.03, 1, 0.99], mist: [0.05, 0.07, 0.15, 0.7, -0.5, 1.1], lamps: 1, abyss: 0x22345c, sakura: 0.55,
    horizon: 0x3a4470, envSun: 0xffb46a, rim: [0.5, 0.62, 1], cap: [0.2, 0.15, 0.12], unseen: [0.26, 0.3, 0.44],
    // giữa trời thì trăng rơi thành mảng mềm, không song cửa
    shaft: { ray: [0.16, 0.22, 0.42], pool: [0.035, 0.05, 0.1], spark: [1, 0.8, 0.5], dust: [1, 0.82, 0.55], bars: 0 },
    wild: { earth: 0x4c5468, moss: 0x405262, far: 0x2e3c48, bark: 0x54483f, leaf: [0x4f6a6c, 0x5e7a70, 0x455c62], low: 0x4c6a62, stone: 0x6c7484 },
  },
  // Đường lên đền cáo: vào đèo còn đêm lam, tới miệng hang thì sương ửng hồng. Trời đổi theo quãng đường kiệu đã đi (`gfx.dawn`)
  pass: {
    beam: [0.05, 0.045], sky: 0x90a8dc, ground: 0x2e2e42, moon: 0xb8ccf4, sun: [0.55, 0.8, 0.3], hemi: 0.95, key: 1.3, fog: [0x2b3650, 30, 62], shade: [0.014, 0.024, 0.052], tint: [1.01, 1, 1], mist: [0.08, 0.11, 0.19, 0.7, -1.4, 1.6], lamps: 1, abyss: 0x2a3a58,
    horizon: 0x58608a, envSun: 0xffb884, rim: [0.5, 0.62, 0.95], cap: [0.2, 0.18, 0.2], unseen: [0.34, 0.38, 0.5], leaves: [0.16, 3],
    shaft: { ray: [0.14, 0.2, 0.36], pool: [0.03, 0.045, 0.085], spark: [1, 0.8, 0.5], dust: [1, 0.84, 0.6], bars: 0 },
    wild: { earth: 0x565e6e, moss: 0x48586a, far: 0x46525e, bark: 0x6a5248, leaf: [0x4e7468, 0x5c8272, 0x42665e], low: 0x58766c, stone: 0x868e9c },
    after: {
      beam: [0.08, 0.045], sky: 0xd8cede, ground: 0x4c4450, moon: 0xffd8bc, hemi: 1.1, key: 1.65, fog: [0x9a8c9c, 32, 64], shade: [0.02, 0.02, 0.03], tint: [1.02, 1, 0.98], mist: [0.34, 0.27, 0.3, 0.6, -1.4, 1.6],
      horizon: 0xe0a898, envSun: 0xffc8a0, rim: [0.95, 0.76, 0.72], cap: [0.3, 0.25, 0.24], unseen: [0.48, 0.46, 0.52], leaves: [0.28, 3],
      shaft: { ray: [0.5, 0.38, 0.3], pool: [0.1, 0.075, 0.055], spark: [1, 0.85, 0.65], dust: [1, 0.86, 0.68], bars: 0 },
    },
  },
  // Hang ngọc lam, nến cưới đỏ, khói tím
  foxden: { bold: [1, 0.5], beam: [0, 0], sky: 0x7ccfc4, ground: 0x341a30, moon: 0x94dcd6, shade: [0.02, 0.05, 0.06], tint: [1.04, 0.99, 0.99], hemi: 0.95, key: 1.45, mist: [0.09, 0.05, 0.15, 1.2, -0.9, 1.5], lamps: 0.85, abyss: 0x1c5050 },
};
