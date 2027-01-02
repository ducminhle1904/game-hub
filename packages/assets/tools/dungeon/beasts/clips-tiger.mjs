// Clip của cọp. Đi, chạy, rình chuyển từ Wolf CC0 (Quaternius); còn lại tự làm trên cùng bộ xương.
// Giây trong clip mà đòn chạm: xem HIT, game đọc lại ở rigs.ts.
import { FEET, add, feet, gait, keys, tail } from './rig.mjs';

const TURN = { hips: 'Back', spine1: 'Torso', spine2: 'Torso2', chest: 'Torso3', neck: 'Neck2', head: 'Head', earL: 'Ear1.L', earR: 'Ear1.R', tail1: 'Tail2', tail2: 'Tail3', tail3: 'Tail4', tail4: 'Tail5', tail5: 'Tail6', tail6: 'Tail7',
  hockL: 'BackLowerLeg.L', hockR: 'BackLowerLeg.R', handL: 'FF.L', handR: 'FF.R', footL: 'FFB.L', footR: 'FFB.R' };
const FOOT = { handL: 'IKFrontLeg.L', handR: 'IKFrontLeg.R', footL: 'IKBackLeg.L', footR: 'IKBackLeg.R' };
const S = Math.sin, TAU = Math.PI * 2;

/** Tư thế của Wolf ở giây t, đặt lên xương cọp. k: nhân độ nhún và quãng chân. */
export const wolf = (src, clip, t, k = 1) => {
  const f = src.at(clip, t), hips = f.shift('Back'), out = { q: new Map(Object.entries(TURN).map(([b, n]) => [b, f.turn(n)])), x: hips.x * 0.6, y: hips.y * k, z: hips.z * k };
  for (const [foot, n] of Object.entries(FOOT)) { const d = f.shift(n); Object.assign(out, { [`${foot}.x`]: d.x, [`${foot}.y`]: d.y * k, [`${foot}.z`]: d.z * k }); }
  return out;
};

/**
 * Bước chân của Wolf đặt lại cho lùi đều `speed` m/s khi chạm đất: clip gốc có chân trước và chân sau lùi khác tốc độ nên bàn chân trượt tới 40%.
 * Giữ nguyên lúc nào chân nào chạm đất, độ nhấc và dáng thân. hind: nhân độ nhấc chân sau, chân sói dài hơn nên nhấc y nguyên thì cổ chân cọp chạm háng, gối lật. Trả hàm(u) → kênh bàn chân, u từ 0 tới 1 trong một chu kỳ.
 */
export const planted = (src, clip, speed, hind = 1) => {
  const N = 120, dur = src.length(clip), path = Array.from({ length: N }, (_, i) => { const f = src.at(clip, (i / N) * dur); return Object.fromEntries(Object.entries(FOOT).map(([k, n]) => [k, f.shift(n)])); });
  const legs = Object.keys(FOOT).map((foot) => {
    const p = path.map((q) => q[foot]), low = Math.min(...p.map((v) => v.y)), down = p.map((v, i) => v.y < low + 0.045 && p[(i + 1) % N].z <= v.z + 1e-4);
    // quãng chạm đất: dải liền dài nhất, tính vòng
    let best = [0, 0];
    for (let i = 0; i < N; i++) { let n = 0; while (n < N && down[(i + n) % N]) n++; if (n > best[1]) best = [i, n]; }
    const [from, n] = best, mid = p[(from + (n >> 1)) % N];
    return { foot, from: from / N, duty: n / N, z: mid.z, x: mid.x, lift: (u) => Math.max(0, p[Math.floor((u % 1) * N)].y - low) * (foot.startsWith('foot') ? hind : 1) };
  });
  return (u) => Object.assign({}, ...legs.map(({ foot, from, duty, z, x, lift }) => {
    const s = gait({ beats: { [foot]: from }, duty, stride: speed * duty * dur, lift: 0 })(u), k = (((u - from) % 1) + 1) % 1, air = k < duty ? 0 : Math.sin(Math.PI * (k - duty) / (1 - duty));
    return { [`${foot}.z`]: z + s[`${foot}.z`], [`${foot}.x`]: x, [`${foot}.y`]: lift(u) * Math.min(1, air * 2.5) };
  }));
};

