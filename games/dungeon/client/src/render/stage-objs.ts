// Hình và chuyển động của từng món tương tác. Hình được nhớ theo tên, dùng chung mọi tầng nên đổi tầng không tốn thêm.
import * as THREE from 'three';
import { damp, wrap } from '@hub/core/math.ts';
import { CUES } from '../../../shared/tricks.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { HEART_CHEST } from '../../../shared/config.ts';
import type { ObjDef, ObjKind } from '../../../shared/types.ts';
import { loadSolids, modelMesh } from './assets.ts';
import { U } from './cutaway.ts';
import { OVER, wood } from './forest-shapes.ts';
import type { WildLook } from './looks.ts';
import { glow, MAT } from './materials.ts';
import { buildNotch, buildThorn, buildTree } from './stage-fell.ts';
import { buildPylon, buildValve } from './stage-tide.ts';
import { buildKey, buildLurePlate, buildStand } from './stage-sleep.ts';
import { LAMP_BUILD } from './stage-lantern.ts';
import { buildIdol } from './epic/statue.ts';

/** vị trí món theo id, cho hiệu ứng chỉ biết id (gõ nắp, tắt nến, chỉ cổng) */
export const OBJ_AT = new Map<number, { x: number; z: number }>();
/** quan tài đang bị gõ: id → giây còn rung */
export const KNOCKS = new Map<number, number>();
/** hình dựng bằng Blender (objs.glb), nạp trước khi tạo món đầu tiên; tên node = tên hình, dấu chấm đổi thành gạch dưới */
let built = new Map<string, THREE.BufferGeometry>();
export async function loadObjs(): Promise<void> { built = await loadSolids('objs'); }
const geos = new Map<string, THREE.BufferGeometry>();
function geo(key: string): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) {
    g = built.get(key.replaceAll('.', '_'))?.toNonIndexed();
    if (!g) throw new Error(`Thiếu hình ${key} trong objs.glb`);
    geos.set(key, g);
  }
  return g;
}
/** tấm sáng và tia sáng đơn giản, dựng bằng code */
function drawn(key: string, make: () => THREE.BufferGeometry[]): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = smoothByAngle(merge(make()), 42)));
  return g;
}
type V3 = [number, number, number];

function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = !(m instanceof THREE.MeshBasicMaterial);
  parent.add(o);
  return o;
}

export interface ObjView {
  readonly def: ObjDef;
  readonly root: THREE.Group;
  st: number; v: number;
  /** đang khiêng hoặc đang bay: Stage giữ vị trí */ held: boolean;
  set(st: number, v: number, snap: boolean): void;
  update?(dt: number, t: number): void;
  /** bán kính vòng sáng khi được trỏ tới */ mark: number;
  /** tầng tự dựng khung cửa (stage-den.ts): bỏ đà đá đầu lâu */ bare?: boolean;
}

const MARK: Partial<Record<ObjKind, number>> = { glass: 1.5, candle: 1.3, cloth: 1.1, door: 2.2, crack: 2.2, stairs: 2.1, camp: 1.4, chest: 1.3, altar: 1.3, plate: 1.4, turn: 1.7 };
type Build = (v: ObjView) => void;
/** hệ số bám 0..1 theo trạng thái, snap thì tới ngay */
function follow(v: ObjView, rate: number, target: () => number, apply: (k: number, t: number, dt: number) => void): void {
  let k = target(), snapNext = true;
  const set = v.set;
  v.set = (st, val, snap) => { set.call(v, st, val, snap); if (snap) snapNext = true; };
  const up = v.update;
  v.update = (dt, t) => {
    up?.(dt, t);
    k = snapNext ? target() : k + (target() - k) * damp(rate, dt);
    snapNext = false;
    apply(k, t, dt);
  };
}

/** khối trơn giữ chỗ: rộng, cao, dày (m), màu */
const stub = (w: number, h: number, d: number, color: number): Build => (v) => { mesh(drawn(`stub.${v.def.kind}`, () => [place(paint(new THREE.BoxGeometry(w, h, d), color), 0, h / 2, 0)]), MAT.solid, v.root); };

