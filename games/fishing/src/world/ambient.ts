// Chi tiết sống động: bụi cát/tuyết dưới chân, cá con nhảy ngoài xa.
import * as THREE from 'three';
import { heightAt, onDeck } from '../sim/island.ts';
import { PUFF, type Bits } from './bits.ts';
import { merge, paint } from '@hub/core/render/geometry.ts';

/** Thân cá thoi mềm dài chừng 2·len, lưng đậm bụng sáng, đuôi chẻ; mũi theo +Z. */
export function fishBody(len: number, back: number, belly: number): THREE.BufferGeometry {
  const body = paint(new THREE.SphereGeometry(1, 5, 3).rotateX(Math.PI / 2), belly);
  const p = body.attributes.position, c = body.attributes.color, top = new THREE.Color(back), low = new THREE.Color(belly), mix = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    mix.copy(low).lerp(top, THREE.MathUtils.smoothstep(p.getY(i), -0.4, 0.8));
    c.setXYZ(i, mix.r, mix.g, mix.b);
    const z = p.getZ(i), taper = z < 0 ? 1 + z * 0.55 : 1; // thon dần về đuôi
    p.setXYZ(i, p.getX(i) * len * 0.22 * taper, p.getY(i) * len * 0.34 * taper, z * len);
  }
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.8, 0, 0.42, -1.45, 0, 0.06, -1.2, 0, 0, -0.8, 0, 0.06, -1.2, 0, -0.06, -1.2, 0, 0, -0.8, 0, -0.06, -1.2, 0, -0.42, -1.45].map((v) => v * len), 3));
  tail.computeVertexNormals();
  return merge([body, paint(tail, back)]);
}

export function buildAmbient(bits: Bits, splash: (x: number, z: number, p: number) => void) {
  // vây ngực xoè tròn như cánh: cá chuồn
  const wing = (s: number) => paint(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2).scale(0.17, 1, 0.065).rotateY(s * 0.35).translate(s * 0.2, 0, 0), 0xe8f8ff);
  const fish = new THREE.Mesh(merge([fishBody(0.34, 0x5aa0d8, 0xeefaff), wing(-1), wing(1)]), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  fish.visible = false;
  const last = new THREE.Vector3(), dust = new THREE.Color();
  let walked = 0, wait = 7, age = -1, x = 0, z = 0, dir = 1;
  return {
    fish,
    /** bị đuổi: một con vọt lên lướt đi từ chỗ đó */
    flee(fx: number, fz: number) { if (age >= 0) return; x = fx; z = fz; dir = x < 0 ? -1 : 1; age = 0; splash(x, z, 0.3); },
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
      const k = age / 1.5;
      fish.visible = k < 1;
      if (k >= 1) { age = -1; wait = 6 + Math.random() * 14; splash(x + dir * 5, z, 0.35); return; }
      // bật lên rồi lướt là là gần ngang mặt nước
      fish.position.set(x + dir * k * 5, Math.sin(Math.PI * k) ** 0.45 * 0.6 - 0.1, z);
      fish.rotation.set(-Math.cos(Math.PI * k) * 0.35, (dir * Math.PI) / 2, 0, 'YXZ');
      fish.scale.setScalar(1.6);
    },
  };
}
