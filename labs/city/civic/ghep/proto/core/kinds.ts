// Bảng loại sự kiện. `v`: vui hay buồn (-1..1), `w`: nặng cỡ nào với người ngoài cuộc (0..100), `root`: được phép không có nguyên nhân là sự kiện khác.
import { CATALOG } from './catalog.ts';
export interface Kind { v: number; w: number; root?: true }
export const KINDS: Record<string, Kind> = {
  // thành phố
  start: { v: 0, w: 0, root: true }, storm: { v: -0.4, w: 30, root: true }, feast: { v: 0.6, w: 25, root: true }, boom: { v: 0.5, w: 35, root: true }, slump: { v: -0.6, w: 45, root: true },
  plague: { v: -0.6, w: 45, root: true }, outbreak: { v: -0.8, w: 80 }, shut: { v: -0.4, w: 45 }, reopen: { v: 0.5, w: 35 }, mayor: { v: 0.2, w: 45 }, unit: { v: 0.5, w: 45 }, rebuilt: { v: 0.5, w: 25 },
  // đời người
  come: { v: 0.2, w: 10 }, back: { v: 0.4, w: 25 }, leave: { v: -0.3, w: 22 }, born: { v: 0.9, w: 40 }, school: { v: 0.3, w: 8 }, grown: { v: 0.4, w: 14 }, shaped: { v: -0.4, w: 35 }, retire: { v: 0.2, w: 12 },
  die: { v: -1, w: 70 }, adopt: { v: 0.6, w: 60 }, moved: { v: 0.1, w: 10 }, heir: { v: 0.1, w: 25 },
  // tình cảm
  met: { v: 0.1, w: 5 }, friend: { v: 0.5, w: 10 }, foe: { v: -0.5, w: 22 }, makeup: { v: 0.8, w: 55 }, crush: { v: 0.3, w: 12 }, date: { v: 0.8, w: 28 }, refuse: { v: -0.5, w: 20 }, split: { v: -0.5, w: 28 },
  wed: { v: 1, w: 50 }, affair: { v: -0.3, w: 50 }, exposed: { v: -0.9, w: 68 }, forgive: { v: 0.5, w: 50 }, divorce: { v: -0.8, w: 55 }, preg: { v: 0.6, w: 22 }, quarrel: { v: -0.4, w: 14 },
  // việc làm, tiền bạc
  hire: { v: 0.5, w: 8 }, quit: { v: 0, w: 10 }, fired: { v: -0.7, w: 32 }, laid: { v: -0.7, w: 34 }, order: { v: 0.5, w: 25, root: true }, lost: { v: -0.5, w: 30 }, cut: { v: -0.5, w: 36 }, raise: { v: 0.5, w: 18 },
  strike: { v: -0.3, w: 65 }, won: { v: 0.7, w: 55 }, broken: { v: -0.6, w: 55 }, open: { v: 0.6, w: 35 }, close: { v: -0.6, w: 48 }, maimed: { v: -0.8, w: 48 },
  broke: { v: -0.7, w: 32 }, aid: { v: 0.8, w: 40 }, evict: { v: -0.8, w: 48 },
  // lòng người
  low: { v: -0.7, w: 34 }, hooked: { v: -0.7, w: 40 }, sober: { v: 0.8, w: 42 }, drink: { v: -0.1, w: 6 }, keys: { v: 0.7, w: 34 }, hear: { v: 0, w: 8 }, left: { v: -0.5, w: 34 },
  // phạm pháp
  brawl: { v: -0.7, w: 45 }, theft: { v: -0.6, w: 38 }, murder: { v: -1, w: 98 }, arrest: { v: -0.4, w: 45 }, jailed: { v: -0.6, w: 50 }, freed: { v: 0.4, w: 32 }, wrong: { v: -0.8, w: 72 }, clear: { v: 0.8, w: 75 }, cold: { v: -0.4, w: 34 }, confess: { v: 0.2, w: 62 },
  // sức khoẻ, sự cố
  ill: { v: -0.5, w: 12 }, admit: { v: -0.3, w: 22 }, heal: { v: 0.7, w: 25 }, cripple: { v: -0.8, w: 48 }, collapse: { v: -0.6, w: 34 },
  crash: { v: -0.9, w: 60 }, call: { v: 0.1, w: 8 }, nounit: { v: -0.7, w: 50 }, reach: { v: 0.2, w: 14 }, clean: { v: 0.2, w: 10 },
  fire: { v: -0.9, w: 62 }, spread: { v: -0.9, w: 62 }, out: { v: 0.5, w: 30 }, ruin: { v: -1, w: 68 }, hero: { v: 1, w: 75 }, saved: { v: 0.8, w: 40 },
  // chuyện ấm, của nhóm `world`
  propose: { v: 0.9, w: 34 }, party: { v: 0.7, w: 26 }, repay: { v: 0.9, w: 55 }, gather: { v: 0.9, w: 58 }, grad: { v: 0.8, w: 36 }, promo: { v: 0.6, w: 30 }, teach: { v: 0.6, w: 32 }, bury: { v: -0.2, w: 26 }, spared: { v: 0.9, w: 56 }, together: { v: 0.8, w: 46 }, found: { v: 0.5, w: 26 }, contest: { v: 0.5, w: 30 }, atone: { v: 0.2, w: 24 },
  // thành phố tự chỉnh
  tax: { v: -0.1, w: 24 }, grow: { v: 0.5, w: 22 },
  // vòng 4: thêm vào cuối, tên lấy theo danh mục của `world`
  'phai-long': { v: 0.5, w: 18 }, 'lam-mai': { v: 0.5, w: 20 },
  ...Object.fromEntries(CATALOG.map((r) => [r.id, { v: r.v, w: [12, 31, 45][r.co] }])),
  // thành phố tự học (civ/). Các việc này luôn phải có nguyên nhân, trừ mất mùa
  dearth: { v: -0.6, w: 45, root: true }, named: { v: -0.3, w: 34 }, act: { v: 0.2, w: 40 }, worked: { v: 0.7, w: 42 }, failed: { v: -0.5, w: 42 }, meh: { v: 0, w: 14 }, solved: { v: 0.7, w: 48 }, repeal: { v: -0.2, w: 42 }, tweak: { v: 0.2, w: 16 }, heard: { v: 0.1, w: 14 }, plea: { v: -0.2, w: 34 }, struck: { v: 0.6, w: 60 }, bust: { v: -0.8, w: 70 }, decay: { v: -0.4, w: 34 }, mended: { v: 0.5, w: 34 }, reject: { v: -0.2, w: 30 }, own: { v: 0.1, w: 12 },
  idea: { v: 0.3, w: 24 }, fiasco: { v: -0.5, w: 34 }, invent: { v: 0.9, w: 74 }, improve: { v: 0.6, w: 40 }, took: { v: 0.4, w: 26 }, lost2: { v: -0.6, w: 55 }, era: { v: 0.4, w: 70 }, label: { v: 0.4, w: 60 },
  site: { v: 0.2, w: 12 }, built: { v: 0.4, w: 22 }, raised: { v: 0.3, w: 20 }, razed: { v: -0.2, w: 22 }, converted: { v: 0.2, w: 24 }, road: { v: 0.5, w: 40 }, stall: { v: -0.4, w: 26 },
  rally: { v: -0.3, w: 46 }, revolt: { v: -0.6, w: 80 }, crushed: { v: -0.7, w: 70 }, regime: { v: 0.4, w: 90 }, scandal: { v: -0.7, w: 62 }, heirto: { v: 0.1, w: 50 },
};
export const KIND_IDS = Object.keys(KINDS);
export const KIND_NO: Record<string, number> = Object.fromEntries(KIND_IDS.map((k, i) => [k, i]));
