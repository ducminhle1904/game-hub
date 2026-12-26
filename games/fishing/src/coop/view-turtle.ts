// Rùa Cổ Thành: mai cõng đền, cổ, đầu, mắt, vây là model tự dựng (heroes/turtle.py); ở đây chỉ tạo dáng theo đòn.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { damp, wrap } from '@hub/core/math.ts';
import type { GiantState } from '../../shared/coop.ts';
import type { Assets } from '../contracts.ts';
import { waveY } from '../sim/island.ts';
import { BossFx, faceDock, WARN_COLOR, nightGlow, type BossView, type Foam } from './boss.ts';

/** nửa rộng, nửa dài của mai, khớp heroes/turtle.py */
const A = 3.75, B = 3.4;
const Z = new THREE.Vector3(0, 0, 1);

/** mũi tên mềm nằm trên mặt nước, chỉ sang +X */
function arrowGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.5, -0.32); s.lineTo(0.25, -0.32); s.lineTo(0.2, -0.85); s.quadraticCurveTo(0.3, -1.0, 0.55, -0.84); s.lineTo(1.6, -0.14);
  s.quadraticCurveTo(1.78, 0, 1.6, 0.14); s.lineTo(0.55, 0.84); s.quadraticCurveTo(0.3, 1.0, 0.2, 0.85); s.lineTo(0.25, 0.32); s.lineTo(-1.5, 0.32);
  s.quadraticCurveTo(-1.82, 0, -1.5, -0.32);
  return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelThickness: 0.1, bevelSize: 0.09, bevelSegments: 2, curveSegments: 6 }).rotateX(-Math.PI / 2);
}

export class Turtle implements BossView {
  readonly group = new THREE.Group();
  readonly anchor = new THREE.Vector3();
  private hull = new THREE.Group();
  private head = new THREE.Group();
  private neck: THREE.Mesh;
  /** mí sụp, chỉ hiện lúc mệt nên không tốn lượt vẽ lúc khác */ private lid: THREE.Mesh; private droop = 0;
  private eyes: THREE.Mesh[] = [];
  private fins: THREE.Group[] = [];
  private mat: THREE.MeshStandardMaterial;
  private eyeMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private arrow = new THREE.Mesh(arrowGeometry(), new THREE.MeshBasicMaterial({ color: 0xd9b8ff, toneMapped: false, transparent: true, depthWrite: false }));
  /** 0 khi đang chớp màu báo đòn, để màu đó không bị pha */ private glow = { value: 1 };
  /** độ sáng của hoa văn khắc */ private rune = { value: 0.6 };
  private fx = new BossFx();
  private first = true; private face = 0;
  // dáng hiện tại, luôn đi mượt về dáng muốn có
  private sink = 0; private lift = 0; private pitch = 0; private roll = 0; private yaw = 0; private drift = 0;
  private headAt = new THREE.Vector3(0, 1.15, 4.3); private headRot = new THREE.Vector3(); private headWant = new THREE.Vector3(); private rotWant = new THREE.Vector3();
  private stroke = 0; private speed = 1.4; private amp = 0.18; private brace = 0; private dizzy = 0; private arrowK = 0;
  /** đòn gần nhất trước khi mệt, và phía nó bị lật */ private last = ''; private lastDir = 1;
  private v = new THREE.Vector3(); private base = new THREE.Vector3(0, 0.55, 2.2);

