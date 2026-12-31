// Kẻ Dắt Hồn lúc đánh: thân trong bộ quái (hình và vải lấy từ keeper.ts), chuyển động của hai tay theo từng chiêu, nghiêng người theo đà lướt.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import { paint } from '@hub/core/render/geometry.ts';
import type { GameEvent } from '../../../shared/types.ts';
import type { Actor } from './actors.ts';
import { keeperFigure } from './keeper.ts';

type What = Extract<GameEvent, { k: 'keeper' }>['what'];
/** mã chiêu cất ở `Actor.atk`, 0 = đang rảnh */
export const KEEPER_POSE: Record<What, number> = { ring: 1, hand: 2, split: 3, burst: 4, found: 5, grab: 6, turn: 7, bend: 8, got: 9, call: 10 };

/** bộ quái cần một lưới gốc dùng vật liệu nhân vật (màu đỉnh bốn kênh): đốm hồn nhỏ giấu trong lòng mũ */
export function keeperCore(): THREE.BufferGeometry {
  const g = paint(new THREE.SphereGeometry(0.1, 6, 4).translate(0, 2.2, -0.05), 0x123028), c = g.attributes.color, a = new Float32Array(c.count * 4);
  for (let i = 0; i < c.count; i++) a.set([c.getX(i), c.getY(i), c.getZ(i), 0], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(a, 4));
  return g;
}
export function keeperDress(root: THREE.Object3D): void {
  // bóng trên sàn chỉ con thật được có, nên thân không đổ bóng thật
  const f = keeperFigure(false);
  f.body.name = 'dress'; f.bell.name = 'kbell'; f.lamp.name = 'klamp';
  root.add(f.body);
}

interface Rig { body: THREE.Object3D; bell: THREE.Object3D; lamp: THREE.Object3D }
const rigs = new WeakMap<Actor, Rig>();
/** [tay chuông x, z, tay đèn x, z, cúi người] theo mã chiêu */
const POSE: [number, number, number, number, number][] = [
  [0, 0, 0, 0, 0],
  [-1.5, 0.2, -0.2, 0, -0.12], // rung chuông: giơ cao
  [0.55, 0.1, -0.1, 0, 0.28], // tay xương: chúc chuông xuống đất
  [-0.5, 1.2, -0.5, -1.2, -0.1], // chia bóng: dang hai tay
  [-0.9, 0.9, -0.9, -0.9, -0.3], // bóng giả vỡ
  [0.7, 0.3, 0.7, -0.3, 0.55], // bị tìm ra: gục
  [-1.1, -0.5, -1.1, 0.5, 0.45], // chộp: hai tay vươn tới
  [0.2, 0.5, -0.3, -0.5, -0.25], // quay sang người mới, lưng hở
  [0.3, 0, -0.9, 0.1, 0.85], // cúi nhặt đèn
  [0, 0, -2, 0, -0.2], // giơ đèn vừa nhặt
  [-1.3, 0.8, -1.3, -0.8, -0.2], // gọi lính
];
export function animateKeeper(a: Actor, dt: number, t: number, speed: number, stunned: boolean): void {
  let r = rigs.get(a);
  if (!r) rigs.set(a, (r = { body: a.root.getObjectByName('dress')!, bell: a.root.getObjectByName('kbell')!, lamp: a.root.getObjectByName('klamp')! }));
  a.wind = Math.max(0, a.wind - dt);
  const code = stunned ? KEEPER_POSE.found : a.wind > 0 ? a.atk : 0, p = POSE[code], k = damp(code === KEEPER_POSE.grab ? 20 : 9, dt);
  const ring = code === KEEPER_POSE.ring;
  r.bell.rotation.x += (p[0] - r.bell.rotation.x) * k; r.bell.rotation.z += (p[1] + (ring ? Math.sin(t * 17) * 0.35 : Math.sin(t * 1.3) * 0.04) - r.bell.rotation.z) * k;
  r.lamp.rotation.x += (p[2] + Math.sin(t * 1.9) * 0.07 - r.lamp.rotation.x) * k; r.lamp.rotation.z += (p[3] + Math.sin(t * 1.4) * 0.09 - r.lamp.rotation.z) * k;
  // lướt: thân chúi theo đà, không chân nên chỉ bồng bềnh
  r.body.rotation.x += (p[4] + Math.min(0.4, speed * 0.05) - r.body.rotation.x) * damp(8, dt);
  r.body.position.y = 0.08 + Math.sin(t * 1.7) * 0.07 - (code === KEEPER_POSE.bend ? 0.25 : 0);
}
