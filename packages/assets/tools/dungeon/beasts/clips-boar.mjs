// Clip của Lợn Lòi, tự làm cả. Hai dáng bước lấy từ gait() nên bàn chân đứng yên trên đất khi tốc độ khớp.
import { FEET, add, feet, gait, keys, tail } from './rig.mjs';

const S = Math.sin, TAU = Math.PI * 2;
const TROT = gait({ beats: { handL: 0, footR: 0.06, handR: 0.5, footL: 0.56 }, duty: 0.56, stride: 0.70, lift: 0.14 });
const GALLOP = gait({ beats: { footL: 0, footR: 0.13, handL: 0.42, handR: 0.56 }, duty: 0.34, stride: 0.72, lift: 0.20, tip: 46 });
const flick = (t, hz, k = 1) => tail(2, (i) => ({ y: k * 22 * S(TAU * hz * t - i * 0.8), r: 8 * S(TAU * hz * t) }));
const DOWN = { 'neck.p': 20, 'head.p': 14 };
const run = (u, k) => add(GALLOP(u), { y: 0.05 * S(TAU * u + 0.6) * k, 'hips.p': 7 * S(TAU * u + 2.2) * k, 'chest.p': -5 * S(TAU * u + 2.0) * k, 'neck.p': -4 * S(TAU * u + 1.6) * k, 'earL.p': -24, 'earR.p': -24 });

export const HIT = { gore: 0.3 };

export default () => [
  { name: 'idle', dur: 3, loop: true, pose: (t) => { const b = S(TAU * t / 1.5), sniff = Math.max(0, S(TAU * t / 3)) ** 2; return add({ y: 0.012 * b, 'chest.p': -1.2 * b, 'neck.p': 8 + 10 * sniff, 'head.p': 4 + 2.5 * sniff * S(TAU * 4 * t / 1), 'head.y': 6 * S(TAU * t / 3), 'earL.r': 8 * S(TAU * t), 'earR.r': -8 * S(TAU * t + 1) }, flick(t, 1)); } },
  { name: 'walk', dur: 0.6, loop: true, fps: 50, pose: (t) => { const u = t / 0.6; return add(TROT(u), { y: 0.022 * S(2 * TAU * u), 'hips.r': 3 * S(TAU * u), 'chest.r': -3.5 * S(TAU * u), 'neck.p': 6 + 3 * S(2 * TAU * u + 1), 'head.y': 3 * S(TAU * u) }, flick(t, 1 / 0.6, 0.6)); } },
  { name: 'run', dur: 0.46, loop: true, fps: 60, pose: (t) => add(run(t / 0.46, 1), { 'neck.p': 6 }, flick(t, 1 / 0.46, 0.5)) },
  // cào đất: cúi gằm, chân trước phải cào ba nhịp, hơi thở phì; đây là đòn báo trước khi húc
  { name: 'paw', dur: 1.2, pose: (t) => { const on = Math.min(1, t / 0.15) * Math.min(1, (1.2 - t) / 0.12), u = (t / 0.4) % 1, back = u < 0.5; return add({ y: -0.07 * on, z: -0.10 * on, 'hips.p': 6 * on, 'chest.y': -4 * on, 'neck.p': 20 * on, 'head.p': (14 + 5 * S(TAU * t / 0.4)) * on, 'head.r': 5 * S(TAU * t / 0.8) * on, 'earL.p': -30 * on, 'earR.p': -30 * on,
    'handR.z': (back ? 0.24 - 0.56 * (u / 0.5) : -0.32 + 0.56 * ((u - 0.5) / 0.5)) * on, 'handR.y': (back ? 0 : 0.20 * S(TAU * (u - 0.5))) * on, 'handR.p': (back ? 26 : -10) * on, 'handL.x': 0.05 * on }, flick(t, 2.5)); } },
  // húc: phi nước đại, đầu cắm sát đất, nanh chĩa trước
  { name: 'charge', dur: 0.40, loop: true, fps: 60, pose: (t) => add(run(t / 0.40, 0.8), DOWN, { y: -0.06, 'hips.p': 5 }, tail(2, () => ({ p: -40 }))) },
  // hất nanh: cắm xuống rồi ngoắc mạnh lên
  { name: 'gore', dur: 0.8, pose: keys([[0, {}], [0.2, { y: -0.08, z: -0.08, 'hips.p': 7, 'neck.p': 26, 'head.p': 20, 'head.r': -14, 'handL.z': 0.08, 'handR.z': 0.08 }, 'o'], [0.32, { y: 0.02, z: 0.22, 'hips.p': -9, 'neck.p': -26, 'head.p': -24, 'head.r': 16, 'jaw.p': 16 }, 'i'], [0.42, { 'neck.p': -29, 'head.p': -27 }, 'o'], [0.8, { y: 0, z: 0, 'hips.p': 0, 'neck.p': 0, 'head.p': 0, 'head.r': 0, 'jaw.p': 0, 'handL.z': 0, 'handR.z': 0 }]]) },
  { name: 'hit', dur: 0.36, pose: keys([[0, {}], [0.05, { y: -0.05, z: -0.08, 'hips.p': -4, 'neck.y': 14, 'neck.p': -10, 'head.r': 16, 'jaw.p': 14 }, 'o'], [0.36, { y: 0, z: 0, 'hips.p': 0, 'neck.y': 0, 'neck.p': 0, 'head.r': 0, 'jaw.p': 0 }]]) },
  // choáng: ngồi bệt mông, đầu lảo đảo
  { name: 'stun', dur: 1.6, loop: true, pose: (t) => { const a = TAU * t / 1.6; return add({ y: -0.20, z: 0.02, 'hips.p': -17, 'chest.p': 6, 'neck.p': 20, 'neck.y': 18 * S(a), 'head.y': 14 * S(a - 0.6), 'head.r': 18 * S(a + 1), 'chest.r': 5 * S(a + 0.4), 'jaw.p': 12, 'footL.z': 0.26, 'footR.z': 0.22, 'footL.x': 0.12, 'footR.x': -0.12, 'footL.h': -58, 'footR.h': -58, 'footL.o': 0.5, 'footR.o': 0.5, 'handL.x': 0.08, 'handR.x': -0.08, 'earL.r': -26, 'earR.r': 26 }, flick(t, 1 / 1.6)); } },
  // chết: khuỵu chân trước, lật nghiêng, bốn vó cứng đơ
  { name: 'die', dur: 1.1, pose: keys([[0, {}], [0.16, { y: 0.04, 'hips.p': -7, 'neck.p': -20, 'head.p': -14, 'jaw.p': 22 }, 'o'], [0.40, { y: -0.18, 'hips.p': 14, 'neck.p': 8, 'head.p': 6, ...feet({ g: 0 }), 'hips.r': -16 }, 'i'],
    [0.66, { y: -0.46, x: 0.14, 'hips.p': 0, 'hips.r': -84, 'neck.p': 0, 'head.p': 0, ...feet({ g: 1 }), 'handL.z': 0.16, 'handR.z': 0.10, 'footL.z': -0.06, 'footR.z': -0.12, 'handL.p': 20, 'handR.p': 20 }, 'i'], [0.76, { y: -0.41, 'hips.r': -76 }, 'o'], [0.88, { y: -0.46, 'hips.r': -84 }, 'i'], [1.1, { 'neck.p': 8, 'jaw.p': 12 }]]) },
];