  constructor(assets: Assets) {
    this.mat = vivid(assets.solid.clone()); this.mat.roughness = 0.6;
    // hoa văn khắc: model tô tím đậm chỗ đó, chỗ nào xanh lam trội hẳn xanh lục thì tự sáng
    this.mat.onBeforeCompile = (s) => {
      s.uniforms.uRune = this.rune;
      s.fragmentShader = 'uniform float uRune;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef USE_COLOR
totalEmissiveRadiance += vColor.rgb * uRune * smoothstep(.2, .35, vColor.b - vColor.g * 1.3);
#endif`);
    };
    this.mat.customProgramCacheKey = () => 'turtle';
    nightGlow(this.mat, this.glow);
    // clone: dispose() giải phóng mọi lưới trong group, không được đụng bản trong kho
    const part = (name: string, m: THREE.Material = this.mat) => new THREE.Mesh(assets.prop(name).clone(), m);
    this.neck = part('giantTurtleNeck');
    this.head.add(part('giantTurtleHead'));
    this.head.rotation.order = 'YXZ';
    for (const s of [-1, 1]) {
      const eye = part('giantTurtleEye', this.eyeMat);
      eye.position.set(s * 0.62, 0.27, 1.03); this.eyes.push(eye); this.head.add(eye);
      const fin = new THREE.Group(), mesh = part('giantTurtleFin');
      fin.position.set(s * 2.65, -0.25, 1.9); mesh.scale.x = s; fin.add(mesh); this.fins.push(fin); this.hull.add(fin);
    }
    this.lid = part('giantTurtleLid'); this.lid.position.set(0, 0.64, 1.03); this.lid.visible = false; this.head.add(this.lid);
    this.hull.add(part('giantTurtle'), this.neck, this.head);
    this.hull.rotation.order = 'YXZ';
    this.arrow.renderOrder = 18; this.arrow.material.depthTest = false; this.arrow.visible = false;
    this.group.add(this.hull, this.arrow, this.fx.group);
  }

