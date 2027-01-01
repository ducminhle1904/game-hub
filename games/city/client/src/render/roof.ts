// Công trình đang mở mái, loại nào cũng được: bức tường nào quay về phía người xem thì hạ thấp, bức đối diện để cao, mép cắt luôn phẳng; bên trong là phòng và đồ lấy từ bản đồ.
// Mỗi lúc một căn, hai lệnh vẽ. Người bên trong do crowd.ts vẽ, ở đây chỉ đổi chỗ ngồi, đứng, nằm sang toạ độ thế giới.
import * as THREE from 'three';
import type { Packed } from '../build/kit.ts';
import type { Building, Spot } from '../map/types.ts';
import { within, type Person } from '../sim.ts';
import { baseUp, riseOf } from '../build/room.ts';
import { CURB, type City } from './city.ts';
import { U } from './gfx.ts';
import { paint } from './paint.ts';
import { TRONG } from '../nha/render/trong.ts';

const geo = (p: Packed) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(p.col, 4, true)); g.setAttribute('_tag', new THREE.BufferAttribute(p.tag, 4)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); return g; };
export function buildRoof(city: City, /** mức đồ hoạ đang chạy */ level: () => string = () => 'high') {
  /** nghìn tam giác cho một tầng đang mở, kể cả bóng */ const cap = (): number => ({ high: 60, medium: 40, low: 25 } as Record<string, number>)[level()] ?? 60;
  const cut = { uCam: { value: new THREE.Vector4(0, 1, 5, 3) }, uCut: { value: new THREE.Vector4(0, 0, 99, 99) }, uIn: { value: new THREE.Vector2() }, /** tường +x, -x, +z, -z đã hạ bao nhiêu */ uWall: { value: new THREE.Vector4(0, 0, 0, 0) }, /** cửa ra phố: x, nửa bề ngang, cao; đang mở tầng trệt thì bỏ luôn hiên và cột trước nhà */ uGate: { value: new THREE.Vector4(0, 0, 0, 0) } }; // hướng tới camera (hệ của nhà), nửa cạnh; -, sàn, cao phía gần, cao phía xa
  const mat = paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), {
    key: 'roof', snow: '0.', pars: 'varying vec4 vIn;' + TRONG.pars, vertex: 'vIn = vec4(position, _tag.w);' + TRONG.vertex, fragPars: 'varying vec4 vIn; uniform vec4 uCam, uCut, uWall; uniform vec2 uIn; uniform vec4 uGate;' + TRONG.fragPars, cut: TRONG.cut, glow: TRONG.glow,
    frag: `if (vIn.w < 8.5 && vIn.z > uCam.w - .4 && vIn.y < uGate.z && vIn.y > .03 && abs(vIn.x - uGate.x) < uGate.y) discard; if (vIn.w < 7.5 && uGate.w > .5 && vIn.y > .04 && max(abs(vIn.x) - uCam.z, abs(vIn.z) - uCam.w) > .22) discard; { bool go_ = vIn.w > 9.5, fit = vIn.w > 7.5; float o = uCam.z - abs(vIn.x) < uCam.w - abs(vIn.z) ? (vIn.x > 0. ? uWall.x : uWall.y) : (vIn.z > 0. ? uWall.z : uWall.w), lim = mix(uCut.w, uCut.z, o); if (go_ ? lim > vIn.y + .12 : vIn.w < 8.5 && vIn.y > lim) discard; if (!fit && vIn.y > uCut.y && abs(vIn.x) < uIn.x && abs(vIn.z) < uIn.y) discard; if (!fit && !gl_FrontFacing) discard; }\n${TRONG.frag}\nif (vIn.w > 7.5 && vIn.w < 8.5 && !gl_FrontFacing) { dac_ = 1.; bong_ = mem_ = loe_ = 0.; diffuseColor.rgb = vec3(0.); }`,
  });
  const f = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, cut); f.call(mat, s, r); };
  // hình rỗng lúc đầu nhưng đủ thuộc tính, để shader được nạp trước cùng cả cảnh
  const blank = () => geo({ pos: new Float32Array(9), nor: new Int8Array(12), col: new Uint16Array(12), tag: new Uint8Array(12), idx: new Uint32Array([0, 1, 2]), ball: [0, 0, 0, 0] });
  const group = new THREE.Group(), shell = new THREE.Mesh(blank(), mat), inner = new THREE.Mesh(blank(), mat); shell.name = 'vỏ căn mở mái'; inner.name = 'trong nhà'; shell.receiveShadow = inner.receiveShadow = inner.castShadow = true; shell.frustumCulled = inner.frustumCulled = false; let cast = 0; inner.onBeforeShadow = () => inner.geometry.setDrawRange(0, cast || Infinity); inner.onBeforeRender = () => inner.geometry.setDrawRange(cast, Infinity); /* đầu danh sách là hình gọn chỉ đổ bóng */ group.add(shell, inner); group.visible = false;
  const v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), out = { x: 0, y: 0, z: 0, yaw: 0, /** đang bước */ move: false, /** đã ngồi xuống bao nhiêu phần */ sit: 1 }, nav = new Float64Array(5); let now: { b: Building; floor: number } | null = null, asked = '', k = 0, fresh = true;
  city.on((m) => { if (m.t !== 'room' || asked !== `${m.id},${m.floor}`) return; const b = city.map!.buildings[m.id], s = city.spots[m.id]; shell.geometry.dispose(); inner.geometry.dispose(); shell.geometry = geo(m.shell); inner.geometry = geo(m.inner); cast = m.cast ?? 0; now = { b, floor: m.floor }; fresh = true; group.position.set(s.x, CURB, s.z); group.rotation.y = s.yaw; group.updateMatrixWorld(true); cut.uCam.value.z = b.w / 2; cut.uCam.value.w = b.d / 2; cut.uIn.value.set(b.w / 2 - 0.12, b.d / 2 - 0.12); if (m.floor === 0 && b.nav?.length) cut.uGate.value.set(b.nav[0].at[0], 0.6, 2.2, 0); else cut.uGate.value.set(0, 0, 0, 0); cut.uCut.value.y = baseUp(b) + m.floor * riseOf(b) - 0.02; group.visible = true; city.open(m.id); });
  return {
    group, get floor() { return now ? (baseUp(now.b) + now.floor * riseOf(now.b)) * k : 0; }, get id() { return now ? now.b.id : -1; }, get level() { return now ? now.floor : 0; }, get amount() { return k; },
    show(id: number, floor: number) { const k = `${id},${floor}`; if (k === asked) return; asked = k; city.send({ t: 'room', id, floor, cap: cap() }); },
    /** mở dần, đóng dần; true khi vừa đóng hẳn */
    update(open: boolean, dt: number, camera: THREE.Camera): boolean {
      if (!now) return false; k = Math.min(1, Math.max(0, k + (open ? dt : -dt) / 0.7)); const e = k * k * (3 - 2 * k), fh = riseOf(now.b), roof = baseUp(now.b) + now.b.floors * fh + Math.max(now.b.w, now.b.d) * 0.6 + 12, y = baseUp(now.b) + now.floor * fh; /* tháp vát góc, thót dần: vỏ không trùng khung phòng nên cắt sát sàn, vách trong đã có sẵn */ const top = y + (now.b.floors > 9 ? 0.03 : 2.75), all = (now.b.h ?? roof) + 8; city.lift(now.b.id, k > 0 ? all + (top - all) * e : -1);
      v.setFromMatrixPosition(camera.matrixWorld).sub(group.position).applyAxisAngle(Y, -group.rotation.y); const l = Math.hypot(v.x, v.z) || 1; const X = v.x / l, Z = v.z / l, W = cut.uWall.value, d = fresh ? 1 : 1 - Math.exp(-dt * 9), go = (a: number, s: number) => a + ((s > 0.14 ? 1 : 0) - a) * d; fresh = false; W.set(go(W.x, X), go(W.y, -X), go(W.z, Z), go(W.w, -Z)); cut.uCam.value.x = X; cut.uCam.value.y = Z;
      cut.uGate.value.w = now.floor === 0 && e > 0.85 ? 1 : 0; cut.uCut.value.w = roof + (y + 2.75 - roof) * e; cut.uCut.value.z = roof + (y + 0.5 - roof) * e; U.uRoom.value.set(group.position.x, CURB + y + 2.4, group.position.z, e); if (!open && k === 0) { group.visible = false; U.uRoom.value.w = 0; city.open(-1); now = null; asked = ''; return true; } return false;
    },
    /** người đang ở trong căn này đứng đâu, trong toạ độ thế giới; null: ở tầng khác. Vừa vào hay sắp ra thì đi theo lối đi của bản đồ, qua cửa phòng và cầu thang */
    stand(p: Person, t: number) {
      if (!now || p.spot < 0) return null; const m = city.map!, s = m.spots[p.spot]; if (!s || s.building !== now.b.id) return null; const b = now.b, fh = riseOf(b), go = within(m, p, t, nav), h = go ? nav[2] : m.rooms[s.room].floor * fh; if (h < now.floor * fh - (go ? 1.7 : 0.1) || h > now.floor * fh + (go ? 2.3 : 0.1)) return null;
      const near = go ? Math.max(0, 1 - nav[4] / 0.5) : 1; return this.put(go ? nav[0] : s.at[0], go ? nav[1] : s.at[1], h, go ? nav[3] : s.yaw, go, near, s.at[2]); },
    /** đổi một chỗ trong căn đang mở (hệ của nhà) sang toạ độ thế giới. `seat`: chỗ ngồi cao thêm bao nhiêu */
    put(x: number, y: number, h: number, yaw: number, move: boolean, sit: number, seat: number) { const b = now!.b, lz = b.d / 2 - y, c = Math.cos(b.yaw), n = Math.sin(b.yaw); out.move = move; out.sit = sit; out.x = group.position.x + c * x + n * lz; out.z = group.position.z - n * x + c * lz; out.y = CURB + baseUp(b) + h + 0.06 + seat * sit; out.yaw = b.yaw + yaw; return out; },
  };
}
export type Roof = ReturnType<typeof buildRoof>;
