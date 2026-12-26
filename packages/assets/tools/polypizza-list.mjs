// Danh sách model CC0 trên poly.pizza: tên -> [id, kích thước mét, trục đo ('h' cao | 'w' cạnh ngang dài nhất), khử màu 0..1]
export const PROPS = {
  palm1: ['A6cKJYFsIb', 6.5, 'h'], palm2: ['DsrrAYmucG', 7, 'h'], palm3: ['P0tgwyXBgr', 6, 'h'],
  tree2: ['9nvGuZlbpE', 5.5, 'h'],
  rock1: ['RtLRqYjfMs', 1.4, 'w'], rock2: ['4MUaQTcDdc', 1.6, 'w'], rock3: ['54jZKTAt5p', 3, 'w', 0.8], rock5: ['li0YBlBEMz', 3.4, 'w', 0.8],
  boat: ['5UEl54KsuC', 4.2, 'w'], sailboat: ['BgSZXwmm7k', 7, 'w'],
  hut1: ['4MJWbyd6vw', 4.2, 'h'], hut2: ['wxi3kAu5ey', 4.2, 'h'], house: ['g7eSJLFi4V', 5, 'h'],
  stall1: ['DGIM5HGISb', 3, 'h'],
  bonfire1: ['Azj9hJwwwG', 1.1, 'w'], bonfire2: ['k1e0cOzi8A', 1.1, 'w'],
  bucketFish: ['G61jVPof0G', 0.7, 'h'],
  bush2: ['BVYSNurXMV', 1, 'h'],
  grass2: ['vUJjrRsFp4', 0.45, 'h'], grass3: ['JSIYtscPmP', 0.8, 'h'],
  mushroom: ['db1tjMhmiA', 0.35, 'h'], fern: ['jqcanvH7D6', 0.7, 'h'],
  signArrow: ['dwmvPHHCdq', 1.6, 'h'],
  log: ['L4E32Wee6C', 1.6, 'w'], logs: ['fei4I7FfrJ', 1.5, 'w'],
  anchor: ['ejWQny9Gcz', 1.3, 'h'],
  flag: ['FuOkF3WBrx', 2.4, 'h'],
  rod1: ['0YAR0Lg58p', 2.2, 'h'], rod2: ['lDlWQjn9Zg', 2.2, 'h'], rod3: ['aOabqWh68m', 2.2, 'h'],
  lure1: ['JknXyvHxtD', 0.12, 'w'], lure2: ['h6fXsojX9b', 0.12, 'w'], lure3: ['2dkfIrm95d', 0.12, 'w'],
  rod4: ['skqPvEIpve', 2.2, 'h'], rod5: ['9AOHhRPHE7', 2.2, 'h'],
  skull: ['YgmRBtFlcF', 0.9, 'h'], bone: ['A67un3x9nV', 3, 'h'], crystal1: ['pf5lzmgr2J', 1.6, 'h'], crystal2: ['nBlnK8G6xw', 1.2, 'h'], mineral: ['STixpWYaTd', 1.4, 'h'],
  lavaTree1: ['9gRfmVKx9W', 4, 'h'], lavaTree2: ['sTYjmQObr1', 4, 'h'], deadSnow: ['PILl2nbDNz', 4, 'h'], bushSnow: ['H4IEAwYl1z', 1, 'h'], rockSnow: ['eZRzCg5BcR', 2, 'w'],
  iceBlock: ['dEY0gPZNzG', 1, 'h'], wreck: ['4qia78IBmZ', 7, 'w'], tribal: ['t91lDHaqRW', 2.6, 'h'], statueFox: ['abxyXID5EA', 1.8, 'h'], archRound: ['B9QABewqLv', 3.6, 'h'], column: ['wLubNpOTX4', 2.6, 'h'], columnBroken: ['6y1EFzpRI9', 2.2, 'h'],
  pot: ['jAUb3FoCN7', 0.5, 'h'],
  chestGold: ['4jqKCGHpUO', 0.8, 'h'], chestClosed: ['AngpV0HxD8', 0.65, 'h'], coinPile: ['VaGFKE0n0F', 0.8, 'w'], cannon: ['J15vlPVvKK', 1.7, 'w'],
  shipBig: ['mEQj2wZ3GC', 12, 'w'], skull2: ['DJT7N0HuVB', 0.9, 'h'],
};
/** Chỉnh màu (tuyến tính) cho model nướng ra lệch tông ảnh bìa Pirate Kit: tên -> hàm (màu cũ) -> màu mới. */
const lin = (hex) => [16, 8, 0].map((s) => (((hex >> s) & 255) / 255)).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** giữ chuyển độ gốc sẫm ngọn sáng nhưng phần tối là xanh/cam ấm chứ không đen */
const ramp = (lo, hi, top) => { const a = lin(lo), b = lin(hi); return (c) => { const t = Math.sqrt(Math.min(1, lum(c) / top)); return a.map((x, k) => x + (b[k] - x) * t); }; };
const blade = ramp(0x3f7c30, 0xa6d63e, 0.3), stem = ramp(0x3f7c30, 0x8cc83a, 0.3);
// gỗ: sáng và ấm cùng họ với heroes/wood.py; sắt đen nhấc lên màu sắt của wood.py; vàng, xương giữ nguyên
const wood = (c) => (c[0] > c[1] && c[1] > c[2] && c[0] < 0.3 ? [c[0] * 4.6, c[1] * 3.9, c[2] * 2.6] : c[0] < 0.07 && c[2] < 0.07 ? lin(0x5e5666) : c);
/** phần nâu của một món: đổi sang màu `hex`, giữ sáng tối tương đối so với `ref` (độ chói của màu gốc) */
const tone = (hex, ref) => (c) => lin(hex).map((x) => Math.min(1, (x * lum(c)) / ref));
const warm = (c) => c[0] > c[2] * 1.25 && c[1] < c[0];
const bark = tone(0x8f5c36, 0.079), cut = tone(0xcd955a, 0.094), post = tone(0xb9804a, 0.18), arrow = tone(0xc4533a, 0.079), pail = tone(0xb9804a, 0.059);
export const RECOLOR = {
  fern: ramp(0x33703a, 0x7cbf3c, 0.2), grass2: blade, grass3: blade,
  bush2: (c) => [0.17, 0.4, 0.032].map((x) => (x * c[1]) / 0.45), // cùng họ với lá cọ
  skull2: (c) => lin(0xf0e2c0).map((x) => Math.min(1, (x * lum(c)) / 0.39)),
  skull: tone(0xe6d6b0, 0.24),
  chestGold: wood, chestClosed: wood,
  log: (c) => (lum(c) > 0.087 ? cut(c) : bark(c)),
  signArrow: (c) => (c[1] < c[0] * 0.3 ? arrow(c) : post(c)),
  bucketFish: (c) => (warm(c) ? pail(c) : c),
  deadSnow: (c) => (c[2] > c[1] ? lin(0xeaf2fa) : c), // tuyết trắng, không lem tím
};

