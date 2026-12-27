// Phần chung cho hình của mọi trùm: giao diện, màu báo đòn, dạ quang ban đêm, vòng báo trên mặt nước và mũi tên trên đầu người bị nhắm.
import * as THREE from 'three';
import type { GiantAction, GiantState } from '../../shared/coop.ts';
import { merge, paint } from '../rig/geo.ts';

/** toé nước tại (x, y, z), s = cỡ hạt */
export type Foam = (x: number, y: number, z: number, s: number) => void;
/** Hình một trùm. Mọi thứ tính ở toạ độ thế giới: `group` luôn nằm ở gốc. */
export interface BossView {
  readonly group: THREE.Group;
  /** chỗ dây câu cắm vào, luôn trên mặt nước */ readonly anchor: THREE.Vector3;
  /** target = chỗ chân người bị nhắm, null = không */
  update(dt: number, t: number, g: GiantState, target: THREE.Vector3 | null, foam: Foam): void;
  dispose(): void;
}

export const WARN_COLOR: Record<GiantAction, THREE.Color> = {
  roll: new THREE.Color(0), lunge: new THREE.Color(0xff2a1a), dive: new THREE.Color(0x2a9dff), heave: new THREE.Color(0xffb31a), tired: new THREE.Color(0),
  freeze: new THREE.Color(0x7fe9ff), heat: new THREE.Color(0xff6a12), turn: new THREE.Color(0x9b6bff),
};

/** Cường độ phát sáng cả thân lúc báo đòn: chỉ tăng đều theo warn, không nhấp nháy. peak = độ sáng lúc đòn ra, riêng từng trùm. */
export const warnFlash = (warn: number, peak: number): number => peak * (0.3 + 0.7 * Math.min(1, Math.max(0, warn)));

/** Dạ quang: chỗ nào gần như không được chiếu (ban đêm) thì da tự ửng theo màu của nó, viền sáng hơn để đọc được dáng.
 * Tự đo độ sáng nhận được nên ban ngày không đổi, khỏi cần biết giờ. */
export function nightGlow(m: THREE.MeshStandardMaterial, amount: { value: number }): void {
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r);
    s.uniforms.uGlow = amount;
    s.fragmentShader = 'uniform float uGlow;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `float lit = dot(outgoingLight - totalEmissiveRadiance, vec3(.3, .59, .11)) / max(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .02);
float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
outgoingLight += diffuseColor.rgb * uGlow * (1.0 - smoothstep(.2, .55, lit)) * (.13 + .55 * rim * rim);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}|glow`;
}

/** Hướng nhìn khi không nhắm ai: về đầu cầu, để cả nhóm thấy mặt và đòn xoay mình khớp với mũi tên. */
export const faceDock = (g: { x: number; z: number }): number => Math.atan2(-g.x, -26 - g.z);

/** Vòng báo đòn quanh trùm (co lại dần rồi thành thanh tiến độ) và mũi tên trên đầu người bị nhắm. */
export class BossFx {
  readonly group = new THREE.Group();
  private ring: THREE.Mesh; private ringU = { color: { value: new THREE.Color() }, arc: { value: 1 }, alpha: { value: 0 } };
  private marker: THREE.Mesh;
  constructor() {
    // vòng báo đòn trên mặt nước; arc < 1 khi là thanh tiến độ cùng cuốn
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.ringU,
      vertexShader: `varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec2 p; uniform vec3 color; uniform float arc, alpha;
        void main(){ float a = fract(atan(p.x, -p.y) / 6.28318 + 1.0); gl_FragColor = vec4(color, a <= arc ? alpha : alpha * 0.18);
          #include <colorspace_fragment>
        }`,
    }));
    this.ring.frustumCulled = false; this.ring.renderOrder = 3;
    // mũi tên trên đầu người bị nhắm (màu theo đòn)
    this.marker = new THREE.Mesh(merge([
      paint(new THREE.ConeGeometry(0.28, 0.55, 5).rotateX(Math.PI), 0xffffff),
      paint(new THREE.BoxGeometry(0.16, 0.45, 0.16).translate(0, 0.52, 0), 0xffffff),
    ]), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, depthTest: false, transparent: true }));
    this.marker.renderOrder = 19;
    this.group.add(this.ring, this.marker);
  }
  update(t: number, g: GiantState, target: THREE.Vector3 | null, water: number, foam: Foam): void {
    const act = g.warn?.action ?? g.action, warn = g.warn?.k ?? 0, k = g.k;
    const u = this.ringU;
    this.ring.visible = k > 0.05 && (!!g.warn || act === 'heave' || act === 'freeze' || act === 'turn' || act === 'heat');
    if (this.ring.visible) {
      u.color.value.copy(WARN_COLOR[act]); u.arc.value = g.warn ? 1 : g.heave; u.alpha.value = 0.9;
      // vòng co vào dần: hết co là đòn ra
      this.ring.position.set(g.x, water + 0.3, g.z); this.ring.scale.setScalar(g.warn ? 7.5 - warn * 3 + Math.sin(t * 12) * 0.12 : 4.8);
    }
    this.marker.visible = (act === 'lunge' || act === 'freeze' || act === 'heat') && !!target;
    if (this.marker.visible) {
      this.marker.position.set(target!.x, target!.y + 2.75 + Math.abs(Math.sin(t * 8)) * 0.25, target!.z);
      this.marker.rotation.y = t * 3;
      (this.marker.material as THREE.MeshBasicMaterial).color.copy(WARN_COLOR[act]);
      if (act !== 'lunge') return;
      // bọt chạy thành vệt từ trùm tới người đó
      const dx = target!.x - g.x, dz = target!.z - g.z;
      for (let i = 0; i < 14; i++) { const q = (i / 14 + t * 1.5) % 1; foam(g.x + dx * q, water + 0.15, g.z + dz * q, 0.2 * (1 - q * 0.5)); }
    }
  }
  dispose(): void {
    for (const m of [this.ring, this.marker]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }
}
