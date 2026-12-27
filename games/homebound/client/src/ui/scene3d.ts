// Vật 3D của giao diện: ba lô (cũng là đồng hồ máu, oxy, pin), kim la bàn, cáp khiêng đôi.
// Vẽ bằng renderer của cảnh chính trong ô scissor riêng, xong trả lại đúng trạng thái.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { damp, wrap } from '@hub/core/math.ts';

/** chỗ vẽ, px CSS tính từ góc trái trên */
export interface Box { x: number; y: number; w: number; h: number }
const LIQUIDS = [['packHp', 0xff5a4f], ['packO2', 0x22d9c5], ['packEn', 0xffc530]] as const;
const LOW = 0.25, MODELS = '/models/homebound';
const still = matchMedia('(prefers-reduced-motion: reduce)');
const mat = (color: number, rough = 0.5, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const r = new THREE.Mesh(g, m); r.position.set(x, y, z); return r; };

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

interface Tube { node: THREE.Object3D; full: number; lean: number; mat: THREE.MeshStandardMaterial; top: THREE.Mesh; x: number; y: number; z: number; h: number; level: number; shown: number; tilt: number; vel: number }

class Pack {
  readonly stage = studio(26.5);
  private readonly root = new THREE.Group();
  private tubes: Tube[] = [];
  private readonly bubbles: THREE.Mesh[] = [];
  private t = 0;
  private readonly want = [1, 1, 1];
  constructor() {
    this.stage.camera.position.set(0.62, 0.3, -1.75); this.stage.camera.lookAt(0, 0, -0.1);
    this.stage.scene.add(this.root, new THREE.HemisphereLight(0xffffff, 0x8a72c8, 0.9));
    this.set(blockPack());
    const bm = mat(0xffffff, 0.2, { emissive: 0x9ff5ea, emissiveIntensity: 0.8 });
    for (let i = 0; i < 7; i++) { const b = mesh(new THREE.SphereGeometry(0.009, 8, 6), bm); b.visible = false; this.bubbles.push(b); this.stage.scene.add(b); }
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
    for (const [name, color] of LIQUIDS) {
      const node = model.getObjectByName(name) as THREE.Mesh | undefined;
      if (!node?.geometry) continue;
      const m = mat(color, 0.25, { emissive: color, emissiveIntensity: 0.35 });
      node.material = m;
      node.geometry.computeBoundingBox();
      const bb = node.geometry.boundingBox!, r = (bb.max.x - bb.min.x) / 2;
      const pale = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55);
      const top = mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.018, 20), mat(pale.getHex(), 0.15, { emissive: pale, emissiveIntensity: 0.75 }));
      const full = (bb.max.y - bb.min.y) * node.scale.y, tall = full + 0.03, mid = node.position.y + bb.min.y * node.scale.y + full / 2;
      const inside = mesh(new THREE.CylinderGeometry(r * 1.24, r * 1.24, tall, 20, 1, true), hollow, node.position.x, mid, node.position.z);
      const skin = mesh(new THREE.CylinderGeometry(r * 1.3, r * 1.3, tall, 24, 1, true), glassSkin, node.position.x, mid, node.position.z);
      skin.renderOrder = 2;
      model.add(inside, skin);
      model.add(top);
      const p = node.position;
      this.tubes.push({ node, full: node.scale.y, lean: node.rotation.z, mat: m, top, x: p.x, y: p.y, z: p.z, h: bb.max.y * node.scale.y, level: 1, shown: 1, tilt: 0, vel: 0 });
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
      u.top.position.set(u.x, u.y + u.h * k, u.z); u.top.rotation.set(Math.sin(this.t * 2.3 + i) * (calm ? 0 : 0.05), 0, tilt);
    }
    const o2 = this.tubes[1], fizz = inCamp && !!o2 && o2.level < 0.995 && !calm;
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.visible = fizz;
      if (!fizz) continue;
      const k = (this.t * 0.9 + i / this.bubbles.length) % 1;
      // sát mặt kính phía người xem
      b.position.set(o2.x + Math.sin(i * 7 + this.t * 4) * 0.018, o2.y + k * o2.h * o2.shown, o2.z - 0.055);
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
  needle.add(tip, tail); needle.position.z = 0.16; needle.scale.z = 0.6;
  const base = mesh(new THREE.CylinderGeometry(0.74, 0.8, 0.14, 40), mat(0x3b2f5c, 0.5)); base.rotation.x = Math.PI / 2;
  tilt.add(base, mesh(new THREE.TorusGeometry(0.72, 0.05, 10, 48), mat(0xf4ead8, 0.35), 0, 0, 0.07), needle);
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
  for (const side of [-1, 1]) {
    const h = new THREE.Group();
    const palm = mesh(new THREE.SphereGeometry(0.24, 16, 12), glove); palm.scale.set(1.1, 0.95, 0.9);
    const wrist = mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.28, 14), cuff, side * 0.33); wrist.rotation.z = Math.PI / 2;
    h.add(palm, wrist, mesh(new THREE.CapsuleGeometry(0.07, 0.14, 4, 8), glove, -side * 0.05, 0.2, 0.08));
    h.position.x = side * 2.15; stage.scene.add(h);
  }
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

