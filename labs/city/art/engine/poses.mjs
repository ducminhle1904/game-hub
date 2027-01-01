// Dáng đặt bằng số cho khung Kenney Mini: 7 xương, không khuỷu, không gối.
// Mỗi clip: giây, vòng lặp, hàm u (0..1) -> dáng. Độ dài theo khung gốc (người cao 0,624), y lên, mặt nhìn +z, tay trái ở +x.
// root, torso, head: danh sách phép xoay [trục, độ] nhân từ trái sang; tay, chân: hướng của khúc xương trong hệ thân (tay phải tự lật x).
const T = Math.PI * 2, s = (u, k = 1, o = 0) => Math.sin(T * k * u + o), REST = [0.5, -1, 0.1], up = (y, z = 0, x = 0) => [x, y, z], ease = (x) => x * x * (3 - 2 * x);
const LIE = (u) => ({ p: up(0.155, 0.3), root: [['x', -90]], torso: [['x', 1.2 * s(u)]], head: [['y', 10]], al: [0.42, -1, 0.1], ar: [-0.5, -0.8, 0.5 + 0.03 * s(u)], ll: [0.12, -1, 0], lr: [0.1, -1, 0] });
const DOWN = (u) => ({ p: up(0.13, -0.3), root: [['x', 90], ['y', 12]], torso: [['x', 0.8 * s(u)], ['z', 6]], head: [['x', -12], ['y', 58]], al: [0.75, 0.75, 0.05], ar: [0.9, -0.45, 0.1], ll: [0.38, -1, 0.05], lr: [0.12, -1, -0.02] });
const SAG = { p: up(-0.012, 0), root: [['x', 14]], torso: [['x', 22], ['z', 8]], head: [['x', 18]], al: [0.7, -0.6, 0.5], ar: [0.4, -0.5, 0.8], ll: [0.2, -1, 0.18], lr: [0.2, -1, -0.25] };
export const POSES = {
  // ── dáng nằm, ngã
  lie: [4, true, LIE],
  sleep: [4.4, true, (u) => ({ p: up(0.16, 0.27), root: [['x', -90], ['y', 78]], torso: [['x', 10 + 1.3 * s(u)]], head: [['x', 10], ['z', 8]], al: [0.1, -0.35, 1], ar: [0.2, -0.1, 1], ll: [0.02, -1, 0.85], lr: [0.02, -1, 0.5] })],
  down: [3.6, true, DOWN],
  fall: [1, false, null, [[0, { al: REST, ar: REST }], [0.28, SAG], [0.62, { ...DOWN(0), p: up(0.2, -0.22), root: [['x', 72], ['y', 8]], al: [0.8, 0.2, 0.6], ar: [0.8, -0.2, 0.6] }], [0.74, DOWN(0)], [0.82, { ...DOWN(0), p: up(0.15, -0.3) }], [0.9, DOWN(0)], [1, DOWN(0)]]],
  // ── thân mật: hai người cùng clip, đứng đối mặt, cách nhau `pair.hug`
  hug: [3.2, true, (u) => ({ p: up(0, 0.012), root: [['z', 2.2 * s(u)]], torso: [['x', 9]], head: [['x', -4], ['y', -16], ['z', 15 + 2 * s(u, 1, 1)]], al: [0.1, -0.12, 1], ar: [0.02, 0.2, 1] })],
  carry: [null, true, (u) => ({ torso: [['x', -5]], al: [-0.28, -0.3, 1], ar: [-0.3, 0.02, 1] }), 'walk'],
  carryIdle: [2.4, true, (u) => ({ p: up(0.004 * s(u, 2)), root: [['z', 3 * s(u)]], torso: [['x', -5]], head: [['x', 12], ['y', 8]], al: [-0.28, -0.3, 1], ar: [-0.3, 0.02, 1] })],
  carried: [2.4, true, (u) => ({ torso: [['x', 10]], head: [['x', 6], ['z', 24], ['y', 10 + 3 * s(u)]], al: [0.2, 0.3, 1], ar: [0.2, 0.3, 1], ll: [0.62, -0.55, 0.6], lr: [0.62, -0.55, 0.6] })],
  // ── yếu, buồn
  stagger: [1.9, true, (u) => ({ p: up(-0.004 + 0.008 * s(u, 2), 0, 0.035 * s(u)), root: [['z', -9 * s(u, 1, 0.5)], ['x', 5]], torso: [['x', 14 + 7 * s(u, 2, 1)], ['z', 15 * s(u)]], head: [['x', 12 + 6 * s(u, 2, 2)], ['z', 13 * s(u, 1, -0.9)]], al: [0.95, -0.35 + 0.45 * s(u, 1, 0.4), 0.35 * s(u, 1, 2)], ar: [0.95, -0.45 + 0.45 * s(u, 1, 2.6), -0.3 * s(u, 1, 1)], ll: [0.12 + 0.12 * s(u), -1, 0.52 * s(u, 1, 0.2)], lr: [0.12 - 0.12 * s(u), -1, -0.52 * s(u, 1, 0.2)] })],
  cry: [2, true, (u) => ({ p: up(0.005 * s(u, 6) * (0.5 + 0.5 * s(u))), torso: [['x', 15 + 2.4 * s(u, 6)]], head: [['x', 13 + 3 * s(u)]], al: [-0.2, 0.66, 0.78], ar: [-0.2, 0.66, 0.78] })],
  slump: [4, true, (u) => ({ p: up(-0.112, 0), torso: [['x', -8 + 1.5 * s(u)]], head: [['x', 24 + 2 * s(u)], ['z', 6]], al: [0.62, -0.62, -0.34], ar: [0.28, -0.5, 0.85], ll: [0.26, -0.1, 1], lr: [0.14, -0.1, 1] })],
  slumpCry: [2, true, (u) => ({ p: up(-0.112 + 0.003 * s(u, 6)), torso: [['x', 12 + 2.4 * s(u, 6)]], head: [['x', 12]], al: [-0.2, 0.66, 0.78], ar: [-0.2, 0.66, 0.78], ll: [0.2, -0.08, 1], lr: [0.2, -0.08, 1] })],
  mourn: [4.2, true, (u) => ({ p: up(0.002 * s(u, 2)), torso: [['x', 13 + 1.5 * s(u)]], head: [['x', 27 + 2 * s(u, 1, 0.6)]], al: [-0.3, -0.72, 0.62], ar: [-0.3, -0.72, 0.62] })],
  kneel: [3, true, (u) => ({ torso: [['x', 6 + 1.5 * s(u)]], head: [['x', -14 + 2 * s(u, 1, 0.5)]], al: [-0.22, -0.18 + 0.03 * s(u), 1], ar: [-0.22, -0.18 + 0.03 * s(u), 1], ll: [0.1, -0.5, 0.85], lr: [0.1, -0.42, -0.9] })],
  // ── việc công, đời thường
  treat: [1.1, true, (u) => { const k = 8 * s(u, 2); return { torso: [['x', 34 + k]], head: [['x', -8 - k]], al: [-0.34, -0.85, 0.5], ar: [-0.34, -0.85, 0.5], ll: [0.14, -0.5, 0.85], lr: [0.14, -0.42, -0.9] }; }],
  talk: [2.4, true, (u) => ({ p: up(0.003 * s(u, 2)), torso: [['y', 5 * s(u)]], head: [['x', 4 * s(u, 2)], ['y', 6 * s(u, 1, 1)]], al: REST, ar: [0.3, -0.42 + 0.22 * s(u, 2), 0.9] })],
  argue: [1.5, true, (u) => ({ p: up(0.004 * s(u, 2), 0.01), torso: [['x', 9 + 3 * s(u, 2)], ['y', 8]], head: [['y', 9 * s(u, 3)], ['x', -4]], al: [0.9, -0.62, 0.1], ar: [0.05, 0.02 + 0.2 * s(u, 2), 1] })],
  cheer: [0.9, true, (u) => ({ p: up(0.055 * Math.abs(s(u))), torso: [['x', -5]], head: [['x', -10]], al: [0.5 + 0.12 * s(u, 2), 1, 0.12], ar: [0.5 - 0.12 * s(u, 2), 1, 0.12] })],
  wave: [1.2, true, (u) => ({ torso: [['z', 3]], head: [['z', -5]], al: REST, ar: [0.62 + 0.36 * s(u, 2), 1, 0.15] })],
  dance: [1.6, true, (u) => ({ p: up(0.018 * Math.abs(s(u, 2)), 0, 0.03 * s(u)), root: [['y', 16 * s(u)], ['z', -5 * s(u)]], torso: [['z', 8 * s(u)]], head: [['z', -9 * s(u)]], al: [0.8, 0.25 + 0.55 * s(u), 0.4], ar: [0.8, 0.25 - 0.55 * s(u), 0.4], ll: [0.1, -1, 0.28 * s(u)], lr: [0.1, -1, -0.28 * s(u)] })],
  pray: [3.6, true, (u) => ({ torso: [['x', 7 + s(u)]], head: [['x', 20]], al: [-0.34, 0.06, 1], ar: [-0.34, 0.06, 1] })],
  eat: [2.2, true, (u) => { const k = ease(Math.max(0, s(u))); return { torso: [['x', 6]], head: [['x', 4 + 5 * k]], al: [0, -0.42, 0.9], ar: [-0.12 * k, -0.42 + 0.95 * k, 0.9] }; }, 'sit'],
};
/** clip có sẵn của Kenney, giữ tên mà `render` đang gọi */
export const FROM = { idle: 'idle', walk: 'walk', stroll: 'walk', run: 'sprint', sit: 'sit', pick: 'pick-up', work: 'interact-right', hammer: 'attack-melee-right', drive: 'drive', nod: 'emote-yes', refuse: 'emote-no', wheelchair: 'wheelchair-sit' };
/** chỗ đứng của người thứ hai so với người thứ nhất, mét cho người lớn cỡ 1: [ngang, lên, trước mặt], độ quay thêm */
export const PAIRS = { hug: { with: 'hug', at: [0, 0, 0.56], yaw: 180 }, carry: { with: 'carried', at: [0, 0.4, 0.4], yaw: 180, scale: 0.5 }, carryIdle: { with: 'carried', at: [0, 0.4, 0.4], yaw: 180, scale: 0.5 }, treat: { with: 'lie', at: [0, 0, 0.62], yaw: 90 } };
