// Hình của người chơi khác và các thứ chỉ có khi chơi chung.
import * as THREE from 'three';
import { CHUM, type GiantLine, type GiantState, type Job, type Zone } from '../../shared/coop.ts';
import type { Assets, Boat } from '../contracts.ts';
import { DRAFT, createBoatShell, seatOf } from '../boatview.ts';
import { bobberGeometry } from '../rig/tackle.ts';
import { FishLine } from '../rig/line.ts';
import { waveY } from '../sim/island.ts';
import { MATE_COLORS, type CrewView, type Mate } from './contracts.ts';
import { MateRig, loadSkins } from './view-mate.ts';
import type { BossView } from './boss.ts';
import { Squid } from './view-squid.ts';
import { Narwhal } from './view-narwhal.ts';
import { Crab } from './view-crab.ts';
import { Turtle } from './view-turtle.ts';
import { createJobsView, type JobsView } from './view-jobs.ts';

/** mặt ghế trên thuyền */
const SEAT = 0.63;
/** camera lọt vào đầu người khác thì ẩn người đó; hai ngưỡng để khỏi nhấp nháy */
const HIDE = 0.75, SHOW = 0.85;
const BOSS = { squid: Squid, narwhal: Narwhal, crab: Crab, turtle: Turtle };
/** màu dây: bình thường; dây bị đóng băng; dây tới nhịp và dây còn lại khi dây nóng */
const LINE = 0xf6ecd0, ICE = 0x7fe9ff, HOT = 0xff9a1a, COLD = 0x8a1f14;
const lineColor = (g: GiantState, id: number) => (g.action === 'freeze' && g.target === id ? ICE : g.action === 'heat' ? (g.target === id ? HOT : COLD) : LINE);
const FOAM = 220, CRUMBS = 30, SHADES = 9, POINTS = 4, POINT_SEC = 6, MAX = 4;

/** giọt bọt: một ô vuông, pháp tuyến hướng lên để nhận màu nắng và trời như mặt nước */
function dropletGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(2.3, 2.3), n = g.getAttribute('normal');
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}
/** tròn mềm, luôn quay về camera; dùng ánh sáng cảnh nên ban đêm không trắng loá */
function dropletMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xeefcff, emissive: 0x161c24, transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 vDrop;\n' + s.vertexShader.replace('#include <project_vertex>', `vDrop = position.xy / 1.15;
vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
mvPosition.xy += position.xy * length(instanceMatrix[0].xyz);
gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = 'varying vec2 vDrop;\n' + s.fragmentShader.replace('#include <alphamap_fragment>', 'diffuseColor.a *= 0.8 * (1.0 - smoothstep(0.2, 1.0, length(vDrop)));');
  };
  m.customProgramCacheKey = () => 'droplet';
  return m;
}

