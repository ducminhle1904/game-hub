// Dựng âm thanh: mẫu CC0 của Kenney + vài tiếng tự tổng hợp -> public/sfx/*.mp3 (mono) + manifest.json
// Chạy: node tools/build-audio.mjs <thư mục zip đã giải nén> <thư mục opengameart>
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

// `--only=weapons <kenneyDir>`: chỉ dựng tiếng vũ khí, không cần opengameart, không đụng file cũ
const ONLY = process.argv.includes('--only=weapons');
const [KEN, OGA] = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((p) => resolve(p));
if (!KEN || !existsSync(KEN) || (!ONLY && (!OGA || !existsSync(OGA)))) throw new Error('Cách dùng: node tools/build-audio.mjs <kenneyDir> <opengameartDir>');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../public/sfx');
const SR = 44100;

const index = new Map();
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'previews') walk(p); }
    else if (/\.(ogg|wav|mp3)$/i.test(e.name) && !index.has(e.name.replace(/\.\w+$/, ''))) index.set(e.name.replace(/\.\w+$/, ''), p);
  }
})(KEN);
if (!ONLY) (function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'previews') walk(p); }
    else if (/\.(ogg|wav|mp3)$/i.test(e.name) && !index.has(e.name.replace(/\.\w+$/, ''))) index.set(e.name.replace(/\.\w+$/, ''), p);
  }
})(OGA);

// ───── tổng hợp ─────
const TAU = Math.PI * 2;
let seed = 7;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
const make = (sec, fn) => Float32Array.from({ length: Math.ceil(sec * SR) }, (_, i) => fn(i / SR));
/** dao động có tần số thay đổi theo thời gian */
function tone(sec, freq, amp, wave = Math.sin) {
  let ph = 0;
  return make(sec, (t) => { ph += (TAU * freq(t)) / SR; return wave(ph) * amp(t); });
}
const env = (dur, a = 0.01, r = 0.06) => (t) => Math.max(0, Math.min(1, t / a, (dur - t) / r));
const decay = (k, a = 0.004) => (t) => Math.min(1, t / a) * Math.exp(-k * t);
const rich = (p) => Math.sin(p) + 0.4 * Math.sin(2 * p) + 0.2 * Math.sin(3 * p) + 0.1 * Math.sin(5 * p);
const square = (p) => Math.tanh(4 * Math.sin(p));
function mix(total, ...parts) {
  const out = new Float32Array(Math.ceil(total * SR));
  for (const [at, buf, g = 1] of parts) {
    const o = Math.round(at * SR);
    for (let i = 0; i < buf.length && o + i < out.length; i++) out[o + i] += buf[i] * g;
  }
  return out;
}
/** lọc thông thấp 1 cực, fc theo thời gian */
function lowpass(buf, fc) {
  let y = 0;
  return buf.map((x, i) => (y += (1 - Math.exp((-TAU * fc(i / SR)) / SR)) * (x - y)));
}
const note = (f, dur, k = 6, wave = rich) => tone(dur, () => f, (t) => decay(k)(t) * env(dur, 0.002, 0.05)(t), wave);