  update(dt: number, t: number, g: GiantState, target: THREE.Vector3 | null, foam: Foam): void {
    const act = g.warn?.action ?? g.action, warn = g.warn?.k ?? 0, warned = !!g.warn, water = waveY(g.x, g.z, t);
    const dive = act === 'dive', heave = act === 'heave', turn = act === 'turn', tired = act === 'tired';
    if (act !== 'tired') this.last = act;
    if (turn && g.dir) this.lastDir = g.dir;
    const flipped = tired && this.last === 'turn', dir = g.dir, k = THREE.MathUtils.clamp(g.k, 0, 1);
    const toT = target ? Math.atan2(target.x - g.x, target.z - g.z) : faceDock(g);
    if (this.first) { this.first = false; this.face = toT; }
    this.face += wrap(toT - this.face) * damp(4, dt);

    // dáng muốn có theo đòn
    let sink = 0, lift = 0, pitch = 0, roll = Math.sin(t * 0.9) * 0.025, yaw = 0, drift = 0, speed = 1.4, amp = 0.2, brace = 0, rune = 0.55;
    const hp = this.headWant.set(0, 1.15 + Math.sin(t * 1.3) * 0.12, 4.3), hr = this.rotWant.set(0.04, Math.sin(t * 0.5) * 0.18, Math.sin(t * 0.7) * 0.05);
    if (dive) {
      if (warned) { hp.set(0, 1.0, 3.35); hr.set(-0.3 * warn, 0, 0); lift = 0.55 * warn; speed = 0.8; }
      // lặn tới khi chỉ còn chóp đền
      else { sink = 4.35; hp.set(0, 0.8, 3.3); pitch = 0.04; speed = 3; amp = 0.35; }
    } else if (heave) {
      if (warned) { brace = 1; pitch = 0.1; lift = 0.2; hp.set(0, 0.75, 3.6); hr.set(0.25, 0, 0); speed = 0.3; amp = 0.05; }
      else { brace = 0.6; pitch = -0.11; lift = 0.25 + g.heave * 0.55; hp.set(0, 2.0 + g.heave * 0.1, 3.7 - g.heave * 0.2); hr.set(0.2, 0, Math.sin(t * 13) * 0.05); speed = 5; amp = 0.12; rune = 1.4; }
    } else if (turn) {
      if (warned) { hp.set(-dir * 0.7, 1.3, 4.35); hr.set(0, -dir * 0.6, dir * 0.45); yaw = -dir * 0.12; rune = 0.6 + warn * 1.6; }
      else {
        // quay và bơi NGƯỢC phía phải ghì; bị ghì thì nghiêng dần về phía `dir`
        yaw = -dir * 0.7; drift = -dir * 0.9; hp.set(-dir * 0.5, 1.5, 4.3); hr.set(-0.05, -dir * 0.25, dir * g.heave * 0.35);
        roll = -dir * g.heave * 1.05; lift = g.heave * 0.9; speed = 7; amp = 0.6; rune = 2 + Math.sin(t * 9) * 0.5;
      }
    } else if (flipped) {
      // nằm ngửa: bụng vàng lên trời, đền chìm; đầu ngoi lên và gần thẳng lại
      roll = -this.lastDir * Math.PI + Math.sin(t * 2.3) * 0.09; lift = 0.7; hp.set(0, -0.7, 4.7); hr.set(0, Math.sin(t * 1.7) * 0.3, this.lastDir * (Math.PI - 0.45) + Math.sin(t * 2.9) * 0.2);
      speed = 8; amp = 0.55; rune = 0.2;
    } else if (tired) {
      // cằm gác lên mặt nước, ngửa mặt về người chơi, lắc lư chậm
      pitch = 0.02; lift = -0.15; hp.set(Math.sin(t * 0.8) * 0.22, 0.75 + Math.sin(t * 1.6) * 0.06, 4.6);
      hr.set(-0.1, Math.sin(t * 0.55) * 0.12, Math.sin(t * 0.8) * 0.16); speed = 0.7; amp = 0.08; rune = 0.2;
    }

    const e = damp(5, dt), slow = damp(2.6, dt);
    this.sink += (sink - this.sink) * slow; this.lift += (lift - this.lift) * e; this.pitch += (pitch - this.pitch) * e;
    this.roll += (roll - this.roll) * damp(3.5, dt); this.yaw += (yaw - this.yaw) * slow; this.drift += (drift - this.drift) * slow;
    this.headAt.lerp(hp, e); this.headRot.lerp(hr, e);
    this.speed += (speed - this.speed) * e; this.amp += (amp - this.amp) * e; this.brace += (brace - this.brace) * e;
    this.droop += ((tired && !flipped ? 1 : 0) - this.droop) * e; this.dizzy += ((flipped ? 1 : 0) - this.dizzy) * e; this.rune.value += (rune - this.rune.value) * e;
    this.stroke += dt * this.speed;

    const shake = warned ? Math.sin(t * 34) * 0.07 * warn : heave ? Math.sin(t * 27) * 0.08 : 0;
    const x = g.x + this.drift, y = water + 0.3 + this.lift - this.sink - (1 - k) * 6.6 + Math.sin(t * 1.4) * 0.09;
    this.hull.position.set(x + shake, y, g.z);
    this.hull.rotation.set(this.pitch - (1 - k) * 0.25, this.face + this.yaw, this.roll);
    this.hull.scale.setScalar(1 + (dive && warned ? warn * 0.06 : 0));

    const h = this.head.position.copy(this.headAt);
    h.x += shake; this.head.rotation.set(this.headRot.x, this.headRot.y, this.headRot.z);
    // cổ: kéo từ trong mai tới gáy
    const nape = this.v.set(0, -0.05, -0.55).applyEuler(this.head.rotation).add(h);
    this.neck.position.copy(this.base); this.neck.scale.set(1, 1, Math.max(0.2, nape.distanceTo(this.base)));
    nape.sub(this.base).normalize(); this.neck.quaternion.setFromUnitVectors(Z, nape);

    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, w = this.stroke + (this.dizzy > 0.5 ? i * 2.2 : 0);
      // rz: đập lên xuống; ry: quạt ra trước sau; brace: chống xuống nước lấy đà
      this.fins[i].rotation.set(Math.cos(w) * this.amp * 0.6, s * (0.05 + Math.cos(w) * this.amp - this.brace * 0.5), s * (-0.08 + Math.sin(w) * this.amp - this.brace * 0.4));
    }
    const blink = (t + 1.3) % 4.2 < 0.12 ? 0.12 : 1;
    for (let i = 0; i < 2; i++) {
      this.eyes[i].scale.y = tired ? 1 : blink;
      this.eyes[i].rotation.z = this.dizzy > 0.05 ? (i ? -1 : 1) * t * 9 : 0;
    }
    this.lid.visible = this.droop > 0.05; this.lid.scale.y = this.droop * (1 + Math.sin(t * 1.3) * 0.07);
    this.eyeMat.color.setScalar(tired ? 0.75 : 1.1);
    const flash = warned ? (0.35 + 0.65 * Math.abs(Math.sin(t * (6 + warn * 10)))) * (0.15 + warn * 0.4) : 0;
    this.mat.emissive.copy(WARN_COLOR[act]).multiplyScalar(flash).addScalar(0.012);
    this.glow.value = warned ? Math.max(0, 1 - warn * 4) : 1;

