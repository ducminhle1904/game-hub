// Tượng đá bê được: chép đúng dáng con quái vừa chết (`Actors` cho biết con nào đứng ở đó), thay bằng vật liệu đá; 2 giây cuối nứt dần.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { IDOL } from '../../../../shared/config.ts';
import { ENEMY_KINDS } from '../../../../shared/types.ts';
import { actorMaterial, makeUniforms } from '../actor-material.ts';
import { FOES, instance, Layer, ready } from '../rigs.ts';
import type { ObjView } from '../stage-objs.ts';

/** `Actors` điền: gốc của con quái đứng gần (x, z) nhất */
export const statueSource: { find: ((x: number, z: number, kind: string) => THREE.Object3D | null) | null } = { find: null };

export function buildIdol(v: ObjView): void {
  const u = makeUniforms(), mat = actorMaterial(u);
  u.uStone.value = 99; u.uRim.value.setRGB(1.1, 1.25, 0.55);
  // lúc mới sinh `v` là loài quái (server `leaveIdol`); đang bị bê thì là id người bê
  const kind = ENEMY_KINDS[v.def.st === 0 ? v.def.v : 0] ?? 'minion';
  const src = statueSource.find?.(v.def.x, v.def.z, kind);
  let body: THREE.Object3D;
  if (src) {
    body = clone(src); src.visible = false;
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.visible = true;
  } else {
    // vào sau khi quái đã chết: dáng đứng của đúng loài đó
    const d = ready(FOES[kind]) ? FOES[kind] : FOES.minion;
    if (!ready(d)) body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1, 0.5).translate(0, 0.55, 0), mat);
    else {
      body = instance(d, mat).root; body.scale.setScalar(d.scale);
      const mix = new THREE.AnimationMixer(body);
      for (const upper of [false, true]) { const l = new Layer(mix, upper); l.play(d.idle, 0); l.update(0.1); }
      mix.update(0);
    }
  }
  const skins: THREE.Skeleton[] = [];
  body.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.material = mat; o.castShadow = true; if (o instanceof THREE.SkinnedMesh) { skins.push(o.skeleton); o.frustumCulled = false; } }
    else if (o instanceof THREE.Sprite || o instanceof THREE.Line || o instanceof THREE.Points) o.visible = false;
  });
  v.root.add(body);
  let age = 0;
  v.update = (dt, t) => {
    age += dt;
    const crack = Math.min(1, Math.max(0, (age - (IDOL.ttl - 2)) / 2));
    u.uStone.value = 99 + crack;
    body.position.x = Math.sin(t * 38) * 0.02 * crack * crack;
  };
  const set = v.set;
  v.set = (st, val, snap) => {
    set.call(v, st, val, snap);
    if (st === 2) { for (const s of skins) s.dispose(); mat.dispose(); v.update = undefined; }
  };
}