/** Game chỉ vẽ bản ~far của các món này (kit.ts FAR, sky.ts): không ghi bản gần vào props.glb.
 *  chestGold (view-jobs), bucketFish (sảnh), tree2 (flora) còn được lấy bằng tên trần nên không nằm đây. */
export const FAR_ONLY = new Set(['coinPile', 'cannon', 'house', 'coinBag', 'logs', 'tribal', 'statueFox', 'wreck', 'archRound', 'bone', 'lavaTree1', 'lavaTree2', 'deadSnow', 'shipBig']);

/** Bậc chi tiết thấp hơn (tools/lod.mjs): tên -> [~mid, ~low]. Số = ngân sách tam giác; cọ dựng lại theo số cạnh thân và số đốt, bụi theo số cạnh mỗi lá. */
const PALM = [{ sides: 9, rings: 18, steps: 8 }, { sides: 5, rings: 8, steps: 3 }];
export const LOD = {
  palm1: PALM, palm2: PALM, palm3: PALM, tree2: [900, 280], bush2: [{ sides: 10, back: true }, { sides: 5, core: 8 }], fern: [180, 70], grass2: [70, 36], grass3: [80, 44],
  rock1: [220, 120], rock2: [220, 60], rock3: [220, 60], rock5: [220, 60],
};

