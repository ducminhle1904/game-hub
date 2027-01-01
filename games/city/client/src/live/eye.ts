// Máy quay của bản xem: một số `z` cho cả quãng từ toàn thành phố (0) tới vỉa hè (1). Chuột: kéo để đi, cuộn để zoom, giữ phải để xoay. Phím: WASD đi, QE xoay, + - zoom.
// Cảm ứng: một ngón đi, hai ngón zoom và xoay, chạm đúp rồi giữ kéo lên xuống để zoom bằng một ngón. Đi xa thì bay: lùi ra vừa đủ rồi hạ xuống.
import * as THREE from 'three';
import { DragTracker } from '@hub/core/input/logic.ts';
import { clamp, damp } from '@hub/core/math.ts';
import { reach } from '../map/reach.ts';
import type { CityMap } from '../map/types.ts';

const NEAR = 14, RAD = Math.PI / 180;
const ease = (t: number) => t ** 3 * (t * (6 * t - 15) + 10), /** lên rồi về 0, hai đầu êm */ hump = (t: number) => Math.sin(Math.PI * t) ** 2;
export function createEye(canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera, map: CityMap, on: { tap(x: number, y: number): void; /** người xem tự kéo đi */ moved(): void; /** mái cao nhất ở chỗ này, mét: bay thì vòng lên trên */ roof(x: number, z: number): number }) {
  const wide = Math.max(...map.blocks.filter((b) => b.open).flatMap((b) => b.poly.map((p) => Math.hypot(p[0], p[1])))), /** bản đồ cảng: nhìn thấp hơn để thấy biển, tháp và chân trời */ port = 'piers' in map, farOf = () => wide * (port ? 1.55 : 2.05) * Math.max(1, 1.15 / camera.aspect) ** 0.8, distAt = (k: number) => farOf() * (NEAR / farOf()) ** k, pitchAt = (k: number) => (port ? 19 + 62 * clamp(k, 0, 1) * (1 - clamp(k, 0, 1)) + 2 * k : 48 - 25 * Math.max(0, k) ** 1.7) * RAD;
  const focus = new THREE.Vector3(), goal = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), cover = [0, 0], coverTo = [0, 0]; let z = 0, zTo = 0, steep = 0, steepTo = 0, yaw = 0.35, yawTo = 0.35, dist = 100, rise = 0, flank = 1, spin = false; /** đang bay: từ đâu, bay bao lâu, đường bay tính trước */ let fly: { t: number; T: number; x: number; zz: number; yaw: number; at(e: number): [part: number, dist: number]; /** lượn sang bên, chúc thêm bao nhiêu ở giữa đường để tránh tháp */ sway: number; dip: number } | null = null; const held = new Set<string>();
  /** đang bay mà người xem chạm vào thì đứng lại ngay chỗ đó */ const halt = () => { fly = null; goal.copy(focus); zTo = z; yawTo = yaw; drift = 0; }; let drift = 0, /** đang chúc thêm vì bay qua tháp */ over = 0;
  const keep = reach(map);
  const perPx = (k = dist) => (2 * k * Math.tan((camera.fov / 2) * RAD)) / innerHeight, zoomBy = (d: number, x = innerWidth / 2, y = innerHeight / 2) => { const was = distAt(zTo), p = ground(x, y); zTo = clamp(zTo + d, 0, 1); if (p && !eye.locked) { goal.lerp(p, 1 - distAt(zTo) / was); keep(goal, distAt(zTo)); } };
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ground = (x: number, y: number) => { ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera); return ray.ray.intersectPlane(floor, new THREE.Vector3()); };
  /** từ chỗ đứng nhìn ra tim đường gần nhất: máy quay đứng về phía đó thì nhà ít che */
  function roadSide(x: number, zz: number): number | null { let best = 1e9, a = 0; for (const e of map.edges) { if (!e.open) continue; for (let i = 0; i + 1 < e.path.length; i++) { const [ax, ay] = e.path[i], [bx, by] = e.path[i + 1], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (-zz - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = ax + dx * t - x, pz = -(ay + dy * t) - zz, d = px * px + pz * pz; if (d < best) { best = d; a = Math.atan2(px, pz); } } } return best > 1 ? a : null; }
  const turn = (to: number, k: number) => { yawTo += Math.atan2(Math.sin(to - yawTo), Math.cos(to - yawTo)) * k; };

  /** zoom một ngón: lần chạm thứ hai giữ rồi kéo */ let lastUp = 0, upX = 0, upY = 0, one = -1, oneY = 0, slid = 0;
  const fingers = new DragTracker(); let far = 0;
  canvas.addEventListener('pointerdown', (e) => { if (fly || drift) halt(); if (e.pointerType === 'touch' && one < 0 && !fingers.count && e.timeStamp - lastUp < 320 && Math.hypot(e.clientX - upX, e.clientY - upY) < 36) { one = e.pointerId; oneY = e.clientY; slid = 0; canvas.setPointerCapture(e.pointerId); return; } if (e.pointerType === 'mouse' && e.button === 2) { spin = true; canvas.setPointerCapture(e.pointerId); return; } if (!fingers.down(e.pointerId, e.clientX, e.clientY, e.timeStamp)) return; far = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (spin) { yawTo -= e.movementX * 0.005; return; } if (e.pointerId === one) { const d = e.clientY - oneY; oneY = e.clientY; slid += Math.abs(d); if (slid > 6) zTo = clamp(zTo + d * 0.0045, 0, 1); return; } fingers.move(e.pointerId, e.clientX, e.clientY); });
  const lift = (e: PointerEvent) => { if (spin) { spin = false; return; } if (e.pointerId === one) { one = -1; lastUp = 0; if (slid <= 6) on.tap(e.clientX, e.clientY); return; } lastUp = e.timeStamp; upX = e.clientX; upY = e.clientY; if (fingers.up(e.pointerId, e.timeStamp)) on.tap(e.clientX, e.clientY); };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', (e) => { spin = false; one = -1; fingers.cancel(e.pointerId); }); canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (fly || drift) halt(); zoomBy(-e.deltaY * 0.0009, e.clientX, e.clientY); }, { passive: false });

  /** Đường bay này vướng nhà bao nhiêu: máy quay nằm trong nhà thì nặng, tháp chắn sát ống kính thì nhẹ hơn. Gần đất thì bỏ qua, nhà chắn ở đó đã được hạ */
  function snag(path: (e: number) => [number, number], sway: number, dip: number): number {
    const f = farOf(); let n = 0;
    for (let i = 1; i < 48; i++) { const t = i / 48, e = ease(t), [u, far2] = path(e), k = Math.log(far2 / f) / Math.log(NEAR / f); if (k > 0.62) continue; const part = clamp(u, 0, 1), d = distAt(Math.max(-0.12, k)), h = hump(t), a = yaw + (yawTo - yaw) * e + sway * h, p = Math.min(84 * RAD, pitchAt(k) + dip * h), x = focus.x + (goal.x - focus.x) * part, zz = focus.z + (goal.z - focus.z) * part, c = Math.cos(p) * d, y = Math.sin(p) * d, near = Math.min(32, d * 0.5) / d;
      const hit = (g: number) => on.roof(x + Math.sin(a) * c * g, zz + Math.cos(a) * c * g) + 3 > y * g; if (hit(1)) n += 3; else for (let g = 1 - 4 / d; g > 1 - near; g -= 4 / d) if (hit(g)) { n++; break; } }
    return n;
  }
  const eye = {
    focus, goal, /** đang bám một người thì zoom không dời tâm */ locked: false, get z() { return z; }, get dist() { return dist; }, get yaw() { return yaw; }, /** hướng đang quay tới */ get goalYaw() { return yawTo; },
    zoom(k: number): void { if (fly) halt(); zTo = clamp(k, 0, 1); }, halt, get flying() { return !!fly; }, /** bề cao nhìn thấy ở chỗ đang nhìn, mét */ get seen() { return 2 * dist * Math.tan((camera.fov / 2) * RAD); }, /** lùi hết cỡ thì thấy cao bao nhiêu */ get most() { return 2 * farOf() * Math.tan((camera.fov / 2) * RAD); }, /** mức zoom để thấy cao chừng này mét */ zFor(m: number): number { const f = farOf(); return clamp(Math.log(m / (2 * Math.tan((camera.fov / 2) * RAD)) / f) / Math.log(NEAR / f), 0, 1); },
    /** xoay thật chậm quanh chỗ đang nhìn, rad mỗi giây */ set drift(k: number) { drift = k; },
    /** phím đang giữ: w a s d q e + - */ key(k: string, on: boolean): void { if (on) { if (fly || drift) halt(); held.add(k); } else held.delete(k); }, /** không còn giữ phím nào */ free(): void { held.clear(); },
    /** Bay tới đích đã đặt bằng `go`, `scene`: đường bay theo van Wijk và Nuij (2003), xa thì lùi ra rồi mới hạ xuống. Đích đi lại (bám theo người) vẫn bay đúng tới. `pace`: nhanh chậm */
    fly(pace = 1): void {
      const d = Math.hypot(goal.x - focus.x, goal.z - focus.z), w0 = distAt(z), w1 = distAt(zTo), spun = Math.abs(Math.atan2(Math.sin(yawTo - yaw), Math.cos(yawTo - yaw)));
      const route = (R: number): [S: number, at: (s: number) => [number, number]] => {
        if (d < 2) { const S = Math.abs(Math.log(w1 / w0)) / R; return [S, (s) => [S ? s / S : 1, w0 * (w1 / w0) ** (S ? s / S : 1)]]; }
        const r2 = R * R, b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d), a0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), a1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), ch = Math.cosh(a0), sh = Math.sinh(a0); return [(a1 - a0) / R, (s) => [(w0 / (r2 * d)) * (ch * Math.tanh(R * s + a0) - sh), (w0 * ch) / Math.cosh(R * s + a0)]];
      };
      // thử vài đường: thẳng trước, vướng tháp thì lên cao hơn, lượn sang bên, chúc xuống thêm; lấy đường ít vướng nhất, ít lệch nhất
      let best = 1e9; for (const R of [1.35, 1.05, 0.8]) { const [S, at] = route(R), T = clamp(Math.max(S * 1.05 * (R / 1.35), spun * 1.1) * pace, 0.7, 6), path = (e: number) => at(e * S); for (const dip of [0, 0.3, 0.55]) for (const sway of [0, 0.45, -0.45, 0.9, -0.9]) { if ((dip + Math.abs(sway)) / T > 0.42) continue; const c = snag(path, sway, dip) + (1.35 - R) * 2 + dip * 1.5 + Math.abs(sway); if (c < best) { best = c; fly = { t: 0, T, x: focus.x, zz: focus.z, yaw, at: path, sway, dip }; } } if (best < 0.01) break; }
    }, get zoomTo() { return zTo; }, turn(to: number): void { turn(to, 1); }, ground,
    go(x: number, zz: number, k?: number): void { goal.set(x, 0, zz); if (k !== undefined) zTo = clamp(k, 0, 1); },
    /** nhìn một chuyện dưới lòng đường: đứng chéo từ bên kia đường, để hàng cây và nhà bên này không che; `hidden`: từ hướng đó bị che bao nhiêu */ scene(x: number, zz: number, k: number, hidden: (yaw: number, pitch: number) => number = () => 0): void { this.go(x, zz, k); const r = roadSide(x, zz); if (r === null) return; const near = Math.sin(yawTo - r) < 0 ? -1 : 1; let best = 1e9, to = 0; for (const a of [0.5, 0.85, 1.2, 1.55, 0.15]) for (const s of [near, -near]) { const c = hidden(r + s * a, pitchAt(zTo)) + Math.abs(a - 0.5) * 0.35 + (s === near ? 0 : 0.12); if (c < best) { best = c; to = r + s * a; } } turn(to, 1); },
    /** nhìn vào trong nhà thì chúc xuống để vách không che người: 0 tới 1 */ set steep(k: number) { steepTo = k; },
    /** đứng ngay ở đích, không trượt tới */ snap(): void { fly = null; z = zTo; steep = steepTo; yaw = yawTo; focus.copy(goal); cover[0] = coverTo[0]; cover[1] = coverTo[1]; },
    /** bảng chữ che bao nhiêu bên phải, bên dưới */ cover(x: number, y: number): void { coverTo[0] = x; coverTo[1] = y; },
    /** đi cùng một người đang ở ngoài phố: đứng chéo trước mặt, về phía lòng đường */ face(x: number, zz: number, dir: number, dt: number): void { const road = roadSide(x, zz) ?? yawTo, score = (s: number) => Math.cos(dir + s * 0.72 - road) + (s === flank ? 0.35 : 0); if (score(-flank) > score(flank)) flank = -flank; turn(dir + flank * 0.72, damp(1.6, dt)); },
    /** `roof`: sàn đang xem cao bao nhiêu */
    update(dt: number, roof: number): void {
      const d = fingers.take(); if (d.pinch !== 1) { const f = farOf(); zTo = clamp(zTo - Math.log(d.pinch) / Math.log(NEAR / f), 0, 1); } if (d.twist) yawTo -= d.twist;
      if (d.dx || d.dy) { far += Math.hypot(d.dx, d.dy); if (far > 6 && fingers.count < 2) on.moved(); if (!eye.locked) { const m = perPx(), a = -d.dx * m, b = (-d.dy * m) / Math.sin(pitchAt(z)), c = Math.cos(yaw), s = Math.sin(yaw); goal.x += a * c + b * s; goal.z += -a * s + b * c; keep(goal, dist); focus.copy(goal); } }
      if (held.size) { const has = (k: string) => +held.has(k), a = (has('d') - has('a')) * dist * 0.9 * dt, b = (has('s') - has('w')) * dist * 1.15 * dt, c = Math.cos(yaw), s = Math.sin(yaw); if (a || b) { on.moved(); if (!eye.locked) { goal.x += a * c + b * s; goal.z += -a * s + b * c; keep(goal, dist); } } yawTo += (has('q') - has('e')) * 1.5 * dt; zTo = clamp(zTo + (has('+') - has('-')) * 0.45 * dt, 0, 1); }
      yawTo += drift * dt;
      if (fly) { fly.t = Math.min(1, fly.t + dt / fly.T); const e = ease(fly.t); over = fly.dip * hump(fly.t); const [u, far2] = fly.at(e), part = fly.t >= 1 ? 1 : clamp(u, 0, 1), f = farOf(); focus.set(fly.x + (goal.x - fly.x) * part, 0, fly.zz + (goal.z - fly.zz) * part); z = fly.t >= 1 ? zTo : Math.max(-0.12, Math.log(far2 / f) / Math.log(NEAR / f)); yaw = fly.yaw + (yawTo - fly.yaw) * e + fly.sway * hump(fly.t); dist = distAt(z); if (fly.t >= 1) fly = null; }
      else { over -= over * damp(4, dt); z += (zTo - z) * damp(6, dt); if (Math.abs(zTo - z) < 1e-4) z = zTo; yaw += (yawTo - yaw) * damp(8, dt); dist = distAt(z); focus.lerp(goal, damp(eye.locked ? 5 : 4.5, dt)); } rise += (roof - rise) * damp(5, dt); for (const i of [0, 1]) cover[i] += (coverTo[i] - cover[i]) * damp(6, dt);
      steep += (steepTo - steep) * damp(3, dt); const p = Math.min(86 * RAD, pitchAt(z) + (54 * RAD - pitchAt(z)) * steep + over), lift2 = 0.9 * Math.max(0, z) ** 3 + rise + (port ? 46 * clamp(1 - z * 2.2, 0, 1) ** 2 : 0); v.set(focus.x, lift2, focus.z); camera.position.set(v.x + Math.sin(yaw) * Math.cos(p) * dist, v.y + Math.sin(p) * dist, v.z + Math.cos(yaw) * Math.cos(p) * dist); camera.lookAt(v); camera.updateMatrixWorld();
      // dời máy quay cho tâm nằm giữa phần màn hình không bị bảng che
      const m = perPx() / 2; side.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1); camera.position.addScaledVector(side, cover[0] * m).addScaledVector(up, -cover[1] * m); camera.updateMatrixWorld();
    },
  };
  return eye;
}