const S = {
  whistle: (k = 1) => mix(0.75,
    [0, tone(0.28, (t) => k * (1500 + 1400 * t / 0.28), env(0.28, 0.03))],
    [0.36, tone(0.36, (t) => k * (2300 + 500 * Math.sin((Math.PI * t) / 0.36) - 900 * t), env(0.36, 0.02, 0.1))]),
  meow: (k = 1) => lowpass(tone(0.6, (t) => k * (480 + 380 * Math.sin((Math.PI * Math.min(t, 0.5)) / 0.55) + 12 * Math.sin(40 * t)), env(0.6, 0.07, 0.18), rich), (t) => 900 + 3200 * Math.sin((Math.PI * t) / 0.6)),
  giggle: (k = 1) => mix(0.85, ...[0, 1, 2, 3, 4, 5].map((i) => [i * 0.125, tone(0.09, (t) => k * (620 - i * 25 + (i % 2) * 90 + 700 * t), env(0.09, 0.012, 0.035), rich), 1 - i * 0.08])),
  boing: (k = 1) => tone(0.7, (t) => k * (140 + 260 * t + 90 * Math.sin(TAU * 13 * t) * Math.exp(-3 * t)), decay(3.5), rich),
  nana: () => mix(0.95, ...[[0, 784], [0.16, 659], [0.34, 880], [0.5, 784], [0.66, 659]].map(([a, f]) => [a, tone(0.15, () => f, env(0.15, 0.01, 0.05), square), 0.6])),
  chime: () => mix(1.2, ...[1568, 1976, 2349, 3136].map((f, i) => [i * 0.11, note(f, 0.8, 5, Math.sin)])),
  ghost: (k = 1) => mix(1.6,
    [0, tone(1.5, (t) => k * (420 + 190 * Math.sin((Math.PI * t) / 1.5) + 16 * Math.sin(TAU * 5.5 * t)), env(1.5, 0.3, 0.6)), 0.8],
    [0.05, tone(1.45, (t) => k * (633 + 240 * Math.sin((Math.PI * t) / 1.45) + 22 * Math.sin(TAU * 4.3 * t)), env(1.45, 0.4, 0.6)), 0.3]),
  phone: () => {
    const ring = () => tone(0.45, () => 1, env(0.45, 0.005, 0.03), () => 0).map((_, i) => { const t = i / SR; return (Math.sin(TAU * 1180 * t) + Math.sin(TAU * 1480 * t)) * 0.5 * (Math.sin(TAU * 22 * t) > 0 ? 1 : 0.15) * env(0.45, 0.005, 0.03)(t); });
    return mix(1.1, [0, ring()], [0.6, ring()]);
  },
  horn: () => mix(0.9, ...[[0, 0.22], [0.3, 0.5]].flatMap(([a, d]) => [349, 440].map((f) => [a, lowpass(tone(d, () => f, env(d, 0.02, 0.05), square), () => 2200), 0.5]))),
  alarm: () => lowpass(tone(1.4, (t) => (Math.floor(t / 0.2) % 2 ? 660 : 920), env(1.4, 0.01, 0.08), square), () => 3500),
  radio: () => {
    const hiss = lowpass(make(1.5, () => noise() * 0.18), () => 3800);
    const tune = tone(0.45, (t) => 300 + 1800 * Math.abs(Math.sin(5 * t)), env(0.45, 0.05, 0.1));
    return mix(1.5, [0, hiss.map((v, i) => v * env(1.5, 0.05, 0.2)(i / SR))], [0, tune, 0.3], ...[523, 659, 587, 784, 659].map((f, i) => [0.5 + i * 0.17, note(f, 0.2, 4, square), 0.4]));
  },
  organ: () => mix(1.8, ...[146.8, 220, 293.7, 349.2, 440].map((f) => [0, tone(1.8, (t) => f * (1 + 0.003 * Math.sin(TAU * 6 * t)), env(1.8, 0.08, 0.5), (p) => Math.sin(p) + 0.5 * Math.sin(2 * p) + 0.3 * Math.sin(4 * p)), 0.3])),
  piano: (root) => mix(1.6, ...[1, 1.26, 1.5, 2].map((r, i) => [i * 0.07, note(root * r, 1.3, 3.2), 0.6])),
  tap: () => mix(1.2,
    [0, lowpass(make(1.2, noise), () => 2600).map((v, i) => v * env(1.2, 0.08, 0.3)(i / SR)), 0.6],
    ...[0.15, 0.33, 0.46, 0.7, 0.88].map((a, i) => [a, tone(0.05, (t) => 900 + i * 110 + 9000 * t, decay(60)), 0.35])),
  stove: () => mix(1.2,
    [0, make(0.015, noise), 0.9], [0.14, make(0.015, noise), 0.9],
    [0.26, lowpass(make(0.94, noise), (t) => 500 + 900 * Math.exp(-4 * t)).map((v, i) => v * env(0.94, 0.04, 0.3)(i / SR)), 2]),
  flush: () => lowpass(make(2, noise), (t) => 350 + 2600 * Math.exp(-2.2 * t) + 220 * Math.sin(17 * t)).map((v, i) => v * env(2, 0.12, 0.7)(i / SR)),
  blender: () => mix(1.3,
    [0, tone(1.3, (t) => 190 * Math.min(1, 0.35 + t * 3), env(1.3, 0.08, 0.25), square), 0.3],
    [0, lowpass(make(1.3, noise), () => 2400).map((v, i) => v * (0.6 + 0.4 * Math.sin((TAU * 47 * i) / SR)) * env(1.3, 0.08, 0.25)(i / SR)), 0.8]),
  engine: () => lowpass(tone(1.6, (t) => 62 + 18 * Math.sin(Math.PI * t / 1.6), (t) => env(1.6, 0.15, 0.4)(t) * (0.65 + 0.35 * Math.sin(TAU * 27 * t)), square), () => 700),
  fanfare: () => mix(1.2, ...[[0, 523, 0.14], [0.14, 659, 0.14], [0.28, 784, 0.14], [0.44, 1047, 0.6]].map(([a, f, d]) => [a, lowpass(tone(d, () => f, env(d, 0.012, 0.08), rich), () => 4000), 0.5])),
  horncall: () => mix(1.1, ...[[0, 392], [0.18, 523], [0.36, 659]].map(([a, f], i) => [a, lowpass(tone(i === 2 ? 0.6 : 0.16, () => f, env(i === 2 ? 0.6 : 0.16, 0.02, 0.1), square), () => 2000), 0.5])),
  heartbeat: () => mix(0.6, [0, tone(0.14, (t) => 90 - 200 * t, decay(22)), 1], [0.2, tone(0.14, (t) => 80 - 200 * t, decay(24)), 0.7], [0.4, note(1320, 0.18, 14, Math.sin), 0.35]),
};

