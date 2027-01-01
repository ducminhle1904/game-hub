// Thời tiết, lửa, khói và ánh sáng ở hiện trường, theo đúng trạng thái của lõi. Ba lệnh vẽ cho tất cả: hai của `Particles`, một cho mưa hay tuyết.
// Không thêm đèn: ánh lửa, còi hú, đèn hiện trường là `uGlow` trong shader chung. Mọi thứ tính theo dt nên máy nhanh chậm đều ra một hình.
import * as THREE from 'three';
import { clamp, smooth } from '@hub/core/math.ts';
import { Particles, SH, Sprites } from '@hub/core/render/particles.ts';
import type { CityMap } from '../map/types.ts';
import { baseUp, riseOf } from '../build/room.ts';
import { CURB, type City } from '../render/city.ts';
import { U } from '../render/gfx.ts';
import type { LiveCar } from './cars.ts';
import type { Scene, Sky } from './types.ts';

/** một chỗ lửa liếm ra: cửa sổ trên tường, hay mặt mái */ interface Vent { x: number; y: number; z: number; nx: number; nz: number; w: number; from: number; roof: boolean }
interface Fire { id: number; b: number; vents: Vent[]; /** cỡ lửa đang vẽ, cỡ của lõi */ size: number; to: number; /** nóng: còn bốc khói sau khi tắt */ heat: number; due: number; seen: boolean; x: number; y: number; z: number; soot: number }
export interface FxView { dt: number; camera: THREE.PerspectiveCamera; focus: THREE.Vector3; dist: number; night: number; /** người đang theo: chỗ đứng, rõ dần từ 0 tới 1 */ lead?: readonly [number, number, number, number] | null; scenes: Iterable<Scene>; cars: readonly LiveCar[]; /** chỗ người bị nạn trên hình */ victims: readonly [number, number, number][]; /** lính cứu hoả đang cầm vòi: đầu lăng ở đâu */ hoses: readonly [number, number, number][]; speed: number; /** nhà đang mở mái: trong đó không mưa */ open: number }
const DAYC = new THREE.Color(), NIGHTC = new THREE.Color(), tmp = new THREE.Color(), hash = (n: number, k: number) => { const s = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };

/** số hạt mưa, tuyết nhiều nhất; bảy số ngẫu nhiên cố định cho mỗi hạt */ const DROPS = 1700, DROP = Float32Array.from({ length: DROPS * 8 }, (_, i) => hash(i >> 3, i & 7));