export interface Draw { /** xoá cả khung bằng màu đêm (màn tải) */ cover: boolean; pack: Box | null; compass: Box | null; rope: Box | null; goalDir: number; strain: number; inCamp: boolean; mouse: number }

export function createScene3D() {
  const pack = new Pack(), comp = compass(), line = rope();
  let env: THREE.Texture | null = null;
  const vp = new THREE.Vector4(), sc = new THREE.Vector4(), size = new THREE.Vector2(), was = new THREE.Color();
  // canvas của core không có bộ đệm độ sâu (depth: false): vẽ vào đích riêng có độ sâu rồi dán lên
  const targets = new Map<ReturnType<typeof studio>, THREE.WebGLRenderTarget>();
  const paste = new THREE.ShaderMaterial({
    uniforms: { map: { value: null as THREE.Texture | null } }, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paste), flatCam = new THREE.Camera();
  quad.frustumCulled = false;
  function draw(r: THREE.WebGLRenderer, s: ReturnType<typeof studio>, b: Box) {
    const y = size.y - b.y - b.h, ratio = r.getPixelRatio(), w = Math.round(b.w * ratio), h = Math.round(b.h * ratio);
    let t = targets.get(s);
    if (!t) targets.set(s, (t = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType })));
    else if (t.width !== w || t.height !== h) t.setSize(w, h);
    if (s.camera.aspect !== b.w / b.h) { s.camera.aspect = b.w / b.h; s.camera.updateProjectionMatrix(); }
    r.getClearColor(was); const a = r.getClearAlpha();
    r.setRenderTarget(t); r.setScissorTest(false); r.setClearColor(0x000000, 0); r.clear(); r.render(s.scene, s.camera);
    r.setClearColor(was, a); r.setRenderTarget(null);
    r.setViewport(b.x, y, b.w, b.h); r.setScissor(b.x, y, b.w, b.h); r.setScissorTest(true);
    paste.uniforms.map.value = t.texture;
    r.render(quad, flatCam);
  }
  return {
    levels: (hp: number, o2: number, en: number) => pack.levels(hp, o2, en),
    render(r: THREE.WebGLRenderer, dt: number, d: Draw) {
      if (!env) {
        const gen = new THREE.PMREMGenerator(r), room = new RoomEnvironment();
        env = gen.fromScene(room, 0.04).texture; gen.dispose(); room.dispose();
        for (const s of [pack.stage, comp.stage, line.stage]) { s.scene.environment = env; s.scene.environmentIntensity = s === pack.stage ? 0.7 : 0.45; }
      }
      if (!d.pack && !d.compass && !d.rope) return;
      const target = r.getRenderTarget(), auto = r.autoClear, test = r.getScissorTest();
      r.getViewport(vp); r.getScissor(sc); r.getSize(size);
      r.setRenderTarget(null); r.autoClear = false;
      if (d.cover) {
        r.getClearColor(was); const a = r.getClearAlpha();
        r.setScissorTest(false); r.setClearColor(0x2f2352, 1); r.clear(); r.setClearColor(was, a);
      }
      r.setScissorTest(true);
      if (d.pack) { pack.update(dt, d.inCamp, d.mouse); draw(r, pack.stage, d.pack); }
      if (d.compass) { const z = comp.needle.rotation.z; comp.needle.rotation.z = z + wrap(-d.goalDir - z) * damp(10, dt); draw(r, comp.stage, d.compass); }
      if (d.rope) { line.update(dt, d.strain); draw(r, line.stage, d.rope); }
      r.setViewport(vp); r.setScissor(sc); r.setScissorTest(test); r.autoClear = auto; r.setRenderTarget(target);
    },
  };
}