/** đuôi lượn: biên độ tăng dần về chóp, trễ pha dần */
const sway = (t, hz, amp, lift = 0) => tail(6, (i) => ({ y: amp * (0.4 + i * 0.16) * S(TAU * hz * t - i * 0.7), p: -lift * (i < 3 ? 0.5 : 1) }));
const breathe = (t, hz, k) => { const b = S(TAU * hz * t); return { y: 0.012 * k * b, 'chest.p': -1.2 * k * b, 'neck.p': 0.8 * k * b, 'head.p': 0.6 * k * b }; };
const crouch = (d, front = 0) => ({ y: -d, 'hips.p': front, 'neck.p': -front * 0.5, 'head.p': -front * 0.5 });
/** nằm sấp kiểu nhân sư: thân hạ sát đất, hai tay duỗi trước, chân sau gập bên sườn */
const LIE = { y: -0.86, 'hips.p': -2, 'handL.z': 0.44, 'handR.z': 0.52, 'handL.x': -0.04, 'handR.x': 0.04, 'footL.z': 0.56, 'footR.z': 0.50, 'footL.x': 0.16, 'footR.x': -0.16, 'footL.o': 0.35, 'footR.o': 0.35, 'footL.h': -66, 'footR.h': -66, 'handL.o': 0.5, 'handR.o': 0.5 };
/** tai cụp, mõm hơi ngước: từ góc máy của game phải thấy được vào họng */
const SAD = { 'neck.p': 8, 'head.p': -8, 'earL.p': -34, 'earR.p': -34, 'earL.r': -16, 'earR.r': 16 };
const LOWTAIL = tail(6, (i) => ({ p: [14, 10, 4, -6, -14, -8][i - 1] }));

export const HIT = { swipe: 0.5, pounce: 0.95, land: 0.1, roar: 0.55 };