// ───── bảng khoá -> biến thể (chuỗi = mẫu Kenney, hàm = tổng hợp; [nguồn, giây tối đa]) ─────
const r = (name, ids) => ids.map((i) => `${name}${i}`);
const n3 = (name, ids = [0, 1, 2]) => ids.map((i) => `${name}_00${i}`);
const MAP = {
  uiHover: ['rollover1', 'rollover2'], uiClick: ['click_001', 'click_002'], uiBack: ['back_001', 'back_002'],
  uiOpen: ['open_001', 'maximize_003'], uiError: ['error_004', 'error_006'], uiReady: ['confirmation_001', 'confirmation_002'], chat: ['drop_002', 'pluck_001'],
  bow: n3('laserSmall', [0, 1, 2]).map((s) => [s, 0.22]), scatter: n3('impactPlank_medium'), heavy: n3('laserLarge', [0, 1]).map((s) => [s, 0.6]),
  orb: r('phaserUp', [1, 2]), orbBoom: n3('explosionCrunch', [0, 1]), grenadeBoom: n3('explosionCrunch', [2, 3, 4]),
  flashBoom: ['zapThreeToneUp', 'zap1'], barrelBoom: n3('lowFrequency_explosion', [0, 1]),
  throw: ['cloth1', 'cloth2'], swing: ['knifeSlice', 'knifeSlice2'], reload: ['metalLatch', 'beltHandle1'], empty: ['metalClick', 'switch_002'],
  hitWorld: n3('impactWood_light'), hitProp: n3('impactPlank_medium', [3, 4]), hitPlayer: n3('impactPunch_medium'),
  hitmark: ['tick_001', 'tick_002'], killmark: ['confirmation_003'], penalty: ['error_008', 'lowDown'], hurt: n3('impactPunch_heavy'), death: ['phaserDown1', 'phaserDown2'],
  morph: r('phaseJump', [1, 2, 3]), unmorph: ['phaseJump4', 'phaseJump5'], lock: ['switch_004', 'switch_005'], decoy: ['pepSound1', 'pepSound2'],
  decoyBreak: n3('impactTin_medium'), cloak: n3('forceField', [0, 1]), swap: ['zapTwoTone', 'zapTwoTone2'], shield: n3('impactMetal_heavy', [3, 4]),
  scan: [['forceField_002', 0.9]], scanHit: ['twoTone1', 'twoTone2'], trapSet: ['metalLatch', 'switch_006'], trapSnap: n3('impactPlate_heavy'),
  rally: [() => S.horncall()], drone: [['spaceEngineSmall_000', 0.8]], dash: n3('thrusterFire', [0, 1]).map((s) => [s, 0.25]),
  jump: [() => S.boing(2.2).slice(0, SR * 0.16), () => S.boing(2.5).slice(0, SR * 0.16)], pad: ['phaserUp4', 'phaserUp5'], land: n3('impactSoft_medium'),
  stepWood: n3('footstep_wood', [0, 1, 2, 3, 4]), stepGrass: n3('footstep_grass', [0, 1, 2, 3, 4]), stepConcrete: n3('footstep_concrete', [0, 1, 2, 3, 4]),
  stepCarpet: n3('footstep_carpet', [0, 1, 2, 3, 4]), stepSnow: n3('footstep_snow', [0, 1, 2, 3, 4]),
  breakWood: n3('impactWood_heavy'), breakGlass: n3('impactGlass_heavy'), breakMetal: n3('impactMetal_medium'), breakSoft: n3('impactSoft_heavy'),
  door: ['doorOpen_1', 'doorClose_1', 'creak1'], gate: ['creak2', 'creak3'], lever: ['metalLatch'], switch: ['switch_001', 'switch_003'],
  warp: ['phaserUp6', 'phaserUp7'], heal: ['powerUp2', 'powerUp4'], pickup: ['powerUp7', 'powerUp9'], pickupSpawn: ['question_001'],
  whistle: [() => S.whistle(1), () => S.whistle(1.12), () => S.whistle(0.9)],
  taunt0: [() => S.whistle(1.05)], taunt1: [() => S.meow(1), () => S.meow(1.18)], taunt2: [() => mix(0.5, [0, note(988, 0.14, 2, square)], [0.22, note(988, 0.2, 2, square)])],
  taunt3: [() => S.giggle(1), () => S.giggle(1.15)], taunt4: [() => S.nana()], taunt5: [() => S.boing(1)], taunt6: [() => S.chime()], taunt7: [() => S.fanfare()],
  bell: n3('impactBell_heavy'), radio: [() => S.radio()], piano: [() => S.piano(261.6), () => S.piano(349.2), () => S.piano(392)], phone: [() => S.phone()],
  tap: [() => S.tap()], stove: [() => S.stove()], horn: [() => S.horn()], alarm: [() => S.alarm()], engine: [() => S.engine()],
  ghost: [() => S.ghost(1), () => S.ghost(0.82)], organ: [() => S.organ()], computer: n3('computerNoise'), anvil: n3('impactMining'),
  flush: [() => S.flush()], blender: [() => S.blender()], knock: [() => mix(0.6, ...[0, 0.16, 0.32].map((a) => [a, note(170, 0.12, 40, Math.sin)]))], magic: ['powerUp11', 'powerUp12'],
  cdTick: ['tick_004'], hunt: [() => S.horncall()], last30: [() => S.alarm().slice(0, SR * 0.8)], lastProp: [() => S.heartbeat()],
  roundWin: ['jingles_STEEL00', 'jingles_STEEL07'], roundLose: ['jingles_SAX07', 'jingles_SAX03'], matchEnd: ['jingles_PIZZA10', 'jingles_STEEL10'], shuffle: ['card-shuffle'],
};

