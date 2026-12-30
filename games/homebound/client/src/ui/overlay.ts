// Vật 3D rải trên HUD, chung một cảnh chiếu song song tính theo px: khay, đồng hồ, quả cầu thời tiết, đợt quái, thanh gai, món bay vào ba lô.
import * as THREE from 'three';
import { RAID } from '../../../shared/config.ts';
import { itemIndex, TOOLS } from '../../../shared/data.ts';
import { bake, box, cyl, item, itemGeometry, mat, merged, mesh, painted, prop } from './models.ts';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const TOOL_K = TOOLS.map(itemIndex);
/** lớp hiển thị của món đang bay: vùng của nó đè lên vùng khay đồ, vẽ chung thì khay hiện hai lần */ const FLY = 1;
/** vị trí theo px CSS, gốc góc trái trên */
export interface Spots { tray: { x: number; y: number; w: number }; dial: { x: number; y: number; r: number }; ball: { x: number; y: number; r: number }; raid: { x: number; y: number }; boss: { x: number; y: number; w: number }; pack: { x: number; y: number } }
/** một vùng có đồ của màn hình, px CSS gốc trái trên */
export interface Area { key: 'corner' | 'tray' | 'top' | 'fly'; box: { x: number; y: number; w: number; h: number } }
export interface Gauges { clock: number; storm: number; raid: number; boss: number; shield: number; tools: readonly number[] }

function dialFallback() {
  const g = new THREE.Group();
  g.add(merged(cyl(0.14, 0.14, 0.04, mat(0xf4ead8, 0.4), 0, 0, 0, 40).rotateX(Math.PI / 2), mesh(new THREE.TorusGeometry(0.14, 0.016, 10, 48), mat(0xff8a3d, 0.35)),
    mesh(new THREE.SphereGeometry(0.028, 12, 10), mat(0xffc530, 0.3, { emissive: 0xffa000, emissiveIntensity: 0.6 }), 0, 0.14, 0.02), mesh(new THREE.TorusGeometry(0.018, 0.009, 8, 16, 4), mat(0xbfd4ff, 0.3), 0, -0.14, 0.03)));
  return g;
}
function ballFallback() { return cyl(0.1, 0.13, 0.06, mat(0x3b2f5c, 0.4), 0, -0.11, 0); }