/** Model có xương + animation: tên -> [id, dài mét] (giữ nguyên skin). */
export const ACTORS = {
  clownfish: ['769fHo3eEB'], butterfly: ['s2MkBeSzGy'], tang: ['D36zsP5ESu'], snapper: ['BRKfDKwPTv'], puffer: ['UKHtgpxTOk'], swordfish: ['7hMOlBjln0'],
  cat2: ['2f54vbV0In'], captain: ['sN18LyyHAU'], crab: ['Gs3yfsV5lB'],
  // mốc 2
  anglerfish: ['MRjSlwCjHM'], lionfish: ['czsz9Baw86'], goblinshark: ['JQrBevTzgD'], piranha: ['F7bCnF1BFf'], turbot: ['E8NjhhdvSU'], flatfish: ['X5EjEA6fMF'], sunfish: ['UpDxLf8yue'], tuna: ['1tycAcvSVW'], blobfish: ['7Jh8vsARfN'], shark: ['sZR8AMLMz5'],
  fishA: ['BEcU9rjiAq'], fishB: ['XWl86YFtpF'], fishC: ['Ymu8ftrmuT'], shark2: ['AyHTK3zUSG'], dolphin: ['3LzFgI3GLO'], manta: ['yzD8b7ZHZm'], whale: ['JGFwp6xWgk'],
  mackerel: ['uassUTYYae'], tuna2: ['kwhaORGzCC'], squid: ['gReSPnGdkr'], grouper: ['Q2GNw9TRzF'], yellowtang: ['CrDlkPLon0'], parrotfish: ['lj0WFfJkbb'], fox: ['Bc97C66HKi'],
};

/** Nâng sáng, tươi cho actor xỉn màu (tuyến tính): độ sáng, độ tươi, ám màu. Màu gần đen (mắt) giữ nguyên. */
const bright = (gain, sat, tint = [1, 1, 1]) => (c) => {
  const l = lum(c);
  return l < 0.016 ? c : c.map((x, k) => Math.min(1, Math.max(0, l + (x - l) * sat) * gain * tint[k]));
};
const SLATE = [0.9, 1, 1.14]; // xám cá mập ngả xanh cho khỏi chết màu
export const ACTOR_COLOR = {
  goblinshark: bright(2.1, 1.3, SLATE), shark: bright(2.2, 1.3, SLATE), tuna: bright(1.6, 1.25),
  tang: bright(1.6, 1.2), turbot: bright(1.9, 1.3), piranha: bright(1.9, 1.15), anglerfish: bright(1.7, 1.1), cat2: bright(1.6, 1.1),
};

/** Cách làm mềm từng prop (tools/soften.py). Không khai báo = `bo`.
 *  mem: khối hữu cơ, chia mịn | bo: khối cứng, bo cạnh (bevel: 0 = chỉ làm mượt pháp tuyến)
 *  cong: chia nhỏ theo đường cong, không co (thùng, thuyền) | sac: giữ nguyên, pháp tuyến phẳng (pha lê, băng, khoáng)
 *  mong: vỏ mỏng hai mặt, không qua bước hàn của Blender
 *  tris: ngân sách tam giác (mặc định 2 lần model gốc, tối đa 8000) */
const mem = (o) => ({ kieu: 'mem', ...o }), cong = (o) => ({ kieu: 'cong', ...o }), bo = (o) => ({ kieu: 'bo', ...o }), sac = { kieu: 'sac' };
export const SOFT = {
  palm1: mem({ tris: 4400 }), palm2: mem({ tris: 4400 }), palm3: mem({ tris: 4200 }), tree2: mem({ tris: 3600 }),
  rock1: mem({ tris: 1100 }), rock2: mem({ tris: 500 }), rock3: mem({ tris: 700 }), rock5: mem({ tris: 1100 }), rockSnow: mem({ tris: 360 }),
  bush2: mem({ tris: 2600 }), bushSnow: mem({ tris: 700 }), grass2: mem({ tris: 260 }), grass3: mem({ tris: 520 }), fern: mem(),
  mushroom: mem({ tris: 320 }), bone: mem(), skull: mem({ tris: 900 }), skull2: mem({ tris: 1420 }), deadSnow: mem(),
  lavaTree1: mem(), lavaTree2: mem(), bucketFish: mem({ tris: 5400 }), logs: bo(), log: mem(), bonfire1: mem(), bonfire2: cong(),
  boat: cong({ tris: 1400 }), sailboat: cong({ tris: 3000 }), wreck: cong({ tris: 6300, mong: true }),
  column: bo({ tris: 900 }), house: bo({ tris: 11878 }),
  crystal1: sac, crystal2: sac, mineral: sac, iceBlock: sac,
};