// ───── xử lý ─────
function decode(path) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 27 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
}
/** cắt lặng, giới hạn độ dài, chuẩn hoá độ to (RMS phần có tiếng, đỉnh tối đa -1dB), fade chống lách tách */
function normalize(buf, maxSec) {
  let a = 0, b = buf.length;
  while (a < b && Math.abs(buf[a]) < 0.003) a++;
  while (b > a && Math.abs(buf[b - 1]) < 0.003) b--;
  const cut = buf.slice(a, Math.min(b, a + Math.round((maxSec ?? 4) * SR)));
  let peak = 0, sum = 0, n = 0;
  for (const v of cut) { const x = Math.abs(v); if (x > peak) peak = x; }
  if (!peak) throw new Error('mẫu câm');
  for (const v of cut) if (Math.abs(v) > peak * 0.1) { sum += v * v; n++; }
  const g = Math.min(0.89 / peak, 0.2 / Math.sqrt(sum / n));
  const fi = Math.min(88, cut.length >> 2), fo = Math.min(maxSec ? 1764 : 441, cut.length >> 2);
  const done = cut.map((v, i) => v * g * Math.min(1, i / fi, (cut.length - 1 - i) / fo));
  // tiếng tách quá ngắn: đệm lặng để mp3 không rỗng
  const out = new Float32Array(Math.max(done.length, SR * 0.15));
  out.set(done);
  return out;
}
function wav(buf) {
  const h = Buffer.alloc(44 + buf.length * 2);
  h.write('RIFF', 0); h.writeUInt32LE(36 + buf.length * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(buf.length * 2, 40);
  buf.forEach((v, i) => h.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return h;
}

// mẫu vũ khí của mười tướng (Kenney CC0)
const WEAPON = {
  wDraw: ['drawKnife1', 'drawKnife2', 'drawKnife3'].map((s) => [s, 0.3]), wSlice: ['knifeSlice', 'knifeSlice2'].map((s) => [s, 0.25]), wChop: [['chop', 0.3]],
  wCreak: ['creak1', 'creak2'].map((s) => [s, 0.16]), wPlank: n3('impactPlank_medium', [0, 1]).map((s) => [s, 0.18]), wWood: n3('impactWood_heavy', [0, 1]).map((s) => [s, 0.35]),
  wMetal: n3('impactMetal_light', [0, 1]).map((s) => [s, 0.25]), wSoft: n3('impactSoft_medium', [0, 1]).map((s) => [s, 0.22]),
  wCloth: ['cloth1', 'cloth3'].map((s) => [s, 0.25]), wGlass: n3('impactGlass_light', [0, 1]).map((s) => [s, 0.25]),
};
if (!ONLY) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const tmp = join(tmpdir(), `ph-audio-${process.pid}.wav`);
const manifest = ONLY ? JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')) : {};
const missing = [];
for (const [key, list] of Object.entries(ONLY ? WEAPON : { ...MAP, ...WEAPON })) {
  manifest[key] = [];
  list.forEach((item, i) => {
    const [src, max] = Array.isArray(item) ? item : [item];
    if (typeof src === 'string' && !index.has(src)) { missing.push(`${key}:${src}`); return; }
    const data = normalize(typeof src === 'function' ? src() : decode(index.get(src)), max);
    writeFileSync(tmp, wav(data));
    const file = `${key}_${i}.mp3`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-ac', '1', '-b:a', '96k', join(OUT, file)]);
    manifest[key].push(file);
  });
}
rmSync(tmp, { force: true });
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest));
if (missing.length) { console.error('Thiếu mẫu:', missing.join(' ')); process.exit(1); }
console.log(`${Object.keys(manifest).length} khoá, ${Object.values(manifest).flat().length} tệp`);
