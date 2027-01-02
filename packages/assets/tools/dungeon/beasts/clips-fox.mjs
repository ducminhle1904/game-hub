// Clip của Hồ Tinh, con cáo nhỏ và Cáo Con: bốn lưới của fox.glb dùng chung bảng này. Đi, chạy, rình, bỏ chạy chuyển từ Wolf CC0 như con cọp; còn lại tự làm.
// Không clip nào có kênh cho đuôi: render/fox.ts lo đuôi theo tên clip đang diễn.
// idle walk run stalk · pounce + land (vồ, đáp) · sweep (xoay người quét đuôi) · toss (hất đầu ném lửa) · sing (ngửa đầu hát) · stun (loạng choạng) · fall + down + rise (ngã nghiêng, nằm, dậy)
// peek (gạt rèm rướn cổ nhìn vào) · cower (co rúm) · flee (bỏ chạy) · hit · die (gục) · Cáo Con: hop (nhảy né), spit (nhổ lửa). Giây đòn chạm ở HIT, game đọc lại ở rigs.ts.
import { FEET, add, feet, keys } from './rig.mjs';
import { planted, wolf } from './clips-tiger.mjs';

const S = Math.sin, TAU = Math.PI * 2, FRONT = FEET.slice(0, 2), HIND = FEET.slice(2);
/** mọi kênh của một dáng về 0 */
const zero = (p) => Object.fromEntries(Object.keys(p).map((k) => [k, 0]));
const breathe = (t, hz, k) => { const b = S(TAU * hz * t); return { y: 0.012 * k * b, 'chest.p': -1.3 * k * b, 'neck.p': 1.0 * k * b, 'head.p': 0.5 * k * b }; };
const ears = (p, r = 0) => ({ 'earL.p': p, 'earR.p': p, 'earL.r': -r, 'earR.r': r });
/** xoay cả thân quanh giữa bụng thay vì quanh hông */
const turn = (deg) => { const a = (deg * Math.PI) / 180; return { 'hips.y': deg, x: -0.62 * S(a), z: 0.62 * (1 - Math.cos(a)) }; };
/** nằm nghiêng bên phải, bốn chân duỗi theo thân */
const SIDE = { y: -1.22, x: 0.12, 'hips.r': -82, 'neck.p': 22, 'head.p': 6, 'head.r': -6, ...feet({ g: 1, y: 0.20 }), 'handL.z': 0.30, 'handR.z': 0.10, 'footL.z': 0.24, 'footR.z': 0.02, 'handL.x': -0.06, 'footL.x': -0.06, ...feet({ p: 20 }), ...ears(-26, 10) };
/** nằm sấp, hai tay duỗi trước, chân sau gập bên sườn */
const LIE = { y: -1.0, 'hips.p': -2, 'handL.z': 0.46, 'handR.z': 0.40, 'footL.z': 0.52, 'footR.z': 0.48, 'footL.x': 0.14, 'footR.x': -0.14, 'footL.o': 0.35, 'footR.o': 0.35, 'footL.h': -64, 'footR.h': -64, 'handL.o': 0.4, 'handR.o': 0.4 };

export const HIT = { sweep: 0.62, pounce: 0.95, land: 0.1, toss: 0.6, spit: 0.5 };

