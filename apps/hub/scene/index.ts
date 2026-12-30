// Cảnh biển của sảnh game: mỗi game một hòn đảo bấm vào được. Hợp đồng ở ../contracts.ts.
import * as THREE from 'three';
import { createPipeline, type Preset } from '@hub/core/render/pipeline.ts';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { clamp, damp, rng, smooth } from '@hub/core/math.ts';
import { createEnvMap, vivid, type EnvMap, type SkyLight } from '@hub/core/render/env.ts';
import type { CreateSea, Isle, IsleBuilder, SeaView } from '../contracts.ts';
import { TALL, WIDE } from './layout.ts';
import { MAX_ISLES, MAX_LAMPS, SUN, buildSea } from './sea.ts';
import { CLOUD } from '@hub/core/render/shadow.ts';
import type { Lamp } from '@hub/core/render/post.ts';
import { fallback } from './fallback.ts';

const builders = import.meta.glob<{ isle: IsleBuilder }>('../../../games/*/hub/isle.ts');
type Q = 'high' | 'low';
const PRESETS: Record<Q, Preset> = { high: { dpr: 1.25, ao: 4, bloom: true, msaa: 4, air: true, mirror: true }, low: { dpr: 1, grow: 1, ao: 0, bloom: false, msaa: 2 } };
// bầu trời làm ánh sáng môi trường [chiều, đêm]: cho mép bo bắt sáng và khối có hướng
const SKIES: (SkyLight & { power: number })[] = [
  { sky: 0x9e99ff, horizon: 0xffc7a4, ground: 0x4fa8b0, sunColor: 0xffc48a, sunDir: SUN.toArray(), power: 0.45 },
  { sky: 0x3a3488, horizon: 0x6a58a8, ground: 0x1d4a70, sunColor: 0x8ea0e0, sunDir: SUN.toArray(), power: 0.5 },
];
const EYE = new THREE.Vector3(0, 34, 70), PITCH = 0.245, FOV = 40;
/** bán kính nằm ngang của một vật quanh gốc của nó, chừa một phần mười cho sóng xô lệch ảnh soi */
const reach = (m: THREE.Mesh) => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const { min, max } = m.geometry.boundingBox!; return Math.max(-min.x, max.x, -min.z, max.z) * 1.1; };

/** thế đứng của đảo lúc chụp bản đồ bóng và bây giờ */
interface ShadeUniforms { uShot: { value: THREE.Vector3 }; uNow: { value: THREE.Vector3 }; uShrink: { value: number } }

interface Node {
  id: string; isle: Isle; mat: THREE.MeshStandardMaterial;
  home: THREE.Vector3; scale: number; shade: ShadeUniforms; shotScale: number; lift: number; vel: number; dim: number;
}