export default (src) => {
  const W = src.length('Walk'), G = src.length('Gallop'), step = planted(src, 'Walk', 2.3), bound = planted(src, 'Gallop', 5.2, 0.45);
  return [
    { name: 'idle', dur: 4, loop: true, pose: (t) => add(breathe(t, 0.25, 1.6), sway(t, 0.25, 11, 4), { 'neck.p': 4, 'head.y': 5 * S(TAU * t / 4), 'head.p': 2, 'chest.y': 1.5 * S(TAU * t / 4), 'earL.r': -9 * Math.max(0, S(TAU * t / 2 + 1)) ** 8 }) },
    { name: 'walk', dur: W, loop: true, fps: 40, pose: (t) => add({ ...wolf(src, 'Walk', t), ...step(t / W) }, { y: -0.05, 'neck.p': 12, 'head.p': -6, 'chest.r': 3.5 * S(TAU * t / W), 'hips.r': -3 * S(TAU * t / W) }, sway(t, 1 / W, 7, 3)) },
    { name: 'run', dur: G, loop: true, fps: 60, pose: (t) => add({ ...wolf(src, 'Gallop', t, 0.8), ...bound(t / G) }, { y: -0.06, 'neck.p': 6, 'head.p': -4, 'earL.p': -22, 'earR.p': -22 }) },
    // rình: thân là sát đất, đầu thấp hơn vai, hai bả vai nhô luân phiên, đuôi chỉ giật chóp
    { name: 'stalk', dur: W * 1.5, loop: true, fps: 30, pose: (t) => { const u = t / 1.5; return add({ ...wolf(src, 'Walk', u, 0.9), ...step(u / W) }, crouch(0.42, 3), { 'neck.p': 20, 'head.p': -16, 'chest.r': 7 * S(TAU * u / W), 'hips.r': -5 * S(TAU * u / W), 'earL.p': -28, 'earR.p': -28 }, feet({ o: 0.5 }), tail(6, (i) => ({ p: [10, 6, 0, -6, -8, -8][i - 1], y: i > 3 ? 12 * S(TAU * u * 2 / W - i) : 0 }))); } },
    // vồ: thu mình lắc mông (gồng), bật, duỗi dài trên không; `land` nối tiếp lúc chạm đất
    { name: 'pounce', dur: 1.15, pose: (t) => add(keys([
      [0, {}], [0.28, { y: -0.40, z: -0.30, 'hips.p': 8, 'neck.p': 2, 'head.p': -14, 'handL.z': 0.16, 'handR.z': 0.16, 'tail1.p': -10, 'tail3.p': -16 }, 'o'],
      [0.55, { y: -0.46, z: -0.36, 'hips.p': 9 }], [0.68, { y: 0.10, z: 0.30, 'hips.p': -26, 'neck.p': 8, 'head.p': 8, 'jaw.p': 18, ...feet({ g: 1, y: 0.15 }, FEET.slice(0, 2)), 'handL.z': 0.35, 'handR.z': 0.35, 'handL.p': -30, 'handR.p': -30, 'footL.z': -0.45, 'footR.z': -0.45, 'footL.p': 50, 'footR.p': 50, 'footL.h': -12, 'footR.h': -12, 'tail1.p': 12, 'tail3.p': 10 }, 'i'],
      [0.95, { y: 0.12, z: 0.25, 'hips.p': 2, 'chest.p': 4, 'neck.p': -8, 'head.p': -4, 'jaw.p': 34, ...feet({ g: 1 }), 'handL.y': 0.78, 'handR.y': 0.66, 'handL.z': 0.84, 'handR.z': 0.90, 'handL.x': 0.14, 'handR.x': -0.14, 'handL.p': -58, 'handR.p': -52, 'footL.y': 0.42, 'footR.y': 0.34, 'footL.z': -0.74, 'footR.z': -0.66, 'footL.p': 78, 'footR.p': 78 }, 'o'], [1.15, { 'hips.p': 8 }],
    ])(t), { 'hips.y': t < 0.6 ? 7 * S(TAU * 4 * t) * Math.min(1, t / 0.25) * Math.min(1, (0.6 - t) / 0.1) : 0 }) },
    { name: 'land', dur: 0.75, pose: keys([
      [0, { y: 0.12, z: 0.25, 'hips.p': 14, 'neck.p': -8, 'jaw.p': 30, 'handL.z': 0.42, 'handR.z': 0.42, 'handL.p': -20, 'handR.p': -20, 'footL.g': 1, 'footR.g': 1, 'footL.y': 0.20, 'footR.y': 0.20, 'footL.z': -0.40, 'footR.z': -0.40, 'footL.p': 50, 'footR.p': 50 }],
      [0.10, { y: -0.34, z: 0.26, 'hips.p': 9, 'neck.p': 12, 'head.p': -10, 'handL.p': 0, 'handR.p': 0, 'handL.z': 0.36, 'handR.z': 0.36, 'footL.g': 0, 'footR.g': 0, 'footL.y': 0.1, 'footR.y': 0.1, 'footL.z': 0.10, 'footR.z': 0.10, 'footL.p': 0, 'footR.p': 0 }, 'i'],
      [0.20, { y: -0.44, z: 0.22, 'hips.p': -3, 'jaw.p': 12, 'footL.y': 0, 'footR.y': 0, 'footL.z': 0.18, 'footR.z': 0.18 }, 'o'], [0.75, { y: 0, z: 0, 'hips.p': 0, 'neck.p': 0, 'head.p': 0, 'jaw.p': 0, 'handL.z': 0, 'handR.z': 0, 'footL.z': 0, 'footR.z': 0 }],
    ]) },
    // vuốt: ngả người giơ tay phải cao (gồng dài, thấy từ trên), quật chéo sang trái
    { name: 'swipe', dur: 1.05, pose: keys([
      [0, {}], [0.34, { y: -0.14, z: -0.16, 'hips.p': -6, 'chest.y': -20, 'chest.r': 14, 'neck.y': -8, 'head.y': 16, 'head.p': -4, 'jaw.p': 10, 'handR.x': -0.80, 'handR.y': 1.30, 'handR.z': 0.12, 'handR.p': -40, 'handR.r': -40, 'handR.o': 0.8, 'handL.x': -0.06, 'handL.o': 0.3, 'tail1.y': 22, 'tail3.y': 20 }, 'o'],
      [0.44, { y: -0.16, 'handR.y': 1.38 }], [0.52, { y: -0.16, z: 0.22, 'hips.p': 5, 'chest.y': 26, 'chest.r': -10, 'neck.y': 6, 'head.y': -14, 'head.p': 4, 'jaw.p': 30, 'handR.x': 0.50, 'handR.y': 0.34, 'handR.z': 0.78, 'handR.p': 10, 'handR.r': 0, 'handR.o': 0.3, 'tail1.y': -20, 'tail3.y': -22 }, 'i'],
      [0.64, { 'chest.y': 31, 'handR.x': 0.66, 'handR.y': 0.10, 'handR.z': 0.50 }, 'o'], [1.05, { y: 0, z: 0, 'hips.p': 0, 'chest.y': 0, 'chest.r': 0, 'neck.y': 0, 'head.y': 0, 'head.p': 0, 'jaw.p': 0, 'handR.x': 0, 'handR.y': 0, 'handR.z': 0, 'handR.p': 0, 'handR.o': 0, 'handL.x': 0, 'handL.o': 0, 'tail1.y': 0, 'tail3.y': 0 }],
    ]) },
    // gầm: rụt cổ hít vào, rồi vươn đầu há miệng giữ lâu, cả thân rung
    { name: 'roar', dur: 1.9, pose: (t) => add(keys([
      [0, {}], [0.42, { y: -0.16, z: -0.22, 'hips.p': -7, 'neck.p': 26, 'head.p': 20, 'earL.p': -30, 'earR.p': -30, 'tail1.p': -14, 'tail2.p': -14 }, 'o'],
      [0.55, { y: -0.06, z: 0.14, 'hips.p': -4, 'chest.p': -6, 'neck.p': -22, 'head.p': -20, 'jaw.p': 52, 'handL.x': 0.12, 'handR.x': -0.12, 'handL.z': 0.14, 'handR.z': 0.14, 'tail1.p': -26, 'tail2.p': -24, 'tail3.p': -14 }, 'i'],
      [1.45, { 'neck.p': -14, 'head.p': -16, 'jaw.p': 46 }, 'l'], [1.9, { y: 0, z: 0, 'hips.p': 0, 'chest.p': 0, 'neck.p': 0, 'head.p': 0, 'jaw.p': 0, 'handL.x': 0, 'handR.x': 0, 'handL.z': 0, 'handR.z': 0, 'earL.p': 0, 'earR.p': 0, 'tail1.p': 0, 'tail2.p': 0, 'tail3.p': 0 }],
    ])(t), t > 0.52 && t < 1.5 ? { 'head.r': 3.2 * S(TAU * 9 * t), 'jaw.p': 3 * S(TAU * 11 * t), 'chest.r': 1.2 * S(TAU * 9 * t + 1) } : {}) },
    // đâm vào cây: dội ngược, loạng choạng lắc đầu; lặp được từ giây 0,7
    { name: 'stun', dur: 2, loop: true, pose: (t) => { const a = TAU * t / 2; return add({ y: -0.24, 'hips.p': 4, 'neck.p': 20, 'head.p': 8, 'neck.y': 16 * S(a), 'head.y': 14 * S(a - 0.5), 'head.r': 15 * S(a + 1), 'chest.r': 6 * S(a + 0.3), 'hips.r': -4 * S(a), x: 0.07 * S(a), 'jaw.p': 14, 'earL.r': -24, 'earR.r': 24, ...feet({ o: 0.3 }), 'handL.x': 0.14, 'handR.x': -0.14, 'footL.x': 0.1, 'footR.x': -0.1 }, LOWTAIL); } },
    // thở dốc: sườn phập phồng nhanh, lưỡi há, đầu gục; đây là lúc nên đánh
    { name: 'pant', dur: 1.2, loop: true, pose: (t) => { const b = S(TAU * 2 * t / 1.2); return add({ y: -0.20 + 0.035 * b, 'hips.p': 5, 'chest.p': -3 * b, 'neck.p': 18 - 3 * b, 'head.p': -4 + 3 * b, 'jaw.p': 24 + 7 * b, 'earL.p': -16, 'earR.p': -16 }, feet({ o: 0.25 }), LOWTAIL); } },
    { name: 'hit', dur: 0.42, pose: keys([[0, {}], [0.06, { y: -0.08, z: -0.12, 'hips.p': -3, 'chest.y': 7, 'neck.y': 12, 'neck.p': -8, 'head.y': 10, 'head.r': 12, 'jaw.p': 22, 'earL.p': -24, 'earR.p': -24 }, 'o'], [0.42, { y: 0, z: 0, 'hips.p': 0, 'chest.y': 0, 'neck.y': 0, 'neck.p': 0, 'head.y': 0, 'head.r': 0, 'jaw.p': 0, 'earL.p': 0, 'earR.p': 0 }]]) },
    // quỵ: hai tay khuỵu trước, mông theo sau, kết thúc đúng dáng của `wait`
    { name: 'collapse', dur: 1.5, pose: keys([[0, {}], [0.22, { y: -0.04, 'hips.p': -5, 'neck.p': -18, 'head.p': -14, 'jaw.p': 36 }, 'o'], [0.62, { y: -0.34, 'hips.p': 16, 'neck.p': 6, 'head.p': 4, 'jaw.p': 20, 'handL.z': 0.30, 'handR.z': 0.20, 'handL.o': 0.6, 'handR.o': 0.6 }, 'i'],
      [0.74, { y: -0.38, 'hips.p': 17, 'neck.p': 14 }], [1.12, { ...LIE, ...SAD, ...LOWTAIL, y: -0.89, 'jaw.p': 16, 'neck.p': 32 }, 'i'], [1.5, { ...LIE, ...SAD, ...LOWTAIL, 'jaw.p': 20 }]]) },
    // nằm chờ chọn: thở nặng, họng hé cho thấy khúc xương, thỉnh thoảng ngước nhìn
    { name: 'wait', dur: 4, loop: true, pose: (t) => { const b = S(TAU * 2 * t / 4), up = 0.5 - 0.5 * Math.cos(TAU * t / 4); return add(LIE, SAD, LOWTAIL, { y: 0.018 * b, 'chest.p': -1.5 * b, 'neck.p': -16 * up, 'head.p': -14 * up, 'jaw.p': 20 + 4 * b + 8 * up, 'tail5.y': 10 * b, 'tail6.y': 14 * b }); } },
    // được tha: đứng dậy, bước lùi một nhịp, cúi đầu thật thấp giữ 1 giây, ngẩng lên
    { name: 'bow', dur: 4, pose: keys([[0, { ...LIE, ...SAD, ...LOWTAIL, 'jaw.p': 20 }], [0.35, { 'neck.p': 4, 'head.p': -4, 'jaw.p': 4 }], [0.9, { y: -0.42, 'hips.p': -12, 'handL.z': 0.16, 'handR.z': 0.16, 'handL.o': 0.2, 'handR.o': 0.2 }], [1.35, { y: 0, 'hips.p': 0, 'handL.z': 0, 'handR.z': 0, 'handL.x': 0, 'handR.x': 0, 'handL.o': 0, 'handR.o': 0, 'footL.z': 0, 'footR.z': 0, 'footL.x': 0, 'footR.x': 0, 'footL.o': 0, 'footR.o': 0, 'footL.h': 0, 'footR.h': 0, 'neck.p': 0, 'head.p': 0, 'jaw.p': 0, 'earL.p': 0, 'earR.p': 0, 'earL.r': 0, 'earR.r': 0, ...tail(6, () => ({ p: 0 })) }],
      [1.75, {}], [2.35, { y: -0.30, z: -0.10, 'hips.p': 13, 'neck.p': 34, 'head.p': 18, 'handL.z': 0.24, 'handR.z': 0.10, 'handL.o': 0.3, 'handR.o': 0.3, 'earL.p': -20, 'earR.p': -20 }], [3.35, { y: -0.31 }], [4, { y: 0, z: 0, 'hips.p': 0, 'neck.p': 0, 'head.p': 0, 'handL.z': 0, 'handR.z': 0, 'handL.o': 0, 'handR.o': 0, 'earL.p': 0, 'earR.p': 0 }]]) },
    // bị kết liễu từ dáng nằm: ngước lên một nhịp, rồi đổ nghiêng, duỗi ra và nằm yên
    { name: 'die', dur: 2.2, pose: keys([[0, { ...LIE, ...SAD, ...LOWTAIL, 'jaw.p': 20 }], [0.3, { 'neck.p': -20, 'head.p': -16, 'jaw.p': 40, y: -0.80 }, 'o'], [0.6, { 'neck.p': -14 }],
      [1.25, { y: -1.02, x: 0.18, 'hips.r': -78, 'hips.p': 0, 'neck.p': 6, 'neck.r': -4, 'head.p': 4, 'head.r': -8, 'jaw.p': 16, ...feet({ g: 1, y: 0.16, o: 0 }), 'handL.z': 0.30, 'handR.z': 0.16, 'footL.z': 0.26, 'footR.z': 0.10, 'handL.x': -0.04, 'handR.x': 0.04, 'footL.x': -0.04, 'footR.x': 0.04, 'footL.h': 0, 'footR.h': 0, 'tail1.p': 0, 'tail2.p': 0, 'tail3.p': 0 }, 'i'],
      [1.38, { y: -1.00, 'hips.r': -75 }, 'o'], [1.6, { y: -1.03, 'hips.r': -79, 'neck.p': 10 }], [2.2, { 'neck.p': 14, 'head.p': 8, 'jaw.p': 10, 'handL.z': 0.36, 'footL.z': 0.14 }]]) },
  ];
};