export default (src) => {
  const W = src.length('Walk'), G = src.length('Gallop'), step = planted(src, 'Walk', 2.3), bound = planted(src, 'Gallop', 5.2, 0.6);
  return [
    // đứng: cổ vươn cao, đầu đảo chậm, tai giật từng bên
    { name: 'idle', dur: 4, loop: true, pose: (t) => add(breathe(t, 0.25, 1.5), { 'head.y': 7 * S(TAU * t / 4), 'neck.y': 4 * S(TAU * t / 4 - 0.6), 'head.r': 3 * S(TAU * t / 4 + 1), 'earL.r': -12 * Math.max(0, S(TAU * t / 2 + 1)) ** 8, 'earR.r': 12 * Math.max(0, S(TAU * t / 4 + 3)) ** 10 }) },
    { name: 'walk', dur: W, loop: true, fps: 40, pose: (t) => add({ ...wolf(src, 'Walk', t), ...step(t / W) }, { y: -0.04, 'neck.p': -4, 'head.p': 6, 'chest.r': 2.5 * S(TAU * t / W), 'hips.r': -3.5 * S(TAU * t / W) }) },
    { name: 'run', dur: G, loop: true, fps: 60, pose: (t) => add({ ...wolf(src, 'Gallop', t, 0.8), ...bound(t / G) }, { y: -0.05, 'neck.p': 8, 'head.p': -4, ...ears(-20) }) },
    { name: 'stalk', dur: W * 1.5, loop: true, fps: 30, pose: (t) => { const u = t / 1.5; return add({ ...wolf(src, 'Walk', u, 0.9), ...step(u / W) }, { y: -0.36, 'hips.p': 3, 'neck.p': 34, 'head.p': -30, 'chest.r': 6 * S(TAU * u / W), 'hips.r': -5 * S(TAU * u / W), ...ears(-26) }, feet({ o: 0.4 })); } },
    { name: 'pounce', dur: 1.15, pose: (t) => add(keys([
      [0, {}], [0.28, { y: -0.44, z: -0.30, 'hips.p': 8, 'neck.p': 22, 'head.p': -26, 'handL.z': 0.18, 'handR.z': 0.18, ...ears(-24) }, 'o'],
      [0.55, { y: -0.52, z: -0.36, 'hips.p': 9 }], [0.68, { y: 0.10, z: 0.30, 'hips.p': -28, 'neck.p': 12, 'head.p': 8, 'jaw.p': 16, ...feet({ g: 1, y: 0.15 }, FRONT), 'handL.z': 0.35, 'handR.z': 0.35, 'handL.p': -30, 'handR.p': -30, 'footL.z': -0.45, 'footR.z': -0.45, 'footL.p': 50, 'footR.p': 50, 'footL.h': -12, 'footR.h': -12 }, 'i'],
      [0.95, { y: 0.14, z: 0.25, 'hips.p': 4, 'chest.p': 5, 'neck.p': 14, 'head.p': -14, 'jaw.p': 30, ...feet({ g: 1 }), 'handL.y': 0.74, 'handR.y': 0.62, 'handL.z': 0.84, 'handR.z': 0.90, 'handL.x': 0.10, 'handR.x': -0.10, 'handL.p': -58, 'handR.p': -52, 'footL.y': 0.44, 'footR.y': 0.34, 'footL.z': -0.78, 'footR.z': -0.70, 'footL.p': 78, 'footR.p': 78 }, 'o'], [1.15, { 'hips.p': 9 }],
    ])(t), { 'hips.y': t < 0.6 ? 8 * S(TAU * 4 * t) * Math.min(1, t / 0.25) * Math.min(1, (0.6 - t) / 0.1) : 0 }) },
    { name: 'land', dur: 0.75, pose: keys([
      [0, { y: 0.14, z: 0.25, 'hips.p': 15, 'neck.p': 14, 'head.p': -14, 'jaw.p': 28, 'handL.z': 0.42, 'handR.z': 0.42, 'handL.p': -20, 'handR.p': -20, 'footL.g': 1, 'footR.g': 1, 'footL.y': 0.20, 'footR.y': 0.20, 'footL.z': -0.40, 'footR.z': -0.40, 'footL.p': 50, 'footR.p': 50, ...ears(-20) }],
      [0.10, { y: -0.36, z: 0.26, 'hips.p': 9, 'neck.p': 26, 'head.p': -18, 'handL.p': 0, 'handR.p': 0, 'handL.z': 0.36, 'handR.z': 0.36, 'footL.g': 0, 'footR.g': 0, 'footL.y': 0.1, 'footR.y': 0.1, 'footL.z': 0.10, 'footR.z': 0.10, 'footL.p': 0, 'footR.p': 0 }, 'i'],
      [0.20, { y: -0.48, z: 0.22, 'hips.p': -3, 'jaw.p': 10, 'footL.y': 0, 'footR.y': 0, 'footL.z': 0.18, 'footR.z': 0.18 }, 'o'], [0.75, { y: 0, z: 0, 'hips.p': 0, 'neck.p': 0, 'head.p': 0, 'jaw.p': 0, 'handL.z': 0, 'handR.z': 0, 'footL.z': 0, 'footR.z': 0, ...ears(0) }],
    ]) },
    // quét đuôi: vặn người lấy đà, rồi bật nhẹ xoay tròn một vòng; đuôi quét vành ngoài
    { name: 'sweep', dur: 1.15, fps: 60, pose: (t) => { const k = keys([
      [0, {}], [0.44, { a: 26, y: -0.34, 'hips.p': -4, 'chest.y': 18, 'neck.y': 16, 'neck.p': 12, 'head.p': -8, 'head.y': 10, ...ears(-26), 'handL.x': 0.08, 'handR.x': -0.08 }, 'o'], [0.50, { a: 28, y: -0.36 }],
      [0.58, { a: -60, y: 0.06, 'chest.y': -14, 'neck.y': -18, 'head.y': -12, 'jaw.p': 20, up: 1, 'handL.x': 0, 'handR.x': 0 }, 'i'], [0.76, { a: -330, y: 0.04, up: 1 }, 'l'], [0.86, { a: -366, y: -0.30, up: 0, 'chest.y': 0, 'neck.y': 0, 'head.y': 0, 'jaw.p': 0 }, 'o'], [1.15, { a: -360, y: 0, 'hips.p': 0, 'neck.p': 0, 'head.p': 0, ...ears(0) }],
    ])(t), { a, up, ...p } = k, stand = a > -40; // lúc vặn lấy đà bàn chân còn bám đất, bật lên thì đi theo thân
      return add(p, turn(a), feet({ g: stand ? Math.min(1, up * 2) : 1, y: 0.22 * up })); } },
    // ném lửa: hạ đầu sang trái gom lửa, rồi hất ngược lên sang phải
    { name: 'toss', dur: 1.2, pose: keys([
      [0, {}], [0.40, { y: -0.26, z: -0.22, 'hips.p': 5, 'chest.y': 12, 'neck.p': 46, 'neck.y': 24, 'head.p': 12, 'head.y': 16, 'head.r': 20, 'handL.z': 0.10, 'handR.z': -0.06, ...ears(-22) }, 'o'], [0.50, { y: -0.28, 'neck.p': 49 }],
      [0.60, { y: 0.02, z: 0.22, 'hips.p': -9, 'chest.y': -8, 'neck.p': -20, 'neck.y': -14, 'head.p': -30, 'head.y': -8, 'head.r': -12, 'jaw.p': 34 }, 'i'], [0.74, { 'neck.p': -26, 'head.p': -34 }, 'o'], [1.2, { y: 0, z: 0, 'hips.p': 0, 'chest.y': 0, 'neck.p': 0, 'neck.y': 0, 'head.p': 0, 'head.y': 0, 'head.r': 0, 'jaw.p': 0, 'handL.z': 0, 'handR.z': 0, ...ears(0) }],
    ]) },
    // hát: mông hạ, ngực ưỡn, mõm chĩa lên trời, hàm rung theo tiếng ngân
    { name: 'sing', dur: 3, loop: true, pose: (t) => { const a = TAU * t / 3, v = S(TAU * 6 * t / 1); return { y: -0.10 + 0.02 * S(a * 2), 'hips.p': -11, 'chest.p': -5 + 2 * S(a * 2), 'neck.p': -14 + 3 * S(a), 'neck.y': 9 * S(a), 'head.p': -42 + 4 * S(a + 1), 'head.r': 5 * S(a), 'jaw.p': 22 + 8 * S(a * 2 + 0.5) + 2 * v, ...ears(-30, 8), 'footL.z': 0.10, 'footR.z': 0.10, 'handL.x': 0.03, 'handR.x': -0.03 }; } },
    { name: 'stun', dur: 2, loop: true, pose: (t) => { const a = TAU * t / 2; return add({ y: -0.24, 'hips.p': 4, 'neck.p': 30, 'head.p': 4, 'neck.y': 18 * S(a), 'head.y': 14 * S(a - 0.5), 'head.r': 18 * S(a + 1), 'chest.r': 6 * S(a + 0.3), 'hips.r': -4 * S(a), x: 0.07 * S(a), 'jaw.p': 14, ...ears(-10, 30), ...feet({ o: 0.3 }), 'handL.x': 0.14, 'handR.x': -0.14, 'footL.x': 0.1, 'footR.x': -0.1 }); } },
    // bị quật: hất lên, đổ nghiêng, nảy một nhịp; `down` nối đúng dáng cuối, `rise` từ đó đứng dậy
    { name: 'fall', dur: 0.95, pose: keys([[0, {}], [0.10, { y: -0.10, x: -0.06, 'hips.r': 16, 'chest.y': -12, 'neck.p': -10, 'neck.y': -20, 'head.r': 20, 'jaw.p': 30, ...ears(-26) }, 'o'], [0.26, { y: 0.10, 'hips.r': -24, ...feet({ g: 1, y: 0.1, p: 20 }) }, 'l'],
      [0.50, { ...SIDE, 'chest.y': 0, 'neck.y': 0, 'jaw.p': 30 }, 'i'], [0.62, { y: -1.12, 'hips.r': -72 }, 'o'], [0.74, { y: -1.22, 'hips.r': -84 }, 'i'], [0.95, { ...SIDE, 'jaw.p': 14 }]]) },
    { name: 'down', dur: 1.8, loop: true, pose: (t) => { const b = S(TAU * 2 * t / 1.8), a = TAU * t / 1.8; return add(SIDE, { y: 0.015 * b, 'chest.p': -2.5 * b, 'neck.p': -5 * b, 'neck.r': 4 * S(a), 'head.p': -4 * b, 'head.y': 8 * S(a), 'jaw.p': 14 + 7 * b, 'handL.z': 0.05 * S(a), 'footL.z': -0.06 * S(a + 1) }); } },
    { name: 'rise', dur: 0.8, pose: keys([[0, { ...SIDE, 'jaw.p': 14 }], [0.28, { ...zero(SIDE), ...LIE, y: -0.86, 'hips.r': -14, 'neck.p': 4, ...ears(-20), 'jaw.p': 4 }, 'i'], [0.56, { ...zero(LIE), y: -0.34, 'hips.r': 6, 'hips.p': 6 }], [0.68, { y: -0.04, 'hips.r': -4, 'hips.p': 0, 'head.r': 14 }], [0.8, { y: 0, 'hips.r': 0, 'neck.p': 0, 'head.r': 0, 'jaw.p': 0, ...ears(0) }]]) },
    // vén rèm: chồm tới, tay phải gạt ngang giữ rèm, cổ rướn dài, đầu nghiêng ngó hai bên
    { name: 'peek', dur: 3, loop: true, pose: (t) => { const a = TAU * t / 3, b = S(a * 2); return { y: -0.20 + 0.012 * b, z: 0.20, 'hips.p': 4, 'hips.r': 2 * b, 'chest.p': 4, 'chest.r': 6, 'neck.p': 44 + 3 * b, 'neck.y': 12 * S(a), 'head.p': -40 + 4 * S(a + 0.8), 'head.y': 14 * S(a - 0.4), 'head.r': 14 * S(a + 0.5), ...ears(10, 4 * b), 'handR.g': 0, 'handR.x': -0.46, 'handR.y': 0.92 + 0.03 * b, 'handR.z': 0.62, 'handR.p': -60, 'handR.r': -24, 'handR.o': 0.6, 'handL.x': -0.12, 'handL.z': 0.16, 'footL.x': 0.06, 'footR.x': -0.06 }; } },
    // co rúm: bụng sát đất, đầu rụt vào ngực, tai ép, run bần bật
    { name: 'cower', dur: 1.5, loop: true, fps: 40, pose: (t) => { const q = S(TAU * 10 * t), a = TAU * t / 1.5; return { y: -0.72 + 0.008 * q, x: 0.007 * q, z: -0.14, 'hips.p': -9, 'chest.p': 8, 'neck.p': 52, 'neck.y': 6 * S(a), 'head.p': -16 + 4 * S(a), 'head.r': 8 + 1.2 * q, 'head.y': -6 * S(a), ...ears(-38, 30), 'handL.z': 0.02, 'handR.z': 0.10, 'handL.x': -0.06, 'handR.x': 0.06, 'footL.z': 0.30, 'footR.z': 0.26, 'footL.h': -40, 'footR.h': -40, ...feet({ o: 0.3 }) }; } },
    // bỏ chạy: chạy thân ép thấp, cổ duỗi, tai bẹp, chốc chốc ngoái lại
    { name: 'flee', dur: G * 4, loop: true, fps: 40, pose: (t) => { const u = (t / G) % 1, back = Math.max(0, S(TAU * t / (G * 4))) ** 2; return add({ ...wolf(src, 'Gallop', u * G, 0.8), ...bound(u) }, { y: -0.20, 'neck.p': 26, 'neck.y': 34 * back, 'head.p': -18, 'head.y': 30 * back, ...ears(-44, 14) }, feet({ o: 0.2 }, HIND)); } },
    { name: 'hit', dur: 0.42, pose: keys([[0, {}], [0.06, { y: -0.08, z: -0.12, 'hips.p': -3, 'chest.y': 8, 'neck.y': 16, 'neck.p': -10, 'head.y': 12, 'head.r': 16, 'jaw.p': 20, ...ears(-26) }, 'o'], [0.42, { y: 0, z: 0, 'hips.p': 0, 'chest.y': 0, 'neck.y': 0, 'neck.p': 0, 'head.y': 0, 'head.r': 0, 'jaw.p': 0, ...ears(0) }]]) },
    // gục: ngẩng lên một nhịp, tay khuỵu, thân sụp theo rồi đầu từ từ đặt xuống đất
    { name: 'die', dur: 1.8, pose: keys([[0, {}], [0.20, { y: -0.04, 'hips.p': -6, 'neck.p': -16, 'head.p': -22, 'jaw.p': 26, ...ears(-20) }, 'o'], [0.58, { y: -0.40, 'hips.p': 16, 'neck.p': 20, 'head.p': 0, 'handL.z': 0.30, 'handR.z': 0.18, 'handL.o': 0.5, 'handR.o': 0.5 }, 'i'],
      [1.00, { ...LIE, 'neck.p': 38, 'head.p': -6, 'hips.r': -8, 'jaw.p': 10 }, 'i'], [1.10, { y: -0.97 }, 'o'], [1.8, { ...LIE, 'hips.r': -10, 'neck.p': 66, 'neck.y': 12, 'head.p': -26, 'head.r': 16, 'jaw.p': 2, ...ears(-34, 18) }]]) },
    // Cáo Con nhảy né: nhún nhanh, bật cong lưng, chân thu, đáp mềm
    { name: 'hop', dur: 0.52, fps: 40, pose: keys([[0, {}], [0.08, { y: -0.34, 'hips.p': 4, 'neck.p': 16, 'head.p': -12, ...ears(-14) }, 'o'], [0.26, { y: 0.62, 'hips.p': -6, 'hips.r': 12, 'chest.p': 10, 'neck.p': 4, ...feet({ g: 1, y: 0.34, p: 34 }), 'handL.z': -0.10, 'handR.z': -0.10, 'footL.z': 0.16, 'footR.z': 0.16 }, 'o'],
      [0.40, { y: -0.30, 'hips.p': 5, 'hips.r': 0, 'chest.p': 0, 'neck.p': 20, ...feet({ g: 0, y: 0, p: 0, z: 0 }) }, 'i'], [0.52, { y: 0, 'hips.p': 0, 'neck.p': 0, 'head.p': 0, ...ears(0) }]]) },
    // nhổ lửa: rụt cổ phồng ngực, rồi thụi đầu tới há miệng
    { name: 'spit', dur: 0.95, pose: keys([[0, {}], [0.36, { y: -0.18, z: -0.24, 'hips.p': -10, 'chest.p': -8, 'neck.p': -22, 'head.p': 24, 'jaw.p': 0, 'handL.x': 0.05, 'handR.x': -0.05, ...ears(-24) }, 'o'], [0.42, { z: -0.26 }], [0.50, { y: -0.14, z: 0.24, 'hips.p': 7, 'chest.p': 4, 'neck.p': 32, 'head.p': -30, 'jaw.p': 42 }, 'i'],
      [0.62, { z: 0.20, 'jaw.p': 36 }, 'o'], [0.95, { y: 0, z: 0, 'hips.p': 0, 'chest.p': 0, 'neck.p': 0, 'head.p': 0, 'jaw.p': 0, 'handL.x': 0, 'handR.x': 0, ...ears(0) }]]) },
  ];
};