/** ruột quả cầu: sương nhẹ, mây xoáy dày dần, chớp khi đang bão */
const sky = new THREE.ShaderMaterial({
  transparent: true, uniforms: { t: { value: 0 }, k: { value: 0 }, flash: { value: 0 } },
  vertexShader: 'varying vec3 p; varying vec3 n; void main() { p = position * 9.0; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float t, k, flash; varying vec3 p; varying vec3 n;
    void main() {
      float a = atan(p.z, p.x) + p.y * 1.6 + t * (0.3 + 2.2 * k);
      float c = 0.5 + 0.25 * sin(a * 3.0 + p.y * 4.0) + 0.25 * sin(a * 5.0 - p.y * 7.0 + t);
      float cloud = smoothstep(1.0 - k * 1.1, 1.3 - k * 0.8, c);
      vec3 col = mix(vec3(0.62, 0.82, 1.0), mix(vec3(0.55, 0.3, 0.72), vec3(0.2, 0.1, 0.32), k), cloud);
      col = mix(col, vec3(1.0, 0.97, 0.8), flash);
      float rim = pow(1.0 - abs(n.z), 2.0), spot = smoothstep(0.93, 0.99, dot(n, normalize(vec3(-0.45, 0.6, 0.66))));
      gl_FragColor = vec4(col + rim * 0.5 + spot, clamp(0.45 + cloud * 0.5 + rim + spot + flash, 0.0, 1.0));
    }`,
});

export function createOverlay() {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(0, 1, 1, 0, 1, 4000);
  camera.position.z = 2000;
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(-1, 2, 2);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x5a4890, 1.4));
  for (const l of scene.children) l.layers.enable(FLY);
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); return o; };

  // khay bốn ngăn
  const trayBase = new THREE.Group();
  trayBase.add(box(0.8, 0.05, 0.22, mat(0xf4ead8, 0.5)));
  for (let i = 0; i <= 4; i++) trayBase.add(box(0.018, 0.1, 0.22, mat(0xff8a3d, 0.4), -0.4 + i * 0.2, 0.03, 0));
  trayBase.add(box(0.8, 0.08, 0.02, mat(0x3b2f5c, 0.5), 0, 0.02, 0.11));
  const tray = add(prop('tray', merged(...trayBase.children)));
  const ghost = mat(0x8f86b0, 0.8, { transparent: true, opacity: 0.28, depthWrite: false });
  const tools = TOOL_K.map((k) => {
    const g = add(new THREE.Mesh(new THREE.BufferGeometry(), painted)), faded = add(new THREE.Mesh(g.geometry, ghost));
    itemGeometry(k, (geo) => { g.geometry.dispose(); g.geometry = faded.geometry = geo; });
    return { g, faded };
  });

  // đồng hồ ngày, vòng khiên
  const dial = add(prop('dial', dialFallback()));
  const handBase = new THREE.Group(); handBase.add(box(0.016, 0.11, 0.012, mat(0x241a3d), 0, 0.055, 0.05), mesh(new THREE.ConeGeometry(0.024, 0.04, 3), mat(0xff4f3d), 0, 0.12, 0.05));
  const hand = add(prop('dialHand', merged(...handBase.children)));
  const ringGeo = new THREE.TorusGeometry(1, 0.07, 8, 64), ring = add(mesh(ringGeo, mat(0x6fe6ff, 0.3, { emissive: 0x35c8ff, emissiveIntensity: 0.8 })));
  ring.rotation.z = Math.PI / 2;
  // quả cầu thời tiết
  const ball = add(prop('ball', ballFallback()));
  const glass = add(mesh(new THREE.SphereGeometry(0.11, 24, 18), sky));
  // đợt quái: cam đỏ sáng viền tối, đọc được cả trên trời đêm; mỗi lớp một lần vẽ
  const hot = mat(0xff5a2a), gold = mat(0xffe066), spike = new THREE.ConeGeometry(0.28, 0.7, 5);
  const head = (horns: boolean) => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.IcosahedronGeometry(0.72, 1), hot), mesh(spike, hot, 0, 0.85, 0), mesh(spike, hot, -0.7, 0.55, 0).rotateZ(0.9), mesh(spike, hot, 0.7, 0.55, 0).rotateZ(-0.9));
    for (const x of [-0.26, 0.26]) g.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), gold, x, 0.02, 0.66));
    // Mẹ Gai: thêm cặp sừng cong và vương miện
    if (horns) for (const x of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.22, 1.1, 6), gold, x * 0.66, 1, 0).rotateZ(-x * 0.55), mesh(new THREE.ConeGeometry(0.13, 0.45, 4), gold, x * 0.24, 1.3, 0.1));
    return bake(g);
  };
  const bright = new THREE.MeshBasicMaterial({ vertexColors: true }), rim = new THREE.MeshBasicMaterial({ color: 0x1b0a20 });
  const horde = (geo: THREE.BufferGeometry, n: number) => [rim, bright].map((m) => { const x = add(new THREE.InstancedMesh(geo, m, n)); x.frustumCulled = false; return x; });
  const foes = horde(head(false), RAID.max), queen = horde(head(true), 1), dummy = new THREE.Object3D();
  /** lớp viền to hơn và nằm sau */
  const stamp = (layers: THREE.InstancedMesh[], i: number, x: number, y: number, s: number) => layers.forEach((l, j) => { put(dummy, x, y, j ? s : s * 1.24); dummy.position.z = j ? 100 : 60; dummy.updateMatrix(); l.setMatrixAt(i, dummy.matrix); l.instanceMatrix.needsUpdate = true; });
  // thanh gai của Mẹ Gai: dài 1, co theo máu
  const boss = add(new THREE.Group()), back = cyl(0.5, 0.5, 1, mat(0x1b0a20, 0.8), 0, 0, -16).rotateZ(Math.PI / 2), fill = cyl(0.5, 0.5, 1, mat(0xff5a2a, 0.35, { emissive: 0xb02800 })).rotateZ(Math.PI / 2);
  const thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1, 4), mat(0x8f1f2b, 0.6, { flatShading: true }), 16);
  thorns.frustumCulled = false;
  boss.add(back, fill, thorns);
  // món đang bay vào ba lô
  const flights = Array.from({ length: 10 }, () => ({ k: -1, t: 1, g: null as THREE.Group | null }));
  let T = 0, W = 1, H = 1;
  const areas: Record<Area['key'], Area> = { corner: { key: 'corner', box: { x: 0, y: 0, w: 1, h: 1 } }, tray: { key: 'tray', box: { x: 0, y: 0, w: 1, h: 1 } }, top: { key: 'top', box: { x: 0, y: 0, w: 1, h: 1 } }, fly: { key: 'fly', box: { x: 0, y: 0, w: 1, h: 1 } } }, busy: Area[] = [];
  /** vùng này đang có đồ; cắt theo mép màn hình, làm tròn để cỡ đích vẽ không đổi từng khung */
  const show = (key: Area['key'], x0: number, y0: number, x1: number, y1: number) => { const b = areas[key].box; b.x = Math.max(0, Math.floor(x0)); b.y = Math.max(0, Math.floor(y0)); b.w = Math.min(W, Math.ceil(x1)) - b.x; b.h = Math.min(H, Math.ceil(y1)) - b.y; if (b.w > 0 && b.h > 0) busy.push(areas[key]); };
  const put = (o: THREE.Object3D, x: number, y: number, s: number) => { o.position.set(x, H - y, 0); o.scale.setScalar(s); };

  return {
    scene, camera,
    got(k: number, n: number) {
      for (let j = 0; j < Math.min(n, 4); j++) {
        const f = flights.find((f) => f.t >= 1) ?? flights[j];
        if (f.k !== k) { if (f.g) scene.remove(f.g); f.g = add(item(k)); f.k = k; }
        f.t = -j * 0.12;
      }
    },
    resize(w: number, h: number) { W = w; H = h; camera.right = w; camera.top = h; camera.updateProjectionMatrix(); },
    /** camera chỉ nhìn vùng này của màn hình */
    look({ key, box: b }: Area) { camera.setViewOffset(W, H, b.x, b.y, b.w, b.h); camera.layers.set(key === 'fly' ? FLY : 0); },
    /** hud = false thì chỉ còn món đang bay (ẩn hết khi mở bảng). Trả các vùng có đồ, dùng lại một mảng. */
    update(dt: number, s: Spots, v: Gauges, hud: boolean): readonly Area[] {
      T += dt; busy.length = 0;
      // trong tàu (clock < 0): không có ngày, thời tiết, khay đồ
      const ashore = hud && v.clock >= 0;
      const calm = still.matches, u = s.tray.w / 0.8;
      tray.visible = dial.visible = hand.visible = ball.visible = glass.visible = ashore;
      put(tray, s.tray.x, s.tray.y, u); tray.rotation.x = 0.75;
      tools.forEach(({ g, faded }, i) => {
        const n = v.tools[TOOL_K[i]] ?? 0, x = s.tray.x + (i - 1.5) * s.tray.w / 4;
        g.visible = ashore && n > 0; faded.visible = ashore && n <= 0;
        for (const o of [g, faded]) { put(o, x, s.tray.y - u * 0.04, u * 0.36); o.position.z = 200; o.rotation.set(0.4, calm ? 0.6 : 0.6 + Math.sin(T + i) * 0.25, 0); }
      });
      const d = s.dial.r / 0.155;
      put(dial, s.dial.x, s.dial.y, d); put(hand, s.dial.x, s.dial.y, d); hand.position.z = 60; hand.rotation.z = -v.clock * Math.PI * 2;
      ring.visible = ashore && v.shield >= 0;
      put(ring, s.dial.x, s.dial.y, s.dial.r * 1.17); ringGeo.setDrawRange(0, Math.ceil((Math.max(0, v.shield) / 100) * 64) * 8 * 6);
      const b = s.ball.r / 0.12;
      put(ball, s.ball.x, s.ball.y, b); ball.rotation.x = 0.25; put(glass, s.ball.x, s.ball.y - s.ball.r * 0.12, b); glass.position.z = 40;
      sky.uniforms.t.value = calm ? 0 : T; sky.uniforms.k.value = 0.08 + v.storm * 0.92;
      sky.uniforms.flash.value = !calm && v.storm >= 1 && T % 2.7 < 0.1 ? 0.85 : 0;
      if (ashore) {
        const { dial: a, ball: q, tray: t } = s;
        show('corner', Math.min(a.x - a.r * 1.35, q.x - q.r * 1.4), Math.min(a.y - a.r * 1.35, q.y - q.r * 1.4), a.x + a.r * 1.35, Math.max(a.y + a.r * 1.35, q.y + q.r * 1.6));
        show('tray', t.x - t.w * 0.6, t.y - t.w * 0.3, t.x + t.w * 0.6, H);
      }
      const n = hud ? Math.min(v.raid, RAID.max) : 0;
      for (const l of foes) { l.count = n; l.visible = n > 0; }
      for (let i = 0; i < n; i++) stamp(foes, i, s.raid.x + (i - (n - 1) / 2) * 44, s.raid.y + (calm ? 0 : Math.sin(T * 4 + i) * 2), 19);
      boss.visible = hud && v.boss >= 0;
      if (n || boss.visible) { const w = Math.max(RAID.max * 22, s.boss.w / 2) + 60; show('top', W / 2 - w, s.raid.y - 50, W / 2 + w, s.boss.y + 60); }
      for (const l of queen) l.visible = boss.visible;
      if (boss.visible) {
        boss.position.set(s.boss.x, H - s.boss.y, 0);
        back.scale.set(30, s.boss.w, 30);
        const k = Math.max(0.001, v.boss);
        fill.scale.set(32, s.boss.w * k, 32); fill.position.x = -(1 - k) * s.boss.w / 2;
        thorns.count = Math.floor(k * 16);
        for (let i = 0; i < thorns.count; i++) {
          dummy.position.set(((i + 0.5) / 16 - 0.5) * s.boss.w, i % 2 ? 22 : -22, 0); dummy.scale.set(18, i % 2 ? 18 : -18, 18); dummy.updateMatrix();
          thorns.setMatrixAt(i, dummy.matrix);
        }
        thorns.instanceMatrix.needsUpdate = true;
        stamp(queen, 0, s.boss.x - s.boss.w / 2 - 22, s.boss.y + 6, 27);
      }
      let flying = false;
      for (const f of flights) {
        if (!f.g) continue;
        f.g.visible = false;
        if (f.t >= 1) continue;
        f.t += dt * 1.5;
        if (f.t <= 0 || f.t >= 1) continue;
        const k = calm ? 1 : f.t * f.t * (3 - 2 * f.t), x0 = W / 2, y0 = H * 0.55;
        f.g.visible = flying = true; f.g.traverse((o) => o.layers.set(FLY));
        put(f.g, x0 + (s.pack.x - x0) * k, y0 + (s.pack.y - y0) * k - Math.sin(k * Math.PI) * H * 0.16, 150 * (1 - k * 0.6));
        f.g.position.z = 400; f.g.rotation.set(0.5, f.t * 5, 0);
      }
      if (flying) show('fly', 0, H * 0.55 - H * 0.2, W / 2 + 90, H);
      return busy;
    },
  };
}