const BUILD: Record<ObjKind, Build> = {
  ...LAMP_BUILD,
  gate: (v) => {
    mesh(geo('gate'), MAT.solid, v.root);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { color: { value: new THREE.Color() }, k: { value: 0 }, t: U.time },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 color; uniform float k, t; varying vec2 p;
void main(){ float r = length(vec2(p.x, p.y - 2.75)), side = p.y > 2.75 ? r : abs(p.x); if (side > 1.2) discard;
  float w = .5 + .5*sin(p.y*4. - t*2.2 + sin(p.x*3. + t)*1.7), edge = smoothstep(.55, 1.18, side);
  float a = mix(.95, .5 + .3*w + .2*edge, min(k, 1.));
  vec3 c = mix(vec3(.02,.018,.04), color*(.45 + .5*w + .9*edge), min(k,1.)) + color*max(0., k - 1.)*(1.1 + .5*w);
  gl_FragColor = vec4(c, a); }`,
    });
    const veil = new THREE.Mesh(GATE_VEIL, mat);
    veil.frustumCulled = false; v.root.add(veil);
    let warm = 3;
    follow(v, 6, () => v.st, (k, t) => {
      if (warm && !--warm) veil.frustumCulled = true;
      mat.uniforms.color.value.setHex(CUES[v.v % CUES.length].color);
      mat.uniforms.k.value = k <= 1 ? k * (0.82 + 0.18 * Math.sin(t * 2.4)) : k;
    });
  },
  coffin: (v) => {
    const body = new THREE.Group(); v.root.add(body);
    mesh(geo('coffin.box'), MAT.solid, body);
    const lid = new THREE.Group(); lid.position.set(0, 0, 0.14); body.add(lid);
    mesh(geo('coffin.lid'), MAT.solid, lid);
    follow(v, 7, () => (v.st === 1 ? 1 : 0), (k, t, dt) => {
      // nắp bật tung ra trước rồi nằm xuống
      lid.rotation.x = k * 1.5; lid.rotation.z = k * 0.45; lid.position.z = 0.14 + k * 0.75; lid.position.y = Math.sin(k * Math.PI) * 0.6 + k * 0.06;
      const left = KNOCKS.get(v.def.id) ?? 0;
      if (left > 0) KNOCKS.set(v.def.id, left - dt);
      const a = v.st === 0 && left > 0 ? left : 0;
      body.rotation.z = Math.sin(t * 46) * a * 0.14; lid.position.x = Math.sin(t * 61) * a * 0.12;
    });
  },
  candle: (v) => {
    const spots: V3[] = [[0, 0, 1.25], [-0.42, 0.18, 0.85], [0.4, 0.22, 0.95], [-0.22, -0.34, 0.7], [0.28, -0.3, 0.55], [0.62, -0.08, 0.45], [-0.62, -0.1, 0.6]];
    mesh(geo('candle'), MAT.solid, v.root);
    const flames = mesh(geo('candle.fire'), glow(0xffa030, 2.4), v.root);
    const heartG = geo('candle.heart');
    const lit = mesh(heartG, glow(0xff2a48, 1.9), v.root, 0, 2.15), dead = mesh(heartG, glow(0x3a1620, 1), v.root, 0, 2.15);
    const puffG = geo('candle.smoke');
    const smoke = spots.flatMap(([x, z, h]) => [0, 0.5].map((off) => ({ m: mesh(puffG, glow(0x565064, 1), v.root), x, z, h, off })));
    follow(v, 8, () => v.st, (k, t) => {
      const on = k > 0.5, beat = 1 + 0.2 * Math.max(0, Math.sin(t * 6)) ** 6 + 0.12 * Math.max(0, Math.sin(t * 6 - 1)) ** 6;
      flames.visible = lit.visible = on; dead.visible = !on;
      flames.position.y = Math.sin(t * 17 + v.def.id) * 0.012;
      lit.scale.setScalar(beat); dead.scale.setScalar(0.85);
      for (const s of smoke) {
        const ph = (t * 0.6 + s.off + s.x) % 1;
        s.m.visible = !on;
        s.m.position.set(s.x + Math.sin(ph * 6 + s.h) * 0.08, 0.3 + s.h + ph * 0.8, s.z);
        s.m.scale.setScalar((0.35 + ph) * (1 - ph) * 1.6);
      }
    });
  },
  glass: (v) => {
    // mặt gương lùi ra sau tâm một chút để hình người (actors.ts vẽ dẹt ngay tâm) nằm trước mặt kính
    mesh(geo('glass.frame'), MAT.metal, v.root);
    const idle = mesh(geo('glass.face'), glow(0x1c3358, 1), v.root);
    const held = mesh(idle.geometry, glow(0x2f66a8, 1), v.root);
    mesh(geo('glass.shine'), glow(0x8fc4f0, 1), v.root);
    v.update = () => { held.visible = v.st === 1; idle.visible = !held.visible; };
  },
  cloth: (v) => {
    mesh(geo('cloth.stand'), MAT.solid, v.root);
    const band = new THREE.Group(); v.root.add(band);
    mesh(geo('cloth.band'), MAT.solid, band);
    mesh(geo('cloth.eye'), glow(0xffc640, 1.8), band);
    v.update = () => { band.visible = v.st === 0; };
  },
  grate: (v) => {
    const g = new THREE.Group(); v.root.add(g);
    mesh(geo('grate'), MAT.metal, g);
    mesh(geo('grate.slot'), MAT.solid, v.root);
    follow(v, 6, () => (v.st === 1 ? 1 : 0), (k) => { g.position.y = -2.62 * (1 - k); });
  },
  door: (v) => {
    const m = mesh(geo('door.bars'), MAT.wallMetal, v.root);
    if (!v.bare) mesh(geo('door.lintel'), MAT.wall, v.root, 0, 3.75);
    follow(v, 7, () => (v.st === 1 ? 1 : 0), (k) => { m.scale.y = 0.06 + 0.94 * k; m.position.y = 3.5 * (1 - m.scale.y); });
  },
  plate: (v) => {
    mesh(geo('plate.rim'), MAT.solid, v.root);
    const top = new THREE.Group(); v.root.add(top);
    mesh(geo('plate.top'), MAT.solid, top);
    const rune = geo('plate.rune');
    const off = mesh(rune, glow(0x3d78c8, 0.7), top, 0, 0.26), on = mesh(rune, glow(0x58e8ff, 2.4), top, 0, 0.26);
    follow(v, 12, () => (v.st === 1 ? 1 : 0), (k) => { top.position.y = -0.14 * k; on.visible = k > 0.5; off.visible = !on.visible; });
  },
  crate: (v) => {
    mesh(geo('crate'), MAT.solid, v.root);
  },
  oil: (v) => {
    mesh(geo('oil'), MAT.solid, v.root);
  },
  barrel: (v) => {
    mesh(geo('barrel'), MAT.solid, v.root);
    const spark = mesh(geo('spark'), glow(0xffb030, 3), v.root, 0.2, 1.5);
    mesh(geo('barrel.mark'), glow(0xffa024, 1.5), v.root);
    v.update = (_dt, t) => spark.scale.setScalar(0.8 + 0.4 * Math.abs(Math.sin(t * 13 + v.def.id)));
  },
  mirror: (v) => {
    mesh(geo('mirror.base'), MAT.solid, v.root);
    const head = new THREE.Group(); v.root.add(head);
    mesh(geo('mirror.frame'), MAT.metal, head);
    mesh(geo('mirror.face'), glow(0xa8e4ff, 1.15), head);
    mesh(geo('mirror.shine'), glow(0xffffff, 1.7), head);
    let yaw = v.v * (Math.PI / 4), snapNext = false;
    head.rotation.y = yaw;
    const set = v.set;
    v.set = (st, val, snap) => { set.call(v, st, val, snap); if (snap) snapNext = true; };
    v.update = (dt) => {
      const to = v.v * (Math.PI / 4);
      yaw = snapNext ? to : yaw + wrap(to - yaw) * damp(11, dt);
      snapNext = false;
      head.rotation.y = yaw;
    };
  },
  beam: (v) => {
    mesh(geo('beam.base'), MAT.solid, v.root);
    const head = new THREE.Group(); head.position.y = 1.45; v.root.add(head);
    mesh(geo('beam.lens'), MAT.metal, head);
    const core = mesh(geo('beam.core'), glow(0xfff0a0, 2.6), head);
    const dim = mesh(core.geometry, glow(0x8a7a50, 0.7), head);
    v.update = () => { head.rotation.y = (v.v * Math.PI) / 4; core.visible = v.st === 1; dim.visible = !core.visible; };
  },
  crystal: (v) => {
    mesh(geo('crystal.base'), MAT.solid, v.root);
    const g = geo('crystal');
    const off = mesh(g, glow(0x4a5aa8, 0.9), v.root, 0, 1.65), on = mesh(g, glow(0x66f0ff, 2.6), v.root, 0, 1.65);
    const halo = mesh(geo('crystal.halo'), glow(0x66f0ff, 2), v.root, 0, 1.65);
    follow(v, 5, () => (v.st === 1 ? 1 : 0), (k, t) => {
      on.visible = k > 0.4; off.visible = !on.visible; halo.visible = on.visible;
      for (const m of [on, off]) { m.rotation.y = t * (0.5 + k); m.position.y = 1.65 + Math.sin(t * 2) * 0.07; }
      halo.scale.setScalar(k * (1 + 0.06 * Math.sin(t * 5))); halo.position.y = on.position.y;
    });
  },
  altar: (v) => {
    mesh(geo('altar'), MAT.solid, v.root);
    const g = geo('altar.orb');
    const off = mesh(g, glow(0x6050a0, 0.9), v.root, 0, 1.35), on = mesh(g, glow(0xb49cff, 2.8), v.root, 0, 1.35);
    const rune = mesh(geo('altar.rune'), glow(0x9a80ff, 1.8), v.root);
    follow(v, 6, () => (v.st === 1 ? 1 : 0), (k, t) => { on.visible = k > 0.4; off.visible = !on.visible; rune.visible = on.visible; rune.scale.setScalar(0.6 + 0.4 * k); on.position.y = off.position.y = 1.35 + Math.sin(t * 2.4) * 0.05; });
  },
  lever: (v) => {
    mesh(geo('lever.base'), MAT.solid, v.root);
    const arm = new THREE.Group(); arm.position.y = 0.5; v.root.add(arm);
    mesh(geo('lever.arm'), MAT.metal, arm);
    const red = mesh(geo('lever.knob'), glow(0xff6a3a, 1.4), arm), green = mesh(red.geometry, glow(0x6cff9a, 2), arm);
    follow(v, 9, () => (v.st === 1 ? 1 : 0), (k) => { arm.rotation.x = -0.6 + 1.2 * k; green.visible = k > 0.5; red.visible = !green.visible; });
  },
  brazier: (v) => {
    mesh(geo('brazier'), MAT.metal, v.root);
    const g = geo('coals');
    const cold = mesh(g, glow(0x3a2a38, 0.7), v.root), hot = mesh(g, glow(0xff6a18, 2.2), v.root);
    follow(v, 4, () => (v.st === 1 ? 1 : 0), (k) => { hot.visible = k > 0.3; cold.visible = !hot.visible; });
  },
  chest: (v) => {
    mesh(geo('chest.box'), MAT.solid, v.root);
    const lid = new THREE.Group(); lid.position.set(0, 0.74, -0.52); v.root.add(lid);
    mesh(geo('chest.lid'), MAT.solid, lid);
    const gold = mesh(geo('chest.gold'), glow(0xffc640, 1.5), v.root);
    follow(v, 8, () => (v.st === 1 ? 1 : 0), (k) => { lid.rotation.x = -1.9 * k; gold.visible = k > 0.15; });
  },
  camp: (v) => {
    mesh(geo('camp'), MAT.solid, v.root);
    mesh(geo('camp.ember'), glow(0xff7a20, 1.1), v.root);
  },
  stairs: (v) => {
    mesh(geo('stairs'), MAT.solid, v.root);
    const lidG = geo('stairs.lid');
    const lidA = mesh(lidG, MAT.metal, v.root);
    const lamp = mesh(drawn('stairs.glow', () => [place(paint(new THREE.PlaneGeometry(2.8, 2.8), 0xffffff), 0, -2.9, -0.2, 0, 1, -Math.PI / 2)]), glow(0x70d8ff, 1.6), v.root);
    const light = new THREE.Mesh(drawn('stairs.light', () => [paint(new THREE.CylinderGeometry(1.5, 1.2, 5, 24, 1, true), 0xffffff)]), RAY);
    light.position.y = 0.2; v.root.add(light);
    follow(v, 4, () => (v.st === 1 ? 1 : 0), (k, t) => {
      lidA.position.x = 3.2 * k; lidA.scale.x = Math.max(0.02, 1 - k); lidA.visible = k < 0.97;
      lamp.visible = light.visible = k > 0.2; light.scale.set(1, k * (1 + 0.04 * Math.sin(t * 3)), 1);
    });
  },
  crack: (v) => { v.root.add(modelMesh('dun/wall_cracked', true)); mesh(drawn('crack.glow', () => [-0.66, 0.66].flatMap((z) => [[0, 2.5, 0.5], [0.18, 1.95, -0.6], [-0.05, 1.35, 0.55], [0.2, 0.8, -0.5], [-0.3, 1.75, 1.2]].map(([x, y, tilt]) => place(paint(new THREE.BoxGeometry(0.08, 0.72, 0.04), 0xffffff), x, y, z, 0, 1, 0, tilt)))), glow(0xffa050, 1.5), v.root); },
  heart: (v) => {
    const g = geo('heart');
    const m = mesh(g, glow(0xff3a5c, 1.8), v.root, 0, 0.8);
    v.update = (_dt, t) => {
      const beat = 1 + 0.18 * Math.max(0, Math.sin(t * 7)) ** 6 + 0.1 * Math.max(0, Math.sin(t * 7 - 1)) ** 6;
      m.scale.setScalar(beat); m.position.y = 0.8 + Math.sin(t * 2.2) * 0.1; m.rotation.y = t * 1.4;
    };
  },
  pylon: buildPylon,
  valve: buildValve,
  key: buildKey,
  stand: buildStand,
  lureplate: buildLurePlate,
  // cây đổ chỉ có ở tầng vỏ rừng: hình ở `WILD`
  tree: () => {}, notch: () => {}, thorn: () => {},
  // chương 3: tre, trống, đèn hồn do stage-bamboo.ts vẽ
  stalk: () => {}, bamboo: () => {}, soul: () => {}, shrine: () => {}, drum: () => {}, bone: stub(0.6, 0.3, 0.3, 0xf0e8d0), blade: stub(0.3, 1.1, 0.15, 0xb0b8c0), // dáng thật ở WILD, tầng có hai món này luôn là vỏ rừng
  // chương 4: stage-ball.ts, stage-kieu.ts, stage-smoke.ts vẽ
  // tượng quái hoá đá: dáng con vừa chết
  idol: buildIdol,
  ball: () => {}, goal: () => {}, kieu: () => {}, turn: () => {}, censer: () => {}, burrow: () => {},
};
/** món chọn số phận: lơ lửng xoay chậm trên vòng sáng màu riêng, vòng đầy dần khi có người giữ E */
const choice = (name: string, color: number): Build => (v) => {
  const m = mesh(wood(name), MAT.solid, v.root, 0, 1.1), halo = drawn('choice.halo', () => [paint(new THREE.TorusGeometry(0.8, 0.045, 5, 30).rotateX(Math.PI / 2), 0xffffff)]);
  const base = mesh(halo, glow(color, 1.3), v.root, 0, 0.08), fill = mesh(halo, glow(color, 2.6), v.root, 0, 0.12);
  follow(v, 14, () => v.v / 100, (k, t) => { m.rotation.y = t * 0.9; m.position.y = 1.1 + Math.sin(t * 2) * 0.07 + k * 0.35; base.scale.setScalar(1 + 0.03 * Math.sin(t * 3)); fill.scale.setScalar(Math.max(0.01, k)); });
};
/** Dáng riêng của món ở vỏ rừng: cửa là hai cánh rễ co về hai gốc khi mở (khung do `Forest` vẽ), lối ra là vòm rễ bị bụi rễ bịt tới khi mở khoá. */
const WILD: Partial<Record<ObjKind, (v: ObjView, look: WildLook, alt: boolean) => void>> = {
  // `alt` ở tầng cây đổ: lửa trại là cái bếp của tiều phu, có mâm cúng
  camp: (v, _look, alt) => {
    if (!alt) return BUILD.camp(v);
    mesh(wood('kitchen'), MAT.solid, v.root); mesh(wood('kitchen_glow'), glow(0xff7a20, 1.3), v.root); mesh(wood('offering'), MAT.solid, v.root, 0.2, 0, 2.1);
  },
  tree: buildTree, notch: buildNotch, thorn: buildThorn,
  bone: choice('bone', 0x6cffa8), blade: choice('blade', 0xff6a4a),
  // rương tim trong hang cọp: tảng đá bịt miệng hang tới khi cọp cào ra
  chest: (v) => {
    BUILD.chest(v);
    const den = v.v === HEART_CHEST, box = [...v.root.children], rock = mesh(wood('den_rock'), MAT.solid, v.root), heart = mesh(geo('heart'), glow(0xff3a5c, 1.9), v.root);
    heart.visible = den; rock.scale.set(1.75, 1.7, 1.1);
    follow(v, 3.5, () => (den && v.st === 2 ? 1 : 0), (k, t) => {
      rock.visible = k > 0.03; rock.position.set((1 - k) * 2.6, (k - 1) * 1.3, 0); rock.rotation.z = (k - 1) * 1.4;
      for (const o of box) if (den) o.visible = k < 0.6 && (o !== box[2] || v.st === 1);
      // mở ra thì tim bay lên rồi tan
      const up = heart.position.y; heart.position.set(0, v.st === 1 ? up + (3 - up) * 0.03 : 1.55 + Math.sin(t * 2.2) * 0.08, 0);
      heart.visible = den && k < 0.6 && (v.st !== 1 || up < 2.8); heart.rotation.y = t * 1.4; heart.scale.setScalar(0.9 + 0.12 * Math.max(0, Math.sin(t * 7)) ** 6);
    });
  },
  door: (v) => {
    const wings = [mesh(wood('roots_l'), MAT.wall, v.root, -2), mesh(wood('roots_r'), MAT.wall, v.root, 2)];
    follow(v, 7, () => (v.st === 1 ? 1 : 0), (k) => { for (const m of wings) { m.scale.x = Math.max(0.05, k); m.visible = k > 0.02; } });
  },
  // `alt`: lối ra là miệng hang do stage-kieu.ts vẽ
  stairs: (v, _look, alt) => {
    if (alt) return;
    const S = 0.8, add = (k: string, mat: THREE.Material, y = 0) => { const m = mesh(wood(k), mat, v.root, 0, y * S); m.scale.setScalar(S); return m; };
    add('exit', MAT.wall); add('exit_over', MAT.wall, OVER);
    const block = add('exit_block', MAT.solid), veil = add('exit_glow', glow(0xffe2a0, 1.3));
    follow(v, 4, () => (v.st === 1 ? 1 : 0), (k, t) => {
      block.position.y = -2.7 * k; block.visible = k < 0.97;
      veil.visible = k > 0.2; veil.scale.y = S * k * (1 + 0.02 * Math.sin(t * 3));
    });
  },
};
const GATE_VEIL = new THREE.PlaneGeometry(2.4, 3.95).translate(0, 1.975, 0);
/** cột sáng dưới hầm bốc lên, mờ dần theo độ cao */
const RAY = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying float vY; void main(){ vY = position.y / 5. + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vec3(.25, .6, .9) * pow(1. - vY, 2.) * .5, 1.); }',
});

/** Món mất hẳn ở trạng thái này. */
const GONE: Partial<Record<ObjKind, number>> = { crate: 2, oil: 2, barrel: 2, heart: 2, crack: 1, coffin: 2, glass: 2, cloth: 2, soul: 2, bone: 2, blade: 2, idol: 2 };
/** Cây và bụi gai mất rồi vẫn còn gốc, còn vụn: tự lo phần hiện. */
export const gone = (kind: ObjKind, st: number): boolean => GONE[kind] === st;

/** wild: màu của tầng vỏ rừng; alt: dáng khác của món ở tầng cây đổ (cây chắn lối vào phòng giấu, bếp tiều phu) */
export function createObj(def: ObjDef, wild?: WildLook, alt = false, bare = false): ObjView {
  const root = new THREE.Group();
  root.position.set(def.x, 0, def.z);
  root.rotation.y = def.kind === 'mirror' || def.kind === 'beam' ? 0 : (def.r * Math.PI) / 180;
  const v: ObjView = {
    def, root, st: def.st, v: def.v, held: false, bare, mark: MARK[def.kind] ?? 0.9,
    set(st, val) { this.st = st; this.v = val; root.visible = !gone(def.kind, st); },
  };
  OBJ_AT.set(def.id, root.position);
  const own = wild && WILD[def.kind];
  if (own) own(v, wild, alt); else BUILD[def.kind](v);
  root.visible = !gone(def.kind, def.st);
  return v;
}
