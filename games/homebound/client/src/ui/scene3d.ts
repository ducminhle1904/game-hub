// Vật 3D của giao diện: ba lô (cũng là đồng hồ máu, oxy, pin), kim la bàn, cáp khiêng đôi, và gọi các cảnh khác.
// Vẽ bằng renderer của cảnh chính vào đích riêng có depth (canvas của game không có depth, vẽ thẳng là mặt sau đè mặt trước), rồi dán lên màn hình và trả lại đúng trạng thái.
// Mỗi vật một đích vừa khít ô của nó: một đích chung cỡ màn hình từng tốn 320 MB và 1,5 ms mỗi khung cho toàn chỗ trống.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { damp, wrap } from '@hub/core/math.ts';
import { createEnvMap } from '@hub/core/render/env.ts';
import { Stream } from '@hub/core/render/stream.ts';
import { loadModels, mat, merged, mesh } from './models.ts';
import { createOverlay, type Gauges, type Spots } from './overlay.ts';
import { bagScene, benchScene, medalScene } from './panels3d.ts';

/** chỗ vẽ, px CSS tính từ góc trái trên */
export interface Box { x: number; y: number; w: number; h: number }
const LIQUIDS = [['packHp', 0xff5a4f], ['packO2', 0x22d9c5], ['packEn', 0xffc530]] as const;
const LOW = 0.25, MODELS = '/models/homebound';
const still = matchMedia('(prefers-reduced-motion: reduce)');

function studio(fov: number) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 30);
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4), rim = new THREE.DirectionalLight(0xa99bff, 2.2);
  key.position.set(-2, 3, 3); rim.position.set(3, 1.5, -2.5);
  scene.add(key, rim, new THREE.HemisphereLight(0xffe9d6, 0x3a2a63, 0.7));
  return { scene, camera };
}

/** Khối thay thế cùng tên node, dùng khi camp.glb chưa có. Mặt ba ống hướng -Z, gốc ở giữa mặt áp lưng. */
function blockPack(): THREE.Group {
  const g = new THREE.Group(), shell = mat(0xf4ead8, 0.45), dark = mat(0x3b2f5c, 0.6), orange = mat(0xff8a3d, 0.4);
  g.add(mesh(new THREE.BoxGeometry(0.52, 0.62, 0.18), shell, 0, 0, -0.09));
  for (const y of [-0.29, 0.29]) g.add(mesh(new THREE.BoxGeometry(0.54, 0.07, 0.24), orange, 0, y, -0.12));
  for (const x of [-0.24, 0.24]) g.add(mesh(new THREE.BoxGeometry(0.05, 0.5, 0.21), dark, x, 0, -0.1));
  const sym = [heart(), new THREE.TorusGeometry(0.02, 0.008, 6, 14), bolt()];
  LIQUIDS.forEach(([name], i) => {
    const x = (1 - i) * 0.145, col = mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.36, 16).translate(0, 0.18, 0), mat(0xffffff), x, -0.19, -0.215);
    col.name = name; g.add(col);
    g.add(mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.045, 16), dark, x, -0.21, -0.215), mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.07, 16), dark, x, 0.21, -0.215));
    // dấu nổi: tim, bong bóng, tia sét; người mù màu nhận ra ống nào
    const s = mesh(sym[i], shell, x, 0.212, -0.285); s.rotation.y = Math.PI; g.add(s);
  });
  return g;
}
function shape(p: [number, number][]) { return new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.012, bevelEnabled: false }); }
function heart() { return shape([[0, -0.03], [0.032, 0.002], [0.028, 0.022], [0.012, 0.026], [0, 0.012], [-0.012, 0.026], [-0.028, 0.022], [-0.032, 0.002]]); }
function bolt() { return shape([[0.006, 0.034], [-0.022, -0.004], [-0.002, -0.004], [-0.008, -0.034], [0.022, 0.006], [0.002, 0.006]]); }

