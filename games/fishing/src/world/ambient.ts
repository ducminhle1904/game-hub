// Chi tiết sống động: bụi cát/tuyết dưới chân, cá con nhảy ngoài xa.
import * as THREE from 'three';
import { heightAt, onDeck } from '../sim/island.ts';
import { PUFF, type Bits } from './bits.ts';
import { merge, paint, place } from '@hub/core/render/geometry.ts';

export function buildAmbient(bits: Bits, splash: (x: number, z: number, p: number) => void) {
  const fish = new THREE.Mesh(merge([
    paint(new THREE.OctahedronGeometry(0.2).scale(0.45, 0.8, 1.7), 0xbfe8ff),
    place(paint(new THREE.ConeGeometry(0.14, 0.22, 4).scale(0.25, 1, 1), 0x6fb6e0), 0, 0, -0.42, 0, 1, Math.PI / 2),
  ]), new THREE.MeshBasicMaterial({ vertexColors: true }));
  fish.visible = false;
  const last = new THREE.Vector3(), dust = new THREE.Color();
  let walked = 0, wait = 7, age = -1, x = 0, z = 0, dir = 1;
  return {
    fish,
    /** màu bụi theo đảo */ setDust(hex: number) { dust.set(hex).multiplyScalar(0.92); },
    update(dt: number, cam: THREE.Vector3, diorama: number) {
      const ground = heightAt(cam.x, cam.z), eye = cam.y - ground, step = Math.hypot(cam.x - last.x, cam.z - last.z);
      // hướng đang đi: bụi tung hơi phía trước để còn thấy được
      const ax = step > 1e-4 ? ((cam.x - last.x) / step) * 0.9 : 0, az = step > 1e-4 ? ((cam.z - last.z) / step) * 0.9 : 0;
      last.copy(cam);
      // chỉ khi đang đi bộ (mắt cao chừng 1,6 m) trên cát/tuyết
      if (step < 1 && eye > 1.2 && eye < 2.1 && ground > 0.05 && ground < 1.2 && !onDeck(cam.x, cam.z)) walked += step;
      if (walked > 0.75) {
        walked = 0;
        for (let i = 0; i < 6; i++) bits.emit(PUFF, cam.x + ax + (Math.random() - 0.5) * 0.5, ground + 0.03, cam.z + az + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.8, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 0.8, 0.55, 0.05 + Math.random() * 0.04, 0.6, 2, dust);
      }
      if (age < 0) {
        if (diorama > 0.05 || (wait -= dt) > 0) { fish.visible = false; return; }
        const a = (Math.random() - 0.5) * 2.4, r = 40 + Math.random() * 18;
        x = Math.sin(a) * r; z = -Math.cos(a) * r; dir = Math.random() < 0.5 ? -1 : 1; age = 0; splash(x, z, 0.35);
      }
      age += dt;
      const k = age / 0.9;
      fish.visible = k < 1;
      if (k >= 1) { age = -1; wait = 6 + Math.random() * 14; splash(x + dir * 1.1, z, 0.35); return; }
      fish.position.set(x + dir * k * 2.2, Math.sin(Math.PI * k) * 1.3 - 0.1, z);
      fish.rotation.set(-Math.cos(Math.PI * k) * 1.1, (dir * Math.PI) / 2, 0, 'YXZ');
      fish.scale.setScalar(1.6);
    },
  };
}
