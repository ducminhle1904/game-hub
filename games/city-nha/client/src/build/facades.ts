// Bảng mặt tiền: 20 cách chia cửa sổ x 12 màu khung, tĩnh, Worker và luồng vẽ dùng chung. Shader đọc bảng này để vẽ cửa sổ lên tường hai tam giác.
import { lin } from './mesh.ts';

/** cách chia mặt tiền: ô riêng trên tường, sọc đứng, dải ngang, vách kính, vách kính có khung chéo */
export const S = { punched: 0, ribs: 1, ribbon: 2, curtain: 3, diagrid: 4 } as const;
export interface Face {
  /** nhịp cột, mét; số thật là cạnh tường chia trọn nhịp */ bay: number; /** kính lùi sâu vào tường, mét */ depth: number; style: number; /** độ soi trời */ shine: number;
  /** ô cửa trong một nhịp, một tầng, 0..1 */ x0: number; x1: number; y0: number; y1: number;
  glass: number; /** phần ô có rèm */ blind: number; /** một phòng ban rộng mấy nhịp */ zone: number; /** 0 nhà ở, 1 văn phòng */ office: number;
  /** nan kính: dọc, ngang */ mx: number; my: number; /** viền quanh ô: 0 không, 1 bậu và lanh tô, 2 khung gỗ bao quanh, 3 vòm gạch, 4 lanh tô thẳng dày */ rim: number;
}
const f = (o: Partial<Face>): Face => ({ bay: 2.4, depth: 0.2, style: 0, shine: 0.75, x0: 0.27, x1: 0.73, y0: 0.27, y1: 0.8, glass: 0x35505f, blind: 0.5, zone: 1, office: 0, mx: 1, my: 2, rim: 1, ...o });
export const FACES = {
  /** cửa đẩy một trên một, nhà gạch */ sash: f({}),
  /** sáu trên sáu, thuộc địa */ sash66: f({ mx: 3, my: 4, rim: 2, depth: 0.1, x0: 0.29, x1: 0.71, y0: 0.27, y1: 0.8, glass: 0x33454e }),
  /** ván, hai trên hai */ wood: f({ mx: 2, my: 2, rim: 2, depth: 0.09 }),
  /** đôi cửa, có trụ giữa */ pair: f({ bay: 3.1, x0: 0.15, x1: 0.85, mx: 2, my: 2, depth: 0.16 }),
  /** cao, tầng chính của nhà phố */ tall: f({ bay: 2, x0: 0.24, x1: 0.76, y0: 0.14, y1: 0.86, my: 2 }),
  arch: f({ bay: 2.2, x0: 0.24, x1: 0.76, y0: 0.18, y1: 0.86, my: 3, rim: 3, depth: 0.3 }),
  /** kho, xưởng: khung thép nhiều ô */ mill: f({ bay: 3.3, x0: 0.1, x1: 0.9, y0: 0.2, y1: 0.86, mx: 5, my: 5, rim: 4, depth: 0.24, glass: 0x43585c, blind: 0.1, office: 1, zone: 2 }),
  /** trường, bệnh viện: ba tấm lớn */ school: f({ bay: 3.2, x0: 0.08, x1: 0.92, y0: 0.28, y1: 0.88, mx: 3, my: 2, rim: 4, depth: 0.2, blind: 0.4, office: 1, zone: 3 }),
  /** nhà phố mới, cửa lớn hai tấm */ modern: f({ bay: 3, x0: 0.14, x1: 0.86, y0: 0.18, y1: 0.86, mx: 2, my: 1, rim: 0, depth: 0.16, shine: 0.9 }),
  /** cửa kính ra ban công */ door: f({ bay: 3, x0: 0.12, x1: 0.88, y0: 0.02, y1: 0.78, mx: 3, my: 1, rim: 0, depth: 0.14, shine: 0.85 }),
  ribbon: f({ bay: 1.6, style: S.ribbon, depth: 0.3, x0: 0, x1: 1, y0: 0.32, y1: 0.86, shine: 0.95, office: 1, zone: 5, blind: 0.25, glass: 0x40505a }),
  /** gạch và gang, văn phòng 1900 */ iron: f({ bay: 2.7, depth: 0.42, x0: 0.2, x1: 0.8, y0: 0.24, y1: 0.82, glass: 0x2e4152, zone: 3, office: 1, mx: 2, rim: 4 }),
  deco: f({ bay: 2.1, style: S.ribs, depth: 0.5, x0: 0.26, x1: 0.76, y0: 0.26, y1: 0.86, glass: 0x26323e, shine: 0.7, zone: 4, office: 1, blind: 0.35 }),
  slab: f({ bay: 1.6, style: S.curtain, depth: 0.16, x0: 0.07, x1: 0.93, y0: 0.3, y1: 0.95, glass: 0x3d6a72, shine: 0.95, zone: 6, office: 1, blind: 0.25 }),
  slabDark: f({ bay: 1.6, style: S.curtain, depth: 0.16, x0: 0.07, x1: 0.93, y0: 0.3, y1: 0.95, glass: 0x3b3a38, shine: 0.95, zone: 6, office: 1, blind: 0.25 }),
  glass: f({ bay: 1.6, style: S.curtain, depth: 0.1, x0: 0.03, x1: 0.97, y0: 0.14, y1: 0.98, glass: 0x3f7da6, shine: 1.25, zone: 7, office: 1, blind: 0.16 }),
  glassGreen: f({ bay: 1.6, style: S.curtain, depth: 0.1, x0: 0.03, x1: 0.97, y0: 0.14, y1: 0.98, glass: 0x4a92a0, shine: 1.2, zone: 7, office: 1, blind: 0.16 }),
  /** tương lai */ next: f({ bay: 2.2, style: S.diagrid, depth: 0.12, x0: 0.02, x1: 0.98, y0: 0.1, y1: 0.98, glass: 0x5f8fc0, shine: 1.2, zone: 8, office: 1, blind: 0.1 }),
  /** sảnh, phòng kính tầng trệt */ lobby: f({ bay: 2.2, x0: 0.03, x1: 0.97, y0: 0.03, y1: 0.92, mx: 1, my: 1, rim: 0, depth: 0.25, shine: 0.9, blind: 0, office: 1, zone: 9 }),
  /** ô nhỏ trên cao: buồng tắm, tường hông */ slot: f({ bay: 3.6, x0: 0.36, x1: 0.6, y0: 0.42, y1: 0.8, mx: 1, my: 2 }),
} satisfies Record<string, Face>;
export type FaceName = keyof typeof FACES;
export const TRIMS = { white: 0xf1ece0, cream: 0xe4d7bf, stone: 0xcfc8b8, bronze: 0x3a3532, black: 0x23262a, green: 0x2f5443, navy: 0x2b3f5c, brown: 0x7a4e3c, gray: 0x8d9299, red: 0x7a2f2a, gold: 0xd6b070, patina: 0x6fb09c } as const;
export type Trim = keyof typeof TRIMS;
const NF = Object.keys(FACES) as FaceName[], NT = Object.keys(TRIMS) as Trim[];
export const ROWS = 256, TEX = 5;
/** dòng số của một mặt tiền trong bảng */
export const face = (n: FaceName, t: Trim): number => NF.indexOf(n) * NT.length + NT.indexOf(t);
export const faceOf = (row: number): Face => FACES[NF[Math.floor(row / NT.length)]];
/** ruột bảng cho GPU: 5 điểm ảnh RGBA mỗi dòng */
export function faceTable(): Float32Array<ArrayBuffer> {
  const a = new Float32Array(ROWS * TEX * 4); NF.forEach((n, i) => NT.forEach((t, j) => { const r = FACES[n], g = lin(r.glass), c = lin(TRIMS[t]); a.set([r.bay, r.style, r.depth, r.shine, r.x0, r.x1, r.y0, r.y1, ...g, r.blind, ...c, r.zone, r.office, r.mx, r.my, r.rim], (i * NT.length + j) * TEX * 4); })); return a;
}
if (NF.length * NT.length > ROWS) throw new Error('bảng mặt tiền quá 256 dòng');