    this.hull.updateMatrix();
    this.anchor.set(1.9, 0.9, 2.9).applyMatrix4(this.hull.matrix);
    this.anchor.y = Math.max(this.anchor.y, water + 0.15);

    // mũi tên chỉ phía phải ghì, nhún về phía đó
    this.arrowK += ((turn && dir ? 1 : 0) - this.arrowK) * damp(9, dt);
    this.arrow.visible = this.arrowK > 0.03 && k > 0.5;
    if (this.arrow.visible) {
      const side = this.lastDir, bob = (t * 1.6) % 1;
      this.arrow.position.set(g.x + side * (2.5 + bob * 0.7), water + 0.7, g.z + 4.4);
      // dựng nghiêng về người chơi cho khỏi dẹt; quay 180° quanh Y để chỉ trái
      this.arrow.rotation.set(0.75, side > 0 ? 0 : Math.PI, 0, 'XYZ');
      this.arrow.scale.setScalar(this.arrowK * 0.85);
      this.arrow.material.opacity = 0.95 * Math.min(1, 0.4 + (1 - bob) * 2);
    }

    // bọt: viền quanh mai chỗ xuyên mặt nước
    if (k > 0.03) {
      const diving = dive && !warned, rising = k < 0.95, n = diving || rising ? 60 : 36;
      const c = Math.cos(this.face + this.yaw), s = Math.sin(this.face + this.yaw), narrow = flipped ? 1 : Math.max(0.45, Math.cos(this.roll));
      for (let i = 0; i < n; i++) {
        const life = (t * (diving ? 2 : 0.9) + i * 0.618) % 1, a = (i / n) * Math.PI * 2;
        const r = diving ? 0.3 + life * 0.8 : 0.99 + life * 0.22, px = Math.cos(a) * A * r * narrow, pz = Math.sin(a) * B * r;
        foam(x + px * c + pz * s, water + Math.sin(life * Math.PI) * (diving ? 1.1 : rising ? 1.2 : 0.22), g.z - px * s + pz * c, (diving || rising ? 0.26 : 0.14) * (1 - life * 0.8));
      }
      // xoáy bọt cong kéo theo đuôi khi quay
      if (turn && !warned) for (let i = 0; i < 56; i++) {
        const q = ((i % 28) / 28 + t * 1.1) % 1, arm = i < 28 ? 0 : Math.PI;
        const a = arm + dir * q * 2.6, r = 4 + q * 1.6;
        foam(x + Math.cos(a) * r, water + 0.12 + Math.sin(q * Math.PI) * 0.3, g.z + Math.sin(a) * r * 0.8, 0.24 * (1 - q * 0.8));
      }
      // ngọn vây khuấy nước
      if (!diving) for (let i = 0; i < 2; i++) {
        this.v.set(i ? 2.8 : -2.8, 0, -0.9).applyEuler(this.fins[i].rotation).add(this.fins[i].position).applyMatrix4(this.hull.matrix);
        if (Math.abs(this.v.y - water) < 0.9) for (let j = 0; j < 7; j++) {
          const life = (t * 2 + j * 0.143 + i * 0.5) % 1;
          foam(this.v.x + Math.sin(j * 7) * life, water + Math.sin(life * Math.PI) * (turn || flipped ? 0.8 : 0.25), this.v.z + Math.cos(j * 5) * life, 0.18 * (1 - life));
        }
      }
    }
    this.fx.update(t, g, target, water, foam);
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.mat.dispose(); this.eyeMat.dispose(); this.arrow.material.dispose(); this.fx.dispose();
    this.group.removeFromParent();
  }
}