export function createCrewView(assets: Assets): CrewView {
  const group = new THREE.Group(), fx = new THREE.Group();
  const rigs = new Map<number, MateRig>(), boats = new Map<number, THREE.Mesh>();
  let ready = false, frame = 0, boss: BossView | null = null, now = 0, jobs: JobsView | null = null;
  const look = { x: 0, y: 0, z: 0, visible: false };
  const rigOf = (id: number) => { const r = rigs.get(id)?.root; if (!r) return null; look.x = r.position.x; look.y = r.position.y; look.z = r.position.z; look.visible = r.visible; return look; };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const end = new THREE.Vector3(), aimAt = new THREE.Vector3(), color = new THREE.Color();
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; fx.add(m); return m; };
  const rings = inst(new THREE.RingGeometry(0.36, 0.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), MAX);
  rings.setColorAt(0, color); rings.renderOrder = 3;
  const bobbers = inst(bobberGeometry(), assets.solid, MAX);
  const foam = inst(dropletGeometry(), dropletMaterial(), FOAM);
  foam.renderOrder = 3;
  const crumbs = inst(new THREE.TetrahedronGeometry(1), new THREE.MeshBasicMaterial({ color: 0xc58a4a }), CRUMBS);
  // bóng cá tụ: hình thoi dẹt có đuôi
  const shadeGeo = new THREE.BufferGeometry();
  shadeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, -0.17, 0, 0.1, 0.17, 0, 0.1, -0.17, 0, 0.1, 0, 0, -0.3, 0.17, 0, 0.1, 0, 0, -0.26, -0.18, 0, -0.5, 0.18, 0, -0.5], 3));
  const shades = inst(shadeGeo, new THREE.MeshBasicMaterial({ color: 0x06202e, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), SHADES);
  shades.renderOrder = 2;
  const zone = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff2c4, transparent: true, opacity: 0.55, depthWrite: false }));
  zone.renderOrder = 3; zone.visible = false; fx.add(zone);

  // cột sáng đánh dấu
  const beamGeo = new THREE.CylinderGeometry(0.28, 0.5, 7, 10, 1, true).translate(0, 3.5, 0);
  const points = Array.from({ length: POINTS }, () => {
    const m = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { color: { value: new THREE.Color() }, alpha: { value: 0 }, time: { value: 0 } },
      vertexShader: `varying float h; void main(){ h = position.y / 7.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying float h; uniform vec3 color; uniform float alpha, time;
        void main(){ float band = 0.75 + 0.25 * sin(h * 30.0 - time * 7.0); gl_FragColor = vec4(color * 1.2, pow(max(0.0, 1.0 - h), 1.4) * band * alpha);
          #include <colorspace_fragment>
        }`,
    }));
    m.visible = false; m.renderOrder = 4; fx.add(m);
    return { mesh: m, left: 0 };
  });

  const jobsView = () => { if (!jobs) { jobs = createJobsView(assets, addFoam, rigOf); fx.add(jobs.group); } return jobs; };
  let foamN = 0;
  const addFoam = (x: number, y: number, z: number, s: number) => {
    if (foamN < FOAM) foam.setMatrixAt(foamN++, m4.compose(p.set(x, y, z), q.identity(), sc.setScalar(s)));
  };

  /** dây từ a tới b, võng theo độ chùng */
  function strand(l: FishLine, a: THREE.Vector3, b: THREE.Vector3, sag: number): void {
    l.lay(a, b, sag); l.commit();
  }
  /** dây từ đầu cần tới cá đang kéo, càng căng càng ít võng */
  function fishStrand(l: FishLine, a: THREE.Vector3, f: NonNullable<Mate['f']>, t: number): void {
    strand(l, a, end.set(f.x, Math.max(f.y, waveY(f.x, f.z, t) - 0.3), f.z), (1 - Math.min(1, f.tension * 1.4)) * 0.5);
  }
  let own: FishLine | null = null; // dây của mình tới trùm, thùng hoặc cá của bạn đang kéo cùng
  const haul = { at: new THREE.Vector3(), tension: 0 }; // đầu kia và lực căng của dây đó, để rig uốn cần
  let pulled: typeof haul | null = null;

  function drop(id: number): void {
    rigs.get(id)?.dispose(); rigs.delete(id);
    const b = boats.get(id);
    if (b) { b.geometry.dispose(); (b.material as THREE.Material).dispose(); b.removeFromParent(); boats.delete(id); }
  }

  const sweep = (rig: MateRig, id: number) => { if (rig.seen !== frame) drop(id); };

  function updateMate(dt: number, t: number, m: Mate, own: { me: number; order: number; boat: Boat | null; camera: THREE.Camera }, mates: readonly Mate[], giant: GiantState | null, job: Job | null): void {
    let rig = rigs.get(m.id);
    if (rig && rig.skinNo !== m.skin) { rig.dispose(); rig = undefined; }
    if (!rig) { rigs.set(m.id, (rig = new MateRig(assets, m.skin))); fx.add(rig.root, rig.line.mesh); }
    rig.seen = frame;
    const hex = MATE_COLORS[m.order % MATE_COLORS.length];

    let boat = boats.get(m.id);
    // thuyền đậu ở bến trùng chỗ nhau: chỉ vẽ khi chủ đang ngồi lái, đỡ tam giác và khỏi chồng hình
    if (m.boat && m.aboard === m.id) {
      if (!boat) { boats.set(m.id, (boat = createBoatShell(assets))); fx.add(boat); }
      const b = m.boat;
      boat.position.set(b.x, waveY(b.x, b.z, t) - DRAFT, b.z); boat.rotation.set(0, Math.PI - b.h, Math.sin(t * 1.3 + m.id) * 0.03, 'YXZ');
    } else if (boat) { boat.geometry.dispose(); (boat.material as THREE.Material).dispose(); boat.removeFromParent(); boats.delete(m.id); }

    const sit = m.aboard !== 0;
    // chủ thuyền có thể là mình: mình không nằm trong mates
    let on = false, bx = 0, bz = 0, bh = 0, owner = 0;
    if (sit && m.aboard === own.me && own.boat) { on = true; bx = own.boat.x; bz = own.boat.z; bh = own.boat.heading; owner = own.order; }
    else if (sit) for (let j = 0; j < mates.length; j++) { const o = mates[j]; if (o.id === m.aboard && o.boat) { on = true; bx = o.boat.x; bz = o.boat.z; bh = o.boat.h; owner = o.order; } }
    if (on) {
      const [sx, sz] = seatOf(m.order, owner), s = Math.sin(bh), c = Math.cos(bh);
      rig.root.position.set(bx + s * sz - c * sx, waveY(bx, bz, t) - DRAFT + SEAT - 0.08, bz - c * sz - s * sx);
      rig.root.rotation.y = Math.PI - bh;
    } else {
      // chưa có dữ liệu thuyền: vị trí do máy người đó gửi, độ cao theo sóng
      rig.root.position.set(m.x, sit ? waveY(m.x, m.z, t) - DRAFT + SEAT - 0.08 : m.y, m.z);
      rig.root.rotation.y = m.yaw + Math.PI;
    }
    const held = m.k !== 'giant' ? undefined : (giant && lineOf(giant.lines, m.id)) ?? (job?.k === 'crate' ? lineOf(job.lines, m.id) : undefined);
    rig.update(dt, t, m, hex, sit, held?.tension);

    const near = Math.hypot(own.camera.position.x - rig.root.position.x, own.camera.position.z - rig.root.position.z);
    rig.root.visible = near > (rig.root.visible ? HIDE : SHOW);
    if (rig.root.visible) {
      const n = rings.count++;
      rings.setMatrixAt(n, m4.compose(p.copy(rig.root.position).setY(rig.root.position.y + (sit ? 0.1 : 0.04)), q.identity(), sc.setScalar(m.away ? 0.6 : 1)));
      rings.setColorAt(n, color.set(hex));
    }

    const f = m.f, line = rig.line.mesh;
    line.visible = false;
    rig.line.color.set(giant && m.k === 'giant' ? lineColor(giant, m.id) : LINE);
    if (f && m.k === 'fight') {
      fishStrand(rig.line, rig.tip, f, t);
      line.visible = true;
      // toé nước quanh cá; nhảy hoặc quẫy thì mạnh hơn
      const wild = f.action === 'jump' || f.action === 'thrash', y = waveY(f.x, f.z, t);
      for (let j = 0; j < (wild ? 18 : 8); j++) {
        const life = (t * 2.2 + j * 0.618) % 1, a = j * 2.4 + m.id, r = 0.15 + life * (wild ? 0.9 : 0.5);
        addFoam(f.x + Math.cos(a) * r, y + Math.sin(life * Math.PI) * (wild ? 0.55 : 0.16), f.z + Math.sin(a) * r, (wild ? 0.1 : 0.065) * (1 - life * 0.7));
      }
    } else if (m.k === 'giant' && giant && boss) {
      strand(rig.line, rig.tip, boss.anchor, 0.05); line.visible = true;
    } else if (m.k === 'giant' && job?.k === 'crate') {
      strand(rig.line, rig.tip, jobsView().anchor, sagOf(job, m.id)); line.visible = true;
    } else if (m.lure && (m.k === 'wait' || m.k === 'charge' || m.k === 'walk')) {
      const l = m.lure, y = Math.max(l.y, waveY(l.x, l.z, t));
      strand(rig.line, rig.tip, end.set(l.x, y + 0.1, l.z), 0.6); line.visible = true;
      bobbers.setMatrixAt(bobbers.count++, m4.compose(p.set(l.x, y, l.z), q.identity(), sc.setScalar(1.5)));
    }
    line.visible &&= rig.root.visible; // cần đã ẩn thì dây không treo lơ lửng
  }

  function lineOf(lines: readonly GiantLine[], id: number): GiantLine | undefined {
    for (let i = 0; i < lines.length; i++) if (lines[i].id === id) return lines[i];
    return undefined;
  }

  /** dây kéo thùng: càng căng càng ít võng */
  function sagOf(job: Extract<Job, { k: 'crate' }>, id: number): number {
    const l = lineOf(job.lines, id);
    return l ? (1 - Math.min(1, l.tension * 1.4)) * 0.7 : 0.7;
  }

  function updateChum(t: number, chum: Zone | null): void {
    zone.visible = !!chum;
    crumbs.visible = shades.visible = !!chum;
    if (!chum) return;
    const { x, z } = chum, fade = Math.min(1, chum.left / 4), y = waveY(x, z, t);
    zone.position.set(x, y + 0.08, z); zone.scale.setScalar(CHUM.r * (1 + Math.sin(t * 2) * 0.015));
    (zone.material as THREE.MeshBasicMaterial).opacity = 0.55 * fade;
    for (let i = 0; i < 40; i++) { // vòng bọt
      const a = (i / 40) * Math.PI * 2 + t * 0.15, life = (t * 0.8 + i * 0.618) % 1, r = CHUM.r * (0.95 + Math.sin(i * 3.1) * 0.03);
      addFoam(x + Math.cos(a) * r, waveY(x, z, t) + 0.04 + life * 0.14, z + Math.sin(a) * r, 0.11 * Math.sin(life * Math.PI) * fade);
    }
    for (let i = 0; i < CRUMBS; i++) {
      const r = CHUM.r * 0.6 * Math.sqrt((i * 0.618) % 1), a = i * 2.4, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
      crumbs.setMatrixAt(i, m4.compose(p.set(cx, waveY(cx, cz, t) + 0.03, cz), q.setFromEuler(e.set(i, t * 0.6 + i, 0)), sc.setScalar(0.11 * fade)));
    }
    for (let i = 0; i < SHADES; i++) {
      const dirn = i % 3 ? 1 : -1, a = i * 0.7 + t * (0.5 + (i % 4) * 0.12) * dirn, r = 1.2 + (i % 5) * 0.75;
      const cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
      shades.setMatrixAt(i, m4.compose(p.set(cx, waveY(cx, cz, t) + 0.02, cz), q.setFromEuler(e.set(0, -a + (dirn > 0 ? 0 : Math.PI) + Math.sin(t * 7 + i) * 0.15, 0)), sc.setScalar((0.8 + (i % 3) * 0.35) * fade)));
    }
    crumbs.count = CRUMBS; shades.count = SHADES; crumbs.instanceMatrix.needsUpdate = shades.instanceMatrix.needsUpdate = true;
  }

  const primed = new Set<GiantState['kind']>();
  return {
    group,
    get pulled() { return pulled; },
    prime(kind) {
      if (!fx.parent) group.add(fx);
      if (primed.has(kind)) return;
      primed.add(kind);
      // bản mẫu ẩn, giữ suốt để shader không bị giải phóng khi trùm thật lặn đi
      const ghost = new BOSS[kind](assets).group; ghost.visible = false; group.add(ghost);
    },
    async load() { await loadSkins(); ready = true; },
    update(dt, t, s) {
      if (!ready) return;
      dt = THREE.MathUtils.clamp(dt, 0, 0.05); now = t; frame++;
      if (!fx.parent) group.add(fx);
      const { mates, giant, job } = s;
      rings.count = bobbers.count = 0; foamN = 0;

      // việc chung và trùm trước: dây của mọi người cần điểm cắm của khung này
      // (dấu tiếp sức lấy chỗ người ở khung trước, lệch một khung không thấy được)
      jobsView().update(dt, t, s);
      if (giant && giant.k > 0) {
        if (!boss) { boss = new BOSS[giant.kind](assets); fx.add(boss.group); }
        let target: THREE.Vector3 | null = null;
        if (giant.target === s.me) target = aimAt.copy(s.camera.position).setY(s.camera.position.y - 1.65);
        else for (let i = 0; i < mates.length; i++) if (mates[i].id === giant.target) target = aimAt.set(mates[i].x, mates[i].y, mates[i].z);
        boss.update(dt, t, giant, target, addFoam);
      } else if (boss) { boss.dispose(); boss = null; }

      for (let i = 0; i < mates.length; i++) updateMate(dt, t, mates[i], s, mates, giant, job);
      rigs.forEach(sweep);

      const mine = giant && boss ? lineOf(giant.lines, s.me) : undefined, hauling = job?.k === 'crate' ? lineOf(job.lines, s.me) : undefined;
      let f: Mate['f'] = null;
      if (s.helping) for (let i = 0; i < mates.length; i++) if (mates[i].id === s.helping) f = mates[i].f;
      if (mine || hauling || f) {
        if (!own) { own = new FishLine(); fx.add(own.mesh); }
        own.color.set(mine ? lineColor(giant!, s.me) : LINE);
        if (mine) strand(own, s.mine, boss!.anchor, 0.05);
        else if (hauling) strand(own, s.mine, jobsView().anchor, sagOf(job as Extract<Job, { k: 'crate' }>, s.me));
        else fishStrand(own, s.mine, f!, t);
        haul.at.copy(mine ? boss!.anchor : hauling ? jobsView().anchor : end); // end: đầu cá mà fishStrand vừa tính
        haul.tension = (mine ?? hauling ?? f!).tension;
        pulled = haul;
      } else pulled = null;
      if (own) own.mesh.visible = !!(mine || hauling || f);

      updateChum(t, s.chum);
      for (let i = 0; i < POINTS; i++) {
        const m = points[i];
        m.left = Math.max(0, m.left - dt); m.mesh.visible = m.left > 0;
        if (!m.mesh.visible) continue;
        const u = (m.mesh.material as THREE.ShaderMaterial).uniforms, { x, z } = m.mesh.position;
        m.mesh.position.y = waveY(x, z, t);
        u.alpha.value = Math.min(1, m.left) * 0.85; u.time.value = t;
        for (let j = 0; j < 14; j++) { const a = (j / 14) * Math.PI * 2, r = 0.5 + ((t * 0.9) % 1) * 1.3; addFoam(x + Math.cos(a) * r, m.mesh.position.y + 0.05, z + Math.sin(a) * r, 0.08 * (1 - ((t * 0.9) % 1))); }
      }

      foam.count = foamN; foam.visible = foamN > 0;
      rings.visible = rings.count > 0; bobbers.visible = bobbers.count > 0;
      foam.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = bobbers.instanceMatrix.needsUpdate = true;
      if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    },
    point(x, z, hex) {
      let m = points[0];
      for (let i = 1; i < POINTS; i++) if (points[i].left < m.left) m = points[i];
      m.left = POINT_SEC; m.mesh.position.set(x, waveY(x, z, now), z);
      (m.mesh.material as THREE.ShaderMaterial).uniforms.color.value.set(hex);
    },
    emote(id, n) { rigs.get(id)?.emote(n); },
    scoop(id) { rigs.get(id)?.scoop(); },
    loot(kind, x, z) { if (ready) jobsView().loot(kind, x, z); },
    feast() { if (ready) jobsView().feast(); },
    clear() {
      for (const id of [...rigs.keys()]) drop(id);
      if (own) { own.mesh.removeFromParent(); own.mesh.geometry.dispose(); (own.mesh.material as THREE.Material).dispose(); own = null; } boss?.dispose(); boss = null;
      jobs?.dispose(); jobs = null;
      for (const m of points) { m.left = 0; m.mesh.visible = false; }
      zone.visible = false; foam.count = rings.count = bobbers.count = crumbs.count = shades.count = 0;
      group.remove(fx);
      pulled = null;
    },
  };
}