/** vỏ kính: gần như trong, sáng ở mép và hai vệt dọc */
const glassSkin = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 n; varying vec3 v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = -p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec3 n; varying vec3 v;
    void main() {
      vec3 N = normalize(n), V = normalize(v);
      float rim = pow(1.0 - abs(dot(N, V)), 2.0), side = dot(N, normalize(cross(vec3(0.0, 1.0, 0.0), V)));
      float streak = smoothstep(0.17, 0.0, abs(side + 0.52)) * 0.75 + smoothstep(0.07, 0.0, abs(side - 0.66)) * 0.45;
      gl_FragColor = vec4(0.86, 0.93, 1.0, clamp(0.07 + rim * 0.85 + streak, 0.0, 0.92));
    }`,
});
/** lòng ống tối phía sau chất lỏng */
const hollow = new THREE.MeshBasicMaterial({ color: 0x120b26, side: THREE.BackSide });

interface Tube { node: THREE.Object3D; full: number; lean: number; mat: THREE.MeshStandardMaterial; r: number; x: number; y: number; z: number; h: number; level: number; shown: number; tilt: number; vel: number }

class Pack {
  readonly stage = studio(26.5);
  private readonly root = new THREE.Group();
  private tubes: Tube[] = [];
  private bubbles!: THREE.InstancedMesh;
  private tops!: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private t = 0;
  private readonly want = [1, 1, 1];
  constructor() {
    this.stage.camera.position.set(0.62, 0.3, -1.75); this.stage.camera.lookAt(0, 0, -0.1);
    this.stage.scene.add(this.root, new THREE.HemisphereLight(0xffffff, 0x8a72c8, 0.9));
    this.set(blockPack());
    const bm = mat(0xffffff, 0.2, { emissive: 0x9ff5ea, emissiveIntensity: 0.8 });
    this.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 8, 6), bm, 7);
    this.bubbles.visible = false; this.bubbles.frustumCulled = false; this.stage.scene.add(this.bubbles);
    loadGltf(`${MODELS}/camp.glb`).then((g) => {
      const n = g.scene.getObjectByName('pack');
      if (!n) return;
      const m = n.clone(true); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
      this.set(m);
    }).catch(() => { /* chưa có model: giữ khối thay thế */ });
  }
  private set(model: THREE.Object3D) {
    this.root.clear(); this.root.add(model); model.updateMatrixWorld(true);
    this.tubes = [];
    const insides: THREE.BufferGeometry[] = [], skins: THREE.BufferGeometry[] = [];
    this.tops = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.018, 20), new THREE.MeshBasicMaterial(), 3);
    this.tops.frustumCulled = false; model.add(this.tops);
    for (const [name, color] of LIQUIDS) {
      const node = model.getObjectByName(name) as THREE.Mesh | undefined;
      if (!node?.geometry) continue;
      const m = mat(color, 0.25, { emissive: color, emissiveIntensity: 0.35 });
      node.material = m;
      node.geometry.computeBoundingBox();
      const bb = node.geometry.boundingBox!, r = (bb.max.x - bb.min.x) / 2;
      const full = (bb.max.y - bb.min.y) * node.scale.y, tall = full + 0.03, mid = node.position.y + bb.min.y * node.scale.y + full / 2;
      insides.push(new THREE.CylinderGeometry(r * 1.24, r * 1.24, tall, 20, 1, true).translate(node.position.x, mid, node.position.z));
      skins.push(new THREE.CylinderGeometry(r * 1.3, r * 1.3, tall, 24, 1, true).translate(node.position.x, mid, node.position.z));
      this.tops.setColorAt(this.tubes.length, new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55));
      const p = node.position;
      this.tubes.push({ node, full: node.scale.y, lean: node.rotation.z, mat: m, r: r * 1.02, x: p.x, y: p.y, z: p.z, h: bb.max.y * node.scale.y, level: 1, shown: 1, tilt: 0, vel: 0 });
    }
    if (skins.length) {
      const skin = new THREE.Mesh(mergeGeometries(skins), glassSkin); skin.renderOrder = 2;
      model.add(new THREE.Mesh(mergeGeometries(insides), hollow), skin);
    }
    // vỏ kính riêng ở trên thay cho vỏ của model
    const shell = model.getObjectByName('packGlass'); if (shell) shell.visible = false;
  }
  levels(hp: number, o2: number, en: number) { this.want[0] = hp / 100; this.want[1] = o2 / 100; this.want[2] = en / 100; }
  update(dt: number, inCamp: boolean, mouse: number) {
    this.t += dt;
    const calm = still.matches;
    let low = false;
    for (let i = 0; i < this.tubes.length; i++) {
      const u = this.tubes[i], before = u.shown;
      u.level = this.want[i];
      u.shown = u.shown + (u.level - u.shown) * damp(8, dt);
      // lò xo nghiêng mặt chất lỏng: mức đổi hay quay chuột thì sóng sánh
      u.vel += ((u.shown - before) * 14 * (i - 1 || 1) + (calm ? 0 : mouse * 0.00025) - u.tilt * 60 - u.vel * 5) * dt * (calm ? 0.2 : 1);
      u.tilt += u.vel * dt * 6;
      const tilt = Math.max(-0.22, Math.min(0.22, u.tilt)), k = Math.max(0.02, u.shown), warn = u.level < LOW;
      low ||= warn;
      const beat = warn ? Math.max(0, Math.sin(this.t * 7)) : 0;
      u.node.scale.y = u.full * k; u.node.scale.x = u.node.scale.z = 1 + beat * 0.12;
      u.node.rotation.z = u.lean + tilt * 0.12;
      u.mat.emissiveIntensity = 0.35 + beat * 1.1;
      this.o.position.set(u.x, u.y + u.h * k, u.z); this.o.rotation.set(Math.sin(this.t * 2.3 + i) * (calm ? 0 : 0.05), 0, tilt); this.o.scale.set(u.r, 1, u.r); this.o.updateMatrix();
      this.tops.setMatrixAt(i, this.o.matrix); this.tops.instanceMatrix.needsUpdate = true;
    }
    const o2 = this.tubes[1], fizz = inCamp && !!o2 && o2.level < 0.995 && !calm;
    this.bubbles.visible = fizz;
    for (let i = 0; fizz && i < 7; i++) {
      const k = (this.t * 0.9 + i / 7) % 1;
      // sát mặt kính phía người xem
      this.o.position.set(o2.x + Math.sin(i * 7 + this.t * 4) * 0.018, o2.y + k * o2.h * o2.shown, o2.z - 0.055); this.o.rotation.set(0, 0, 0); this.o.scale.setScalar(1); this.o.updateMatrix();
      this.bubbles.setMatrixAt(i, this.o.matrix); this.bubbles.instanceMatrix.needsUpdate = true;
    }
    this.root.position.x = low && !calm ? Math.sin(this.t * 38) * 0.006 : 0;
    this.root.rotation.y = calm ? 0 : Math.sin(this.t * 0.7) * 0.07;
  }
}

/** kim chỉ đích: mũi cam, đuôi kem, nằm trên đĩa tím, nhìn hơi nghiêng */
function compass() {
  const stage = studio(30), needle = new THREE.Group(), tilt = new THREE.Group();
  const tip = mesh(new THREE.ConeGeometry(0.2, 0.62, 4), mat(0xff8a3d, 0.3, { emissive: 0xff6a1a, emissiveIntensity: 0.35, flatShading: true }), 0, 0.31);
  const tail = mesh(new THREE.ConeGeometry(0.2, 0.34, 4), mat(0xf4ead8, 0.4, { flatShading: true }), 0, -0.17); tail.rotation.z = Math.PI;
  needle.add(merged(tip, tail)); needle.position.z = 0.16; needle.scale.z = 0.6;
  const base = mesh(new THREE.CylinderGeometry(0.74, 0.8, 0.14, 40), mat(0x3b2f5c, 0.5)); base.rotation.x = Math.PI / 2;
  tilt.add(merged(base, mesh(new THREE.TorusGeometry(0.72, 0.05, 10, 48), mat(0xf4ead8, 0.35), 0, 0, 0.07)), needle);
  tilt.rotation.x = -0.6;
  stage.scene.add(tilt); stage.camera.position.set(0, 0, 3.4);
  return { stage, needle };
}

/** hai găng tay và sợi cáp; chùng hay căng, màu và độ rung theo sức căng */
function rope() {
  const stage = studio(20), N = 48, M = 12, R = 0.14;
  const geo = new THREE.CylinderGeometry(R, R, 1, M, N, true), pos = geo.getAttribute('position') as THREE.BufferAttribute, nor = geo.getAttribute('normal') as THREE.BufferAttribute;
  // vằn xoắn như cáp bện
  const shade = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const ring = Math.floor(i / (M + 1)), a = (i % (M + 1)) / M; shade.fill((a * 3 + ring / 5) % 1 < 0.5 ? 1 : 0.5, i * 3, i * 3 + 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const m = mat(0x5be08a, 0.75, { emissive: 0x5be08a, emissiveIntensity: 0.22, vertexColors: true });
  const cable = new THREE.Mesh(geo, m); cable.frustumCulled = false; stage.scene.add(cable);
  const glove = mat(0x3b2f5c, 0.55), cuff = mat(0xff8a3d, 0.45);
  const hands: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const h = new THREE.Group();
    const palm = mesh(new THREE.SphereGeometry(0.24, 16, 12), glove); palm.scale.set(1.1, 0.95, 0.9);
    const wrist = mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.28, 14), cuff, side * 0.33); wrist.rotation.z = Math.PI / 2;
    h.add(palm, wrist, mesh(new THREE.CapsuleGeometry(0.07, 0.14, 4, 8), glove, -side * 0.05, 0.2, 0.08));
    h.position.x = side * 2.15; hands.push(h);
  }
  stage.scene.add(merged(...hands));
  stage.camera.position.set(0, 0, 8);
  const ok = new THREE.Color(0x5be08a), warn = new THREE.Color(0xffc530), bad = new THREE.Color(0xff4438);
  let t = 0;
  return {
    stage,
    update(dt: number, k: number) {
      t += dt;
      if (k < 0.5) m.color.lerpColors(ok, warn, k * 2); else m.color.lerpColors(warn, bad, k * 2 - 1);
      m.emissive.copy(m.color);
      const shake = still.matches ? 0 : k * k * 0.05, sag = 0.85 * (1 - k) ** 1.5, wave = Math.sin(t * 46) * shake;
      for (let ring = 0; ring <= N; ring++) {
        const uu = ring / N, x = -2.1 + 4.2 * uu;
        // võng parabol, rung một bụng; pháp tuyến của đường cong để ống không bẹt
        const y = -sag * 4 * uu * (1 - uu) + wave * Math.sin(uu * Math.PI);
        const dy = -sag * 4 * (1 - 2 * uu) + wave * Math.PI * Math.cos(uu * Math.PI), len = Math.hypot(4.2, dy), nx = -dy / len, ny = 4.2 / len;
        for (let j = 0; j <= M; j++) {
          const a = (j / M) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), i = ring * (M + 1) + j;
          nor.setXYZ(i, nx * c, ny * c, sn);
          pos.setXYZ(i, x + nx * c * R, y + ny * c * R, sn * R);
        }
      }
      pos.needsUpdate = nor.needsUpdate = true;
    },
  };
}

export interface Draw {
  /** xoá cả khung bằng màu đêm (màn tải) */ cover: boolean; pack: Box | null; compass: Box | null; rope: Box | null; goalDir: number; strain: number; inCamp: boolean; mouse: number;
  /** vật rải trên HUD; hud = false thì chỉ còn món đang bay */ over: { spots: Spots; gauges: Gauges; hud: boolean } | null;
  bag: Box | null; bench: Box | null; medal: Box | null;
}

/** đích giữ màu đã nhân alpha: chia lại rồi mới ánh xạ tông như khi vẽ thẳng */
const paste = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { map: { value: null } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D map; varying vec2 u;
    void main() {
      vec4 t = texture2D(map, u);
      if (t.a < 0.002) discard;
      gl_FragColor = vec4(t.rgb / t.a, min(t.a, 1.0));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
paste.frustumCulled = false;

export function createScene3D() {
  loadModels();
  const pack = new Pack(), comp = compass(), line = rope(), over = createOverlay(), bag = bagScene(), bench = benchScene(), medal = medalScene();
  type View = { scene: THREE.Scene; camera: THREE.PerspectiveCamera | THREE.OrthographicCamera };
  const views: readonly View[] = [pack.stage, comp.stage, line.stage, bag, bench, medal, over];
  const vp = new THREE.Vector4(), sc = new THREE.Vector4(), size = new THREE.Vector2(), was = new THREE.Color(), clear = new THREE.Color();
  /** mỗi ô một đích vẽ */ const sheets = new Map<string, THREE.WebGLRenderTarget>(), streams = new Map<View, Stream>();
  const sheet = (key: string) => {
    let t = sheets.get(key);
    if (!t) { sheets.set(key, (t = new THREE.WebGLRenderTarget(4, 4, { samples: 4 }))); t.texture.colorSpace = THREE.SRGBColorSpace; }
    return t;
  };
  let gluer: Stream | null = null;
  /** ánh sáng trong phòng chụp, và gửi dịch shader của mọi cảnh, kể cả bảng chưa mở */
  const setup = (r: THREE.WebGLRenderer) => {
    const env = createEnvMap(r, { sky: 0xffffff, horizon: 0xd9d2e6, ground: 0x8d84a4, sunColor: 0xffffff, sunDir: [-0.4, 0.7, 0.6] }).texture;
    for (const v of views) { v.scene.environment = env; v.scene.environmentIntensity = v === pack.stage ? 0.7 : v === medal ? 0.9 : 0.45; streams.set(v, new Stream(r, v.scene, v.camera, sheet('pack'))); }
    gluer = new Stream(r, paste, new THREE.Camera());
  };
  /** Vẽ một cảnh vào ô `b` (px CSS, gốc trái trên) của màn hình. `bg`: nền đục của ô, không có thì trong suốt. `k`: số điểm ảnh trên một px. */
  function tile(r: THREE.WebGLRenderer, key: string, v: View, b: Box, k: number, bg?: number) {
    const t = sheet(key), w = Math.max(1, Math.round(b.w * k)), h = Math.max(1, Math.round(b.h * k));
    if (t.width !== w || t.height !== h) t.setSize(w, h);
    if ('aspect' in v.camera && v.camera.aspect !== b.w / b.h) { v.camera.aspect = b.w / b.h; v.camera.updateProjectionMatrix(); }
    r.setClearColor(clear.set(bg ?? 0), bg === undefined ? 0 : 1);
    streams.get(v)!.draw(t);
    (paste.material as THREE.ShaderMaterial).uniforms.map.value = t.texture;
    r.setRenderTarget(null); r.setViewport(b.x, size.y - b.y - b.h, b.w, b.h);
    r.autoClear = false; gluer!.draw(null); r.autoClear = true;
  }
  return {
    bag, bench, medal,
    levels: (hp: number, o2: number, en: number) => pack.levels(hp, o2, en),
    got: (k: number, n: number) => over.got(k, n),
    resize: (w: number, h: number) => over.resize(w, h),
    render(r: THREE.WebGLRenderer, dt: number, d: Draw) {
      if (!gluer) setup(r);
      if (!d.pack && !d.compass && !d.rope && !d.over && !d.bag && !d.bench && !d.medal) return;
      const target = r.getRenderTarget(), auto = r.autoClear, test = r.getScissorTest(), alpha = r.getClearAlpha(), k = r.getPixelRatio();
      r.getViewport(vp); r.getScissor(sc); r.getSize(size); r.getClearColor(was);
      r.setScissorTest(false); r.autoClear = true;
      if (d.cover) { r.setRenderTarget(null); r.setClearColor(0x2f2352, 1); r.clear(); }
      if (d.pack) { pack.update(dt, d.inCamp, d.mouse); tile(r, 'pack', pack.stage, d.pack, k); }
      if (d.compass) { const z = comp.needle.rotation.z; comp.needle.rotation.z = z + wrap(-d.goalDir - z) * damp(10, dt); tile(r, 'compass', comp.stage, d.compass, k); }
      if (d.rope) { line.update(dt, d.strain); tile(r, 'rope', line.stage, d.rope, k); }
      if (d.bag) tile(r, 'panel', bag, d.bag, k, bag.bg);
      if (d.bench) tile(r, 'panel', bench, d.bench, k, bench.bg);
      if (d.medal) tile(r, 'panel', medal, d.medal, k, medal.bg);
      // món đang bay lướt qua rất nhanh trên một vùng rộng: vẽ thô là đủ
      if (d.over) for (const a of over.update(dt, d.over.spots, d.over.gauges, d.over.hud)) { over.look(a); tile(r, a.key, over, a.box, a.key === 'fly' ? Math.min(1, k) : k); }
      r.setClearColor(was, alpha); r.setRenderTarget(null);
      r.setViewport(vp); r.setScissor(sc); r.setScissorTest(test); r.autoClear = auto; r.setRenderTarget(target);
    },
  };
}