export const createSea: CreateSea = async (canvas, ids) => {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('Máy không có WebGL2');
  const list = ids.slice(0, MAX_ISLES);
  const [hub, ...made] = await Promise.all([
    loadGltf('/models/hub/hub.glb'),
    ...list.map(async (id) => (await builders[`../../../games/${id}/hub/isle.ts`]?.())?.isle ?? fallback),
  ]);
  const geos = new Map<string, THREE.BufferGeometry>();
  hub.scene.updateMatrixWorld(true);
  hub.scene.traverse((o) => { if (o instanceof THREE.Mesh) geos.set(o.name, unquantize(o.geometry, o.matrixWorld)); });

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 2000);
  const sea = buildSea();
  const sun = new THREE.DirectionalLight(0xffe0b0, 2.6), hemi = new THREE.HemisphereLight(0xbcd4ff, 0x9a6a50, 1.5);
  // viền sáng hắt từ sau lưng đảo, tách khối khỏi nền biển
  const rim = new THREE.DirectionalLight(0xffa06a, 1.1); rim.position.set(0.7, 0.32, -0.65);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  scene.add(sea.sky, sea.water, sea.clouds, sea.rocks, sun, sun.target, hemi, rim);

  const nodes: Node[] = list.map((id, i) => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    // đảo nhô lên, phóng to: tra bóng theo thế đứng lúc chụp nên không phải vẽ lại bản đồ bóng (đỡ 80 nghìn tam giác)
    const shade: ShadeUniforms = { uShot: { value: new THREE.Vector3() }, uNow: { value: new THREE.Vector3() }, uShrink: { value: 1 } };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shade);
      s.vertexShader = `uniform vec3 uShot, uNow; uniform float uShrink;\n${s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nworldPosition.xyz = (worldPosition.xyz - uNow) * uShrink + uShot;')}`;
    };
    vivid(mat, 1.27);
    const isle = made[i]({ solid: mat, rand: rng(101 + i * 17), prop: (name) => {
      const g = geos.get(name);
      if (!g) throw new Error(`hub.glb không có model ${name}`);
      return g.clone();
    } });
    isle.group.traverse((o) => { if (o instanceof THREE.Mesh && o.material === mat) { o.receiveShadow = true; o.castShadow = !o.userData.moving; } });
    scene.add(isle.group);
    return { id, isle, mat, shade, shotScale: 1, home: new THREE.Vector3(), scale: 1, lift: 0, vel: 0, dim: 1 };
  });

  // đèn của đảo (`group.userData.lamps` ở isle.ts, toạ độ của đảo): quầng trong không khí và vệt trên nước
  type Spot = readonly [x: number, y: number, z: number, hex: number, power: number];
  const spots = nodes.flatMap((n) => ((n.isle.group.userData.lamps ?? []) as Spot[]).map((at) => ({ n, at, color: new THREE.Color(at[3]) })));
  const lamps: Lamp[] = spots.map((s) => ({ position: new THREE.Vector3(), color: s.color, intensity: 0, distance: 10 }));
  const mist = { base: -0.3, height: 4, density: 0, color: new THREE.Color(0x5a5c9c), size: 9 };

  // thuyền nhỏ đi vòng giữa các đảo
  const boat = new THREE.Mesh(geos.get('sailboat')!.clone(), vivid(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })));
  boat.castShadow = false; scene.add(boat);

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const size = () => [canvas.clientWidth || 1, canvas.clientHeight || 1] as const;
  const pipe = createPipeline({
    canvas, scene, camera, presets: PRESETS, level: 'high' as Q, size, cssSize: true,
    ao: { color: 0x2a1f55, radius: 1.8, power: 1.5, thickness: 1, reach: 6, bounce: 1.2, edge: 0.6, water: 1.4 },
    air: { lamps: 0.2, extra: lamps, mist },
    bloom: { intensity: 0.7, threshold: 0.95, smoothing: 0.1, radius: 0.6 },
    grade: { glsl: 'void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) { float a = (i.r + i.g + i.b) / 3.; o = vec4(i.rgb + (i.rgb - a) * .136, i.a); }' },
    adapt: { minScale: 0.6, hold: 3, levels: ['low', 'high'] },
    restored: () => { dirty = true; },
    failed: () => view.onLost?.(),
  });
  const { renderer } = pipe;
  renderer.shadowMap.autoUpdate = false;
  pipe.setQuality('high');

  // dựng khi cần lần đầu rồi giữ lại: đổi ngày đêm qua lại không sinh thêm texture
  const envs: EnvMap[] = [];
  const skyLight = () => {
    const k = night < 0.5 ? 0 : 1;
    scene.environment = (envs[k] ??= createEnvMap(renderer, SKIES[k])).texture;
    // tắt dần về 0 đúng lúc tráo bản đồ trời nên không thấy giật
    scene.environmentIntensity = SKIES[k].power * Math.abs(1 - night * 2);
  };

  const anchors = new Map(list.map((id) => [id, { x: 0, y: 0 }]));
  const v = new THREE.Vector3(), look = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3(), aim = new THREE.Vector3();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sphere = new THREE.Sphere();
  const dayC = { sun: new THREE.Color(0xffc488), sky: new THREE.Color(0xb4c8ff), ground: new THREE.Color(0xa8735a) };
  const nightC = { sun: new THREE.Color(0xa9bcff), sky: new THREE.Color(0x8896e0), ground: new THREE.Color(0x4a3a66) };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  // vào trang ở chế độ tối thì dựng đêm ngay từ khung đầu, khỏi chớp từ chiều sang
  let width = 1, height = 1, night = matchMedia('(prefers-color-scheme: dark)').matches ? 1 : 0, nightTo = night, focused: string | null = null, hovered: string | null = null;
  let target: Node | null = null;
  let entering: { node: Node; t: number; done: () => void } | null = null;
  let t = 0, last = 0, raf = 0, dirty = true, onScreen = true, dead = false, slow = 0;

  /** điểm trên mặt nước dưới toạ độ màn hình (0..1) của camera đứng yên */
  const onWater = (u: number, w: number, out: THREE.Vector3) => {
    out.set(u * 2 - 1, 1 - w * 2, 0.5).unproject(camera).sub(camera.position);
    return out.multiplyScalar(-camera.position.y / out.y).add(camera.position);
  };
  const rest = () => { camera.position.copy(EYE); camera.rotation.set(-PITCH, 0, 0); camera.updateMatrixWorld(); };
  const layout = () => {
    [width, height] = size();
    const aspect = width / height, tall = aspect < 0.9;
    pipe.resize();
    rest();
    const slots = (tall ? TALL : WIDE)[Math.max(0, nodes.length - 1)];
    let span = 1;
    nodes.forEach((n, i) => {
      const [u, w, r] = slots[i];
      onWater(u, w, n.home);
      const depth = v.copy(n.home).sub(EYE).dot(dir.set(0, -Math.sin(PITCH), -Math.cos(PITCH)));
      const half = Math.tan((FOV * Math.PI) / 360) * depth * aspect;
      n.scale = (r * 2 * half * (tall ? 1 : Math.min(1.08, 1.6 / aspect))) / 10;
      n.isle.group.scale.setScalar(n.scale);
      n.isle.group.position.copy(n.home);
      span = Math.max(span, Math.hypot(n.home.x, n.home.z) + n.scale * 12);
    });
    const c = sun.shadow.camera;
    c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = span * 4; c.updateProjectionMatrix();
    sun.position.copy(SUN).multiplyScalar(span * 2);
    // mỏm đá lấp chỗ trống, tránh góc tiêu đề
    const spots = tall ? [[0.06, 0.37, 1], [0.95, 0.62, 0.8], [0.06, 0.73, 0.7], [0.94, 0.35, 0.6], [0.5, 0.98, 0.7]] : [[0.07, 0.6, 1], [0.97, 0.56, 0.9], [0.09, 0.93, 1.1], [0.52, 0.31, 1], [0.98, 0.95, 0.9]];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    spots.forEach(([u, w, k], i) => {
      onWater(u, w, v);
      const near = nodes.some((n) => n.home.distanceTo(v) < n.scale * 13);
      const size = near ? 0 : k * v.distanceTo(EYE) * 0.017;
      rocksAt[i] = (rocksAt[i] ?? new THREE.Vector4()).set(v.x, v.y, v.z, size * 2);
      sea.rocks.setMatrixAt(i, m.compose(v, q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, i * 2.1), s.setScalar(size)));
      sea.u.uSolid.value[MAX_ISLES + i].set(v.x, v.z, size * reach(sea.rocks), size * sea.rocks.geometry.boundingBox!.max.y);
    });
    sea.rocks.instanceMatrix.needsUpdate = true;
    planRoute(tall);
    dirty = renderer.shadowMap.needsUpdate = true;
  };

  // đường thuyền: vòng elip rộng nhất (theo màn hình) mà mọi điểm đều ở chỗ trống
  const route = Array.from({ length: 72 }, () => new THREE.Vector3());
  const rocksAt: THREE.Vector4[] = [];
  const planRoute = (tall: boolean) => {
    const full = (tall ? 0.7 : 1) * (nodes.length > 2 ? 0.75 : 1.05);
    // hộp trên màn hình của từng đảo, gồm cả bảng tên phía trên
    const boxes = nodes.map((n) => {
      v.copy(n.home).project(camera);
      const x = (v.x + 1) / 2;
      v.copy(n.home); v.y += n.scale * (n.isle.top + 1.5); v.project(camera);
      const top = (1 - v.y) / 2 - 70 / height;
      v.copy(n.home); v.x += n.scale * 11; v.project(camera);
      const half = Math.max((v.x + 1) / 2 - x, 110 / width);
      v.copy(n.home); v.z += n.scale * 11; v.project(camera);
      return { x, half, top, bottom: (1 - v.y) / 2 };
    });
    const p = new THREE.Vector3();
    let len = 0;
    const clear = (u: number, w: number) => {
      if (u < 0.05 || u > 0.95 || w > 0.97 || w < (tall ? 0.36 : 0.3) || (!tall && u < 0.46 && w < 0.52)) return false;
      onWater(u, w, p);
      // cách vành bọt ngoài cùng (13 lần scale, kể cả lúc đảo nhô to) ít nhất một thân thuyền
      for (const n of nodes) if (Math.hypot(p.x - n.home.x, p.z - n.home.z) < n.scale * 13 + len * 1.5) return false;
      for (const r of rocksAt) if (Math.hypot(p.x - r.x, p.z - r.z) < r.w + len * 0.5) return false;
      const d = p.distanceTo(EYE), px = (len / 2 / (2 * d * Math.tan((FOV * Math.PI) / 360))) * (height / width);
      return boxes.every((b) => Math.abs(u - b.x) > b.half + px || w < b.top || w - (len * 0.9) / d > b.bottom);
    };
    let best = 0, cu = 0, cw = 0, ru = 0, rw = 0;
    // chỗ chật (không có vòng nào đủ rộng để đi) thì thử lại với thuyền nhỏ hơn
    for (const k of [1, 0.75, 0.55]) {
    if (ru + rw > 0.03) break;
    best = 0; len = 7 * full * k; boat.scale.setScalar(full * k);
    for (let u = 0.1; u <= 0.9; u += 0.04) for (let w = 0.34; w <= 0.93; w += 0.03) for (const a of [0, 0.02, 0.05, 0.09, 0.14, 0.2, 0.28]) for (const b of [0, 0.015, 0.03, 0.06, 0.1, 0.15]) {
      // ưu tiên vòng dài, và ở gần người xem hơn là tít ngoài xa
      const score = 0.01 + a + b * 1.5 + w * 0.05;
      if (score <= best) continue;
      let ok = true;
      for (let k = 0; ok && k < 24; k++) ok = clear(u + Math.cos((k / 24) * 6.2832) * a, w + Math.sin((k / 24) * 6.2832) * b);
      if (ok) { best = score; cu = u; cw = w; ru = a; rw = b; }
    }
    }
    boat.visible = best > 0;
    route.forEach((q, k) => onWater(cu + Math.cos((k / route.length) * 6.2832) * ru, cw + Math.sin((k / route.length) * 6.2832) * rw, q));
  };
  /** vị trí và hướng thuyền theo thời gian; vòng quá nhỏ thì coi như neo tại chỗ */
  const placeBoat = () => {
    const n = route.length, k = ((t * 0.055 + 1.75) / 6.2832) * n, i = Math.floor(k) % n, a = route[i], b = route[(i + 1) % n];
    boat.position.lerpVectors(a, b, k - Math.floor(k));
    const dx = b.x - a.x, dz = b.z - a.z;
    boat.rotation.y = dx * dx + dz * dz > 0.01 ? Math.atan2(dx, dz) : 1.9;
  };

  const frame = (dt: number) => {
    const snap = still.matches;
    night = snap ? nightTo : night + (nightTo - night) * damp(2.2, dt);
    if (Math.abs(night - nightTo) < 0.004) night = nightTo;
    sea.u.uNight.value = night; sea.u.uT.value = t;
    skyLight();
    sun.color.lerpColors(dayC.sun, nightC.sun, night); sun.intensity = 3.05 - night * 1.6;
    rim.color.set(0xffa06a).lerp(nightC.sun, night); rim.intensity = 1.1 - night * 0.4;
    const high = pipe.level === 'high';
    sea.u.uLow.value = high ? 0 : 1; sun.shadow.radius = high ? 6 : 2;
    CLOUD.w = high ? 0.3 * (1 - night) : 0; CLOUD.z = 1 / 26;
    mist.density = 0.018 * night;
    hemi.color.lerpColors(dayC.sky, nightC.sky, night); hemi.groundColor.lerpColors(dayC.ground, nightC.ground, night); hemi.intensity = 1.2 + night * 0.65;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i], on = n.id === focused, goal = on ? 1 : 0, dim = focused && !on ? 0.62 : 1;
      // lò xo thiếu giảm chấn: nhô lên có nảy
      if (snap) { n.lift = goal; n.vel = 0; n.dim = dim; }
      else { n.vel += ((goal - n.lift) * 130 - n.vel * 11) * dt; n.lift += n.vel * dt; n.dim += (dim - n.dim) * damp(8, dt); }
      const bob = snap ? 0 : Math.sin(t * 0.9 + i * 2) * 0.08;
      n.isle.group.position.y = n.lift * n.scale * 1.3 + bob * n.scale;
      n.isle.group.scale.setScalar(n.scale * (1 + n.lift * 0.055));
      n.mat.color.setScalar(n.dim);
      n.isle.group.userData.watched = on;
      // khung sắp chụp lại bóng thì ghi thế đứng này làm mốc
      if (renderer.shadowMap.needsUpdate) { n.shade.uShot.value.copy(n.isle.group.position); n.shotScale = n.isle.group.scale.x; }
      n.shade.uNow.value.copy(n.isle.group.position);
      n.shade.uShrink.value = n.shotScale / n.isle.group.scale.x;
      n.isle.update?.(dt, t, night);
      sea.u.uIsle.value[i].set(n.home.x, n.home.z, n.scale * 9.2);
      sea.u.uSolid.value[i].set(n.home.x, n.home.z, n.scale * 10.5, n.isle.group.position.y + n.isle.group.scale.y * n.isle.top * 1.1);
    }
    spots.forEach(({ n, at, color }, i) => {
      const l = lamps[i], flicker = 1 + 0.12 * Math.sin(t * 9 + i * 2.3);
      l.position.set(at[0], at[1], at[2]).multiplyScalar(n.isle.group.scale.x).add(n.isle.group.position);
      l.intensity = at[4] * night * flicker * n.dim;
      if (i >= MAX_LAMPS) return;
      sea.u.uLampP.value[i].copy(l.position); sea.u.uLampC.value[i].set(color.r, color.g, color.b).multiplyScalar(l.intensity * 0.55);
    });
    placeBoat(); boat.position.y = -0.25 + Math.sin(t * 1.4) * 0.12;
    boat.rotation.z = Math.sin(t * 1.1) * 0.05;
    sea.u.uSolid.value[MAX_ISLES + 5].set(boat.position.x, boat.position.z, boat.visible ? boat.scale.x * reach(boat) : 0, boat.scale.x * boat.geometry.boundingBox!.max.y);
    sea.drift(t);

    // camera: thị sai theo chuột, nghiêng về đảo đang trỏ, lao vào khi bấm
    mouse.sx += (mouse.x - mouse.sx) * damp(3, dt); mouse.sy += (mouse.y - mouse.sy) * damp(3, dt);
    const f = target;
    aim.set(0, 0, 0);
    if (f && !snap) aim.set(f.home.x * 0.09, 0, f.home.z * 0.06);
    look.lerp(aim, snap ? 1 : damp(3.5, dt));
    eye.copy(EYE).add(look);
    if (!snap) { eye.x += mouse.sx * 1.6; eye.y -= mouse.sy * 0.9; }
    camera.position.copy(eye); camera.rotation.set(-PITCH + mouse.sy * 0.006, mouse.sx * 0.012, 0);
    if (entering) {
      entering.t += dt / 0.7;
      const n = entering.node, k = smooth(0, 1, clamp(entering.t, 0, 1)) ** 1.5;
      v.copy(n.home); v.y += n.scale * 4;
      dir.copy(v).add(aim.set(0, n.scale * 7, n.scale * 17));
      camera.position.lerp(dir, k);
      ray.ray.direction.copy(v).sub(camera.position);
      const want = Math.atan2(ray.ray.direction.y, Math.hypot(ray.ray.direction.x, ray.ray.direction.z)), yaw = Math.atan2(-ray.ray.direction.x, -ray.ray.direction.z);
      camera.rotation.set(camera.rotation.x + (want - camera.rotation.x) * k, camera.rotation.y + (yaw - camera.rotation.y) * k, 0, 'YXZ');
      if (entering.t >= 1) { const { done } = entering; entering = null; done(); }
    }
    camera.updateMatrixWorld();

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i], a = anchors.get(n.id)!;
      v.copy(n.isle.group.position); v.y += n.isle.top * n.isle.group.scale.y; v.project(camera);
      a.x = (v.x * 0.5 + 0.5) * width; a.y = (0.5 - v.y * 0.5) * height;
    }
    pipe.render(dt);
    view.onFrame?.();
  };

  const running = () => !dead && onScreen && !document.hidden;
  const loop = (now: number) => {
    raf = 0;
    if (!running()) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (still.matches) {
      // đứng yên: chỉ vẽ khi có gì đổi (bấm vào đảo thì xong ngay)
      if (dirty) { dirty = false; frame(0); frame(0); }
    } else {
      t += dt; frame(dt);
      pipe.adapt();
      // đã hạ độ phân giải hết mức mà vẫn chậm thì bỏ bloom, MSAA
      slow = pipe.level === 'high' && (pipe.scale < 0.7 || pipe.stuck) && dt > 0.022 ? slow + dt : 0;
      if (slow > 4) { pipe.setQuality('low'); dirty = true; }
    }
    raf = requestAnimationFrame(loop);
  };
  const wake = () => { last = 0; dirty = true; if (!raf && running()) raf = requestAnimationFrame(loop); };

  const pick = (e: PointerEvent | MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    let best: string | null = null, near = Infinity;
    for (const n of nodes) {
      sphere.center.copy(n.isle.group.position); sphere.center.y += n.scale * 2.5; sphere.radius = n.scale * 8.5;
      if (!ray.ray.intersectSphere(sphere, v)) continue;
      const d = v.distanceTo(camera.position);
      if (d < near) { near = d; best = n.id; }
    }
    return best;
  };
  const hover = (id: string | null) => {
    if (id === hovered) return;
    hovered = id; canvas.style.cursor = id ? 'pointer' : '';
    view.onHover?.(id);
  };
  const off = new AbortController(), opt = { signal: off.signal };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; } }, opt);
  canvas.addEventListener('pointermove', (e) => hover(pick(e)), opt);
  canvas.addEventListener('pointerleave', () => hover(null), opt);
  canvas.addEventListener('click', (e) => { const id = pick(e); if (id) view.onPick?.(id); }, opt);
  document.addEventListener('visibilitychange', wake, opt);
  still.addEventListener('change', wake, opt);
  const seen = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; wake(); });
  const sized = new ResizeObserver(() => { layout(); wake(); });

  const view: SeaView = {
    anchors, onFrame: null, onHover: null, onPick: null, onLost: null,
    focus(id) { if (id !== focused) { focused = id; target = nodes.find((n) => n.id === id) ?? null; wake(); } },
    enter(id) {
      const node = nodes.find((n) => n.id === id);
      if (!node || still.matches || !running()) return Promise.resolve();
      return new Promise((done) => { entering = { node, t: 0, done }; wake(); });
    },
    night(on) { nightTo = on ? 1 : 0; wake(); },
    dispose() {
      dead = true; off.abort(); seen.disconnect(); sized.disconnect(); cancelAnimationFrame(raf);
      // model trong cache của loadGltf dùng chung nên để lại; phần còn lại là của riêng cảnh này
      scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); } });
      for (const g of geos.values()) g.dispose();
      sun.shadow.map?.dispose();
      for (const e of envs) e?.dispose();
      entering?.done(); // trang đang chờ camera bay xong để sang game
      pipe.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };

  layout();
  frame(0); // đặt đảo, thuyền, camera vào chỗ
  await pipe.settle(); // trang còn đang hiện ảnh tĩnh: chờ đủ shader rồi mới đưa cảnh ra
  if (still.matches) frame(0); // khung hai mới có ảnh phản chiếu
  seen.observe(canvas); sized.observe(canvas);
  return view;
};

/** meshopt lượng tử hoá toạ độ thành số nguyên: trả về số thực theo mét để đảo biến đổi và gộp thoải mái */
function unquantize(src: THREE.BufferGeometry, m: THREE.Matrix4) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const a = src.getAttribute(name), out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); }
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  g.setIndex(src.index);
  g.applyMatrix4(m);
  return g; // giữ pháp tuyến đã làm mềm của model
}
