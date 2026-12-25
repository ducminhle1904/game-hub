// Sinh vật xa: thỉnh thoảng cá heo nhảy hoặc cá voi nổi lên phun nước ngoài khơi.
import * as THREE from 'three';
import type { Actor, Assets } from '../contracts.ts';
import { makeActor } from './actors.ts';
import { clamp } from '@hub/core/math.ts';

export function buildWildlife(assets: Assets) {
  const dolphin = makeActor(assets, 'dolphin', 1.4, 0.7, 'Swimming_Normal'), whale = makeActor(assets, 'whale', 4.5, 0.6, 'Swimming_Normal');
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4, 7, 1, true).rotateX(Math.PI).translate(0, 2, 0), new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  spout.renderOrder = 4;
  const group = new THREE.Group();
  for (const a of [dolphin, whale]) { a.root.traverse((o) => { o.castShadow = false; }); a.root.visible = false; group.add(a.root); }
  spout.visible = false; group.add(spout);
  let cur: Actor | null = null, age = 0, wait = 20, x = 0, z = 0, dir = 1;
  const start = (kind: 'dolphin' | 'whale') => {
    if (cur) cur.root.visible = false;
    spout.visible = false;
    cur = kind === 'dolphin' ? dolphin : whale; age = 0; dir = Math.random() < 0.5 ? -1 : 1;
    x = (Math.random() - 0.5) * 60; z = -(kind === 'dolphin' ? 62 : 95) - Math.random() * 15;
    cur.root.visible = true; cur.root.rotation.set(0, (dir * Math.PI) / 2, 0, 'YXZ');
  };
  const stop = () => { if (cur) cur.root.visible = false; cur = null; spout.visible = false; wait = 30 + Math.random() * 45; };
  return {
    group, start,
    update(dt: number, diorama: number) {
      if (diorama > 0.05) { if (cur) stop(); return; }
      if (!cur) { if ((wait -= dt) <= 0) start(Math.random() < 0.7 ? 'dolphin' : 'whale'); return; }
      age += dt; cur.mixer.update(dt);
      const r = cur.root;
      if (cur === dolphin) {
        const k = age / 2.2;
        r.position.set(x + dir * (k - 0.5) * 16, Math.sin(Math.PI * k) * 4.5 - 1.4, z);
        r.rotation.x = -Math.cos(Math.PI * k) * 0.9;
        if (k >= 1) stop();
      } else {
        const up = Math.min(1, age / 2.5) * clamp((9 - age) / 2.5, 0, 1);
        r.position.set(x + dir * age * 0.8, -5 + up * 4.3, z);
        const s = (age - 3) / 1.6;
        spout.visible = s > 0 && s < 1;
        if (spout.visible) { spout.position.set(r.position.x + dir * 2.5, 0.4, z); spout.scale.set(0.4 + s, Math.sin(Math.PI * Math.min(1, s * 0.8 + 0.1)), 0.4 + s); }
        if (age >= 9) stop();
      }
    },
  };
}