export function createFx(map: CityMap, city: City, level: () => string, /** 1700: không xe, không vòi: xô nước và đèn lồng */ old = false) {
  const parts = new Particles(1900), rain = new Sprites(DROPS, false, 13), group = new THREE.Group(), fires = new Map<number, Fire>(), sky = { rain: 0, snow: 0, wet: 0, cover: 0, to: 'clear' as Sky }, fwd = new THREE.Vector3(), at = new THREE.Vector3(); let clock = 0, fall = 0; group.add(parts.root, rain.mesh); rain.mesh.name = 'mưa, tuyết'; parts.add.mesh.name = 'lửa'; parts.mix.mesh.name = 'khói'; const wind = { x: 1, z: 0.35 };
  /** cửa sổ của căn đang cháy: mặt tiền và một mặt bên, tầng của căn đó rồi tới tầng trên */
  function ventsOf(b: number, floor: number): Vent[] {
    const B = map.buildings[b], s = city.spots[b], fh = riseOf(B), low = CURB + baseUp(B), c = Math.cos(s.yaw), n = Math.sin(s.yaw), out: Vent[] = [], put = (lx: number, lz: number, y: number, ax: number, az: number, from: number, roof = false) => { out.push({ x: s.x + c * lx + n * lz, z: s.z - n * lx + c * lz, y, nx: c * ax + n * az, nz: -n * ax + c * az, w: roof ? 1.7 : 0.62, from, roof }); };
    const cols = Math.max(2, Math.round(B.w / 2.7)), side = Math.max(2, Math.round(B.d / 2.7)), order = Array.from({ length: cols }, (_, i) => i).sort((p, q) => hash(b + p, 5) - hash(b + q, 5)), sx = hash(b, 9) < 0.5 ? -1 : 1, top = Math.min(floor, B.floors - 1);
    order.slice(0, 4).forEach((i, k) => { put(((i + 0.5) / cols - 0.5) * B.w, B.d / 2, low + top * fh + 1.25, 0, 1, k * 0.14); }); for (let i = 0; i < Math.min(2, side); i++) put((sx * B.w) / 2, B.d / 2 - (i + 0.5) * (B.d / side), low + top * fh + 1.25, sx, 0, 0.22 + i * 0.2);
    if (top + 1 < B.floors) order.slice(0, 2).forEach((i, k) => { put(((i + 0.5) / cols - 0.5) * B.w, B.d / 2, low + (top + 1) * fh + 1.25, 0, 1, 0.55 + k * 0.15); }); else for (let i = 0; i < 3; i++) put((hash(b, 20 + i) - 0.5) * B.w * 0.6, (hash(b, 30 + i) - 0.5) * B.d * 0.6, low + B.floors * fh + 0.5, 0, 0, 0.45 + i * 0.13, true); return out;
  }
  function light(id: number, b: number, floor: number): Fire { const V = ventsOf(b, floor), m = V[0]; return { id, b, vents: V, size: 0, to: 0, heat: 0, due: 0, seen: true, x: m.x + m.nx * 1.6, y: m.y + 0.5, z: m.z + m.nz * 1.6, soot: 0 }; }
  /** màu theo đêm ngày: khói, mưa không tự sáng */ const shade = (day: number, dark: number, night: number) => DAYC.set(day).lerp(NIGHTC.set(dark), night).getHex();
  const flame = (b: number): [number, number, number, number] | null => { for (const f of fires.values()) if (f.b === b && f.size > 0) return [f.x, f.z, f.vents[0].nx, f.vents[0].nz]; return null; };
  function burn(f: Fire, v: FxView): void {
    const { dt, night } = v; f.size += clamp(f.to - f.size, -dt * 0.22, dt * 0.3); f.heat = f.size > 0.015 ? Math.min(1, f.heat + dt / 3) : Math.max(0, f.heat - dt / 26); f.soot = Math.max(f.soot, Math.min(1, f.size * 1.5)); if (f.heat <= 0.01) return;
    const far = v.dist > 150 ? 1.6 : 1, live = f.vents.filter((q) => f.size > q.from * 0.8 || q === f.vents[0]), k = f.size > 0.02 ? smooth(0.02, 0.35, f.size) : 0, p = parts;
    f.due += dt * 60; const turns = Math.min(4, Math.floor(f.due)); f.due -= Math.floor(f.due); // mỗi 1/60 giây một lượt, máy nào cũng ra chừng ấy hạt
    for (let t = 0; t < turns; t++) for (const q of live) {
      const big = (q.roof ? 1.45 : 1.15) * (0.75 + 0.75 * k); if (k > 0) {
        if (Math.random() < 0.62) { const s = p.spec(SH.FLAME, 0xff8a1c, 0xd92f06), u = (Math.random() - 0.5) * 2 * q.w; s.add = false; s.x = q.x - q.nz * u + q.nx * 0.12; s.z = q.z + q.nx * u + q.nz * 0.12; s.y = q.y + (q.roof ? 0 : -0.35) + Math.random() * 0.3; s.vx = q.nx * 0.5 + wind.x * 0.25; s.vz = q.nz * 0.5 + wind.z * 0.25; s.vy = 1.5 + Math.random() * 1.1; s.life = 0.42 + Math.random() * 0.4; s.s0 = (0.55 + 0.4 * Math.random()) * big; s.s1 = 0.22 * big; s.tall = 1.7; s.a = 0.85; p.emit(); }
        if (Math.random() < 0.36) { const s = p.spec(SH.FLAME, 0xffc24a, 0xff5a10), u = (Math.random() - 0.5) * 1.5 * q.w; s.x = q.x - q.nz * u + q.nx * 0.2; s.z = q.z + q.nx * u + q.nz * 0.2; s.y = q.y - 0.3 + Math.random() * 0.3; s.vx = q.nx * 0.35; s.vz = q.nz * 0.35; s.vy = 1.7 + Math.random(); s.life = 0.35 + Math.random() * 0.2; s.s0 = 0.42 * big; s.s1 = 0.12; s.tall = 1.7; s.a = 0.5; p.emit(); }
        if (Math.random() < 0.05 * k) { const s = p.spec(SH.SPARK, 0xffb050, 0xff4a10); s.x = q.x + q.nx * 0.3; s.z = q.z + q.nz * 0.3; s.y = q.y + 0.4; s.vx = q.nx + wind.x * 0.9 + Math.random() - 0.5; s.vz = q.nz + wind.z * 0.9 + Math.random() - 0.5; s.vy = 2.4 + Math.random() * 2; s.life = 1.2 + Math.random(); s.drag = 0.5; s.s0 = 0.07 * far; s.s1 = 0.03; s.tall = 2.4; s.stretch = true; p.emit(); }
      }
      if (Math.random() < (k > 0 ? 0.085 + 0.05 * k : 0.075 * f.heat) / Math.max(1, live.length * 0.45)) { // khói: đen khi đang cháy, trắng dần khi đã dập
        const out = k <= 0, s = p.spec(SH.SMOKE, out ? shade(0xb9b7b2, 0x8a8fa4, night) : shade(0x35302d, 0x9a5c34, night), out ? shade(0xd6d5d2, 0x6b7086, night) : shade(0x77716c, 0x5a5a6e, night)); s.add = false; s.x = q.x + q.nx * 0.4 + (Math.random() - 0.5) * 0.5; s.z = q.z + q.nz * 0.4 + (Math.random() - 0.5) * 0.5; s.y = q.y + 0.9 + Math.random() * 0.4; s.vx = q.nx * 0.3 + wind.x * (0.7 + Math.random() * 0.5); s.vz = q.nz * 0.3 + wind.z * (0.7 + Math.random() * 0.5); s.vy = 1.9 + Math.random() * 0.8 + k * 0.7; s.drag = 0.12; s.life = 4.2 + Math.random() * 2.4; s.s0 = (0.9 + 0.7 * k) * far; s.s1 = (3.4 + 3 * k) * far; s.a = out ? 0.34 * Math.min(1, f.heat * 2) : 0.5 + 0.12 * k; p.emit(); }
    }
    // xe cứu hoả đỗ gần, đang làm việc: nước từ tay người cầm vòi, chưa có ai cầm thì từ nóc xe, tới cửa sổ cháy to nhất
    const truck = v.cars.find((c) => c.help === 'fire' && c.mode === 'stand' && c.gone < 0.5 && Math.hypot(c.x - f.x, c.z - f.z) < 46); const man = v.hoses.find((h) => Math.hypot(h[0] - f.x, h[2] - f.z) < 40); if ((man || (truck && !old)) && f.size > 0.015 && (!old || (clock / 1.9 + (man?.[0] ?? 0)) % 1 < 0.16)) { const q = live[Math.floor(clock * 0.22) % live.length], [ax, ay, az] = man ?? [truck!.x, 3, truck!.z], L = Math.hypot(q.x - ax, q.z - az), T = 0.42 + L * 0.026, g = 9; for (let t = 0; t < turns; t++) if (Math.random() < 0.85) { const s = p.spec(SH.GLOW, shade(0xe6f1f7, 0xd3e0f0, night), shade(0xcfe2ec, 0xa9bcd8, night)), j = () => (Math.random() - 0.5) * 0.5; s.add = false; s.x = ax; s.y = ay; s.z = az; s.vx = (q.x - ax) / T + j(); s.vz = (q.z - az) / T + j(); s.vy = (q.y - ay) / T + (g * T) / 2 + j(); s.grav = g; s.life = T; s.s0 = 0.16; s.s1 = 0.62; s.tall = 2.6; s.stretch = true; s.a = 0.75; p.emit(); } if (turns && Math.random() < 0.4) { const s = p.spec(SH.SMOKE, shade(0xf0f3f4, 0x5a6278, night), shade(0xdfe4e6, 0x343a4c, night)); s.add = false; s.x = q.x + q.nx * 0.4; s.y = q.y; s.z = q.z + q.nz * 0.4; s.vx = q.nx * 0.8 + wind.x * 0.4; s.vz = q.nz * 0.8 + wind.z * 0.4; s.vy = 1.3; s.life = 1.3; s.s0 = 0.6; s.s1 = 2.2; s.a = 0.34; p.emit(); } }
  }
  function weather(v: FxView): void {
    const { dt } = v, step = (x: number, to: number, sec: number) => x + clamp(to - x, -dt / sec, dt / sec), storm = sky.to === 'storm', go = Math.min(3, Math.max(1, v.speed / 4)); sky.rain = step(sky.rain, sky.to === 'rain' ? 0.7 : storm ? 1 : 0, 5 / go); sky.snow = step(sky.snow, sky.to === 'snow' ? 1 : 0, 6 / go); sky.wet = step(sky.wet, sky.rain > 0.2 ? 1 : 0, (sky.rain > 0.2 ? 7 : 40) / go); sky.cover = step(sky.cover, sky.snow > 0.3 ? 0.86 : 0, (sky.snow > 0.3 ? 22 : 60) / go); U.uWet.value.set(sky.wet, sky.rain); U.uSnow.value = sky.cover;
    rain.begin(); const amount = Math.max(sky.rain, sky.snow); if (amount > 0.01) {
      const low = level() === 'low', wet = sky.rain >= sky.snow, n = Math.floor((wet ? 1700 : 1500) * amount * (low ? 0.5 : level() === 'medium' ? 0.75 : 1)), D = clamp(v.dist, 12, 900), side = 1.25 ** Math.round(Math.log(D * 1.15) / Math.log(1.25)), high = side * 0.8, k = D / 22; v.camera.getWorldDirection(fwd); at.copy(v.camera.position).addScaledVector(fwd, D * 0.5); fall += dt * (wet ? 15 * Math.sqrt(k) : 1.5 * Math.sqrt(k));
      const wx = wet ? (storm ? 0.34 : 0.12) : 0, wz = wx * 0.3, c = tmp.set(shade(wet ? 0xe6eef4 : 0xffffff, wet ? 0x9db0d6 : 0xc3cce2, v.night)), W = (wet ? 0.026 : 0.1) * k ** 0.9, H = wet ? 1.05 * k ** 0.9 : W, a = wet ? 0.5 : 0.92, wrap = (x: number, c0: number) => c0 + ((((x - c0) % side) + side * 1.5) % side) - side / 2; const o = v.open >= 0 ? city.spots[v.open] : null, oc = o ? Math.cos(o.yaw) : 1, os = o ? Math.sin(o.yaw) : 0;
      for (let i = 0; i < n; i++) { const y0 = DROP[i * 8 + 1] * high, y = high - ((y0 + fall * (0.8 + 0.4 * DROP[i * 8 + 4])) % high) + at.y - high * 0.5; if (y < 0.1) continue; const sway = wet ? 0 : Math.sin(clock * (0.7 + DROP[i * 8 + 6]) + i) * 0.35 * k ** 0.5, x = wrap(DROP[i * 8 + 2] * side * 7 - (y - at.y) * wx + sway, at.x), z = wrap(DROP[i * 8 + 3] * side * 7 - (y - at.y) * wz + sway * 0.6, at.z);
        if (o) { const dx = x - o.x, dz = z - o.z; if (Math.abs(oc * dx - os * dz) < o.w / 2 && Math.abs(os * dx + oc * dz) < o.d / 2 && y < 14) continue; } rain.push(x, y, z, wet ? SH.SPARK : SH.GLOW, W, H, c.r, c.g, c.b, a * (0.55 + 0.45 * DROP[i * 8 + 5]), DROP[i * 8 + 7], wet ? wx : 0, wet ? -1 : 0, wet ? wz : 0); }
    } rain.end();
  }
  /** những chỗ sáng nhất gần nơi đang nhìn, tối đa mười hai */
  function glow(v: FxView): void {
    const G = U.uGlow.value, C = U.uGlowC.value, dark = v.night; let n = 0; const near = (x: number, z: number) => Math.hypot(x - v.focus.x, z - v.focus.z) < v.dist * 1.5 + 60, put = (x: number, y: number, z: number, r: number, cr: number, cg: number, cb: number, rim = 0) => { if (n >= G.length || !near(x, z)) return; G[n].set(x, y, z, r); C[n].set(cr, cg, cb, rim); n++; };
    for (const f of fires.values()) if (f.size > 0.001) { const k = smooth(0, 0.5, f.size), flick = 0.93 + 0.045 * Math.sin(clock * 7.1 + f.b) + 0.035 * Math.sin(clock * 11.7), p = (0.35 + 1.05 * dark) * (0.55 + 0.9 * k) * flick * smooth(0, 0.05, f.size); put(f.x, f.y, f.z, 7 + 12 * k, 2.2 * p, 0.92 * p, 0.26 * p); }
    /* người đang theo không được chìm trong tối: một quầng dịu đi cùng, đứng chếch về phía máy quay nên mặt trước sáng */ if (dark > 0.02 && v.lead) { const [x, y, z, a] = v.lead, dx = v.camera.position.x - x, dz = v.camera.position.z - z, L = Math.hypot(dx, dz) || 1, p = dark * a; put(x + (dx / L) * 0.6, y + 2, z + (dz / L) * 0.6, 3.5, 0.95 * p, 0.86 * p, 0.7 * p, 0.28); }
    if (dark > 0.02) {
      for (const [x, y, z] of v.victims) put(x, y + 0.9, z, 2.4, 0.8 * dark, 0.74 * dark, 0.6 * dark, 0.7);
      for (const s of v.scenes) if (s.open && s.kind !== 'fire' && !s.hush) { const help = v.cars.some((c) => c.unit >= 0 && c.mode === 'stand' && Math.hypot(c.x - s.x, c.z + s.y) < 32), p = dark * (help ? 0.85 : 0.42); put(s.x, 4.2, -s.y, help ? 13 : 9, p, p * 0.93, p * 0.78); } // đội cứu hộ mang đèn tới thì sáng hẳn
      for (const c of v.cars) { if (old && c.unit >= 0 && c.mode !== 'off' && c.gone < 0.5) { const p = dark * 0.7; put(c.x, 1.5, c.z, 5, p, p * 0.66, p * 0.28); continue; } if (!c.siren || old || c.gone > 0.5) continue; const u = 0.5 + 0.5 * Math.sin(U.uTime.value * 9.4 + c.x), p = dark * 0.75, a = Math.cos(c.yaw) * 1.7, b = -Math.sin(c.yaw) * 1.7; // đỏ và xanh ở hai bên xe, không trộn thành tím; bên này nhạt thì bên kia đậm nên tổng độ sáng gần đứng yên
        if (c.help === 'tow') put(c.x, 2.4, c.z, 6.5, p * (0.75 + 0.35 * u), p * (0.42 + 0.2 * u), p * 0.08); else { put(c.x + a, 1.9, c.z + b, 5.2, p * (0.35 + 0.95 * u), p * 0.09, p * 0.05); if (c.help === 'law') put(c.x - a, 1.9, c.z - b, 5.2, p * 0.05, p * 0.2 * (1.3 - u), p * (0.4 + 1.3 * (1 - u))); else put(c.x - a, 1.9, c.z - b, 5.2, p * (0.35 + 0.95 * (1 - u)), p * 0.09, p * 0.05); } }
    } U.uGlowN.value = n;
    const S = U.uSoot.value; let m = 0; for (const f of fires.values()) { if (m >= S.length || f.soot < 0.05) continue; const q = f.vents[0]; S[m++].set(q.x, q.y + 1.1, q.z, 1.2 + 3.4 * f.soot); } U.uSootN.value = m;
  }
  return { flame,
    group, sky, fires, parts,
    /** trời theo lõi; `now`: đổi ngay, lúc mới mở trang */ weather(to: Sky, now = false): void { sky.to = to; if (now) { sky.rain = to === 'rain' ? 0.7 : to === 'storm' ? 1 : 0; sky.snow = to === 'snow' ? 1 : 0; sky.wet = sky.rain ? 1 : 0; sky.cover = sky.snow ? 0.86 : 0; } },
    /** mây che bao nhiêu */ get grey() { return Math.max(sky.rain, sky.snow * 0.85); },
    /** vụ cháy mới hay đổi cỡ; `floor`: tầng của căn đang cháy */ fire(s: Scene, b: number, floor: number): void { let f = fires.get(s.id); if (!s.open) { if (f) f.to = 0; return; } if (b < 0 || !city.spots[b]) return; if (!f) fires.set(s.id, (f = light(s.id, b, floor))); f.to = s.size; },
    update(v: FxView): void { clock += v.dt; for (const f of fires.values()) burn(f, v); if (fires.size > 12) for (const [k, f] of fires) if (f.heat <= 0.01 && fires.size > 4) fires.delete(k); weather(v); parts.update(v.dt); glow(v); },
    clear(): void { fires.clear(); parts.clear(); },
  };
}
export type Fx = ReturnType<typeof createFx>;
