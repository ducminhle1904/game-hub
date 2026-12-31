// Thế giới: ghép địa hình, nước, trời, đồ bày và sinh vật; dựng lại theo đảo đang chơi.
import * as THREE from 'three';
import type { Assets, Env, FishAgent, Gfx, WorldView } from '../contracts.ts';
import { DIORAMA_R, ISLE, POI, coastR, heightAt, type IsleId } from '../sim/island.ts';
import { makeActor } from './actors.ts';
import { buildAmbient } from './ambient.ts';
import { buildBait } from './bait.ts';
import { ATMOS } from './atmos.ts';
import { buildBits, PUFF } from './bits.ts';
import { CAUSTIC, caustics } from './caustics.ts';
import { buildOmen } from './omen.ts';
import { buildParty } from './party.ts';
import { buildReef } from './reef.ts';
import * as bay from './dressing.ts';
import { buildBolt, buildFire, buildGulls, buildHearts, buildSplash, surfaceY } from './fx.ts';
import { buildMeadow } from './meadow.ts';
import { setLampK, setLamps } from './lamps.ts';
import { createKit, setGlow, type Dressing, type IsleBuild, type IsleExtras, type Palette } from './kit.ts';
import { buildSky } from './sky.ts';
import { buildTerrain } from './terrain.ts';
import { WIND } from './veg.ts';
import { buildWater } from './water.ts';
import { buildWeather } from './weather.ts';
import { buildWildlife } from './wildlife.ts';
import { clamp } from '@hub/core/math.ts';

interface IsleModule { palette: Palette; build: IsleBuild }
// đảo nào chưa có file thì dùng cảnh tối giản
const files = import.meta.glob<IsleModule>('./isles/*.ts', { eager: true });
const plain: IsleModule = {
  palette: { ...bay.palette, paths: [[0, -8, 0.4, -4.5], [0.4, -4.5, 5, -6]], crabs: [] },
  build: (_a, _t, kit) => { kit.dock(); kit.shop(); kit.scatter(60, 1.1, 14, 0.5, (x, _, z) => kit.rock(x, z, 0.3 + kit.rand() * 0.8)); return kit.finish(); },
};
const moduleOf = (id: IsleId): IsleModule => (id === 'bay' ? bay : files[`./isles/${id}.ts`] ?? plain);
const CALM: Env = { day: 0, hour: 17.5, weather: 'clear', night: 0, cloud: 0.2, rain: 0, wind: 0.2, fog: 0, flash: 0 };

export function createWorld(assets: Assets, gfx: Gfx): WorldView & { wild(kind: 'dolphin' | 'whale'): void } {
  const group = new THREE.Group(), isle = new THREE.Group(), time = { value: 0 };
  const water = buildWater(), sky = buildSky(assets), splash = buildSplash(), gulls = buildGulls(time), weather = buildWeather(water);
  const bits = buildBits(), party = buildParty(bits, (x, z) => view.onShell?.(x, z)), omen = buildOmen(water, time), ambient = buildAmbient(bits, splash.splash);
  const reef = buildReef(assets, time), bait = buildBait((x, z) => { splash.splash(x, z, 0.5); ambient.flee(x, z); });
  const wildlife = buildWildlife(assets, splash.splash, splash.ripple, bait.scare), bubble = new THREE.Color(0xdff8ff);
  let bubbleT = 0;
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  caustics(assets.solid);
  const flames = buildFire(new THREE.Vector3(), time);

  // số đèn giữ cố định để shader không phải biên dịch lại khi đổi đảo
  const fireLight = new THREE.PointLight(0xff8a3a, 14, 11, 1.8), shopLight = new THREE.PointLight(0xffb366, 7, 8, 1.8);
  /** chìm nổi cùng đảo nhưng không bao giờ ẩn: ẩn đảo mà mất đèn là số đèn đổi */ const lights = new THREE.Group();
  const spare = [new THREE.PointLight(0xffffff, 0, 8), new THREE.PointLight(0xffffff, 0, 8)];

  // thuyền trưởng và mèo có mặt ở mọi đảo
  const captain = makeActor(assets, 'captain', 1.7, 0.4);
  captain.root.traverse((o) => { o.castShadow = false; });
  const cat = makeActor(assets, 'cat2', 0.45);
  const hearts = buildHearts(cat.root.position), bolt = buildBolt();
  const crabs = [0, 1].map((i) => {
    const actor = makeActor(assets, 'crab', 0.28, 0.35);
    actor.root.traverse((o) => { o.castShadow = false; });
    return { actor, home: 0, a: 0, to: 0, wait: i * 1.3, walking: false, inset: 0.9 + i * 0.25 };
  });
  isle.add(captain.root, cat.root, flames, ...crabs.map((c) => c.actor.root)); lights.add(fireLight, shopLight, ...spare); group.add(lights);
  group.add(sky.dome, sky.clouds, sky.islets, sky.ship, isle, water.sea, water.wall, ...splash.meshes, ...weather.meshes, gulls.mesh, hearts.mesh, bolt.mesh, wildlife.group, bits.mesh, bits.paper, omen.group, ambient.fish, bait.mesh);
  isle.add(reef.group);

  let terrain: ReturnType<typeof buildTerrain> | null = null;
  let dress: (Dressing & Partial<IsleExtras>) | null = null;
  let meadow: ReturnType<typeof buildMeadow> | null = null;
  const boatMats: THREE.Object3D[] = [];
  let diorama = 0, swap = 0, built: IsleId = 'bay';

  const drop = (o: THREE.Object3D) => {
    o.removeFromParent();
    o.traverse((c) => { if (c instanceof THREE.Mesh || c instanceof THREE.Points || c instanceof THREE.Line) c.geometry.dispose(); if (c instanceof THREE.InstancedMesh || c instanceof THREE.BatchedMesh) c.dispose(); if (c instanceof THREE.SkinnedMesh) c.skeleton.dispose(); });
  };

  function rebuild() {
    built = ISLE;
    const mod = moduleOf(ISLE), pal = mod.palette;
    if (terrain) for (const m of [terrain.land, terrain.slab, terrain.floor]) drop(m);
    if (dress) for (const m of boatMats.splice(0)) drop(m);
    terrain = buildTerrain(pal);
    caustics(terrain.land.material as THREE.Material);
    ambient.setDust(ISLE === 'frost' ? 0xffffff : pal.sand);
    omen.set(null);
    dress = mod.build(assets, time, createKit(assets, time, pal));
    boatMats.push(...dress.meshes, ...dress.boats);
    isle.add(terrain.land, ...dress.meshes, ...dress.boats);
    group.add(terrain.slab, terrain.floor);
    water.rebuild(pal.water, dress.posts);
    reef.rebuild(); bait.rebuild(); wildlife.rebuild();
    setLamps(dress.lamps ?? []);
    // sau khi đảo bày xong: cỏ tránh đúng vật cản của đảo này
    meadow?.dispose();
    meadow = buildMeadow(terrain.land.geometry, pal, ISLE);
    isle.add(meadow.mesh);
    sky.buildIslets(pal, ISLE === 'bay');
    ATMOS.tint.set(pal.tint); ATMOS.tintK = pal.tintK;

    const S = POI.shop;
    captain.root.position.set(S.x - Math.sin(S.ry) * 0.55, heightAt(S.x, S.z) + 0.05, S.z - Math.cos(S.ry) * 0.55);
    captain.root.rotation.y = S.ry;
    cat.root.position.set(POI.cat.x, heightAt(POI.cat.x, POI.cat.z), POI.cat.z);
    cat.root.rotation.y = POI.cat.ry;
    crabs.forEach((c, i) => {
      const a = pal.crabs[i];
      c.actor.root.visible = a !== undefined;
      c.home = c.a = c.to = a ?? 0; c.walking = false;
    });
    flames.visible = !!dress.fire;
    if (dress.fire) { flames.position.copy(dress.fire); fireLight.position.copy(dress.fire).y += 0.9; }
    shopLight.position.copy(dress.shopLight);
    spare.forEach((l, i) => { if (!dress!.lights?.[i]) l.intensity = 0; });
    applyDiorama();
    gfx.renderer.shadowMap.needsUpdate = true;
  }

  function applyDiorama() {
    const k = diorama;
    water.set(k); sky.set(k);
    const rim = k <= 0.001 ? 560 : 420 * Math.pow(DIORAMA_R / 420, k); // đáy ngoài co theo mép biển (water.ts)
    if (!terrain) return;
    terrain.slab.visible = k > 0.001;
    terrain.floor.visible = rim > DIORAMA_R * 1.25; terrain.floor.scale.set(rim / 560, 1, rim / 560);
  }

  const view = {
    group,
    rebuild,
    update(dt: number, now: number, camera: THREE.Camera, env: Env = CALM, agents: readonly FishAgent[] = []) {
      if (built !== ISLE) rebuild();
      const d = dress!;
      time.value = now % 3600;
      const night = ATMOS.night, far = diorama * 2000;
      const fog = gfx.scene.fog as THREE.Fog;
      // sa bàn thường không sương; ngày mù/mưa vẫn phủ nhẹ cho thấy thời tiết
      const haze = Math.min(1, ATMOS.fog + ATMOS.rain * 0.5);
      fog.near = ATMOS.fogNear + far * (1 - haze) + diorama * haze * 65; fog.far = ATMOS.fogFar + far * 1.5 * (1 - haze) + diorama * haze * 170;
      WIND.value = 0.6 + env.wind * 2.4;
      setGlow(2.2 + night * 1.6);
      setLampK(night * 1.65 * (1 - swap));
      meadow!.time.value = time.value; meadow!.amount(ATMOS.grass);
      water.update(now); sky.update(dt, now, ISLE === 'frost' ? night * (1 - ATMOS.overcast) : 0);
      weather.update(now, camera, ISLE === 'frost', diorama);
      splash.update(dt, now); hearts.update(dt, camera);
      camera.getWorldPosition(eye); camera.getWorldDirection(look);
      bolt.update(dt, env.flash, eye, look);
      party.update(dt); bits.update(dt, eye); omen.update(now); ambient.update(dt, eye, diorama);
      CAUSTIC.uCauT.value = time.value; CAUSTIC.uCauK.value = Math.min(1, ATMOS.sunPower / 2.6) * (1 - ATMOS.overcast) * (1 - swap) * (1 - night * 0.6);
      const hidden = diorama > 0.3 || swap > 0;
      reef.update(eye, diorama > 0.3);
      bait.mesh.visible = !hidden;
      if (!hidden) bait.update(dt, (env.day * 24 + env.hour) * 30 % 3600, agents, eye, look);
      wildlife.update(dt, now, env, eye, look, hidden);
      // miệng phun sủi bọt
      if (!hidden && (bubbleT -= dt) <= 0) {
        bubbleT = 0.12;
        const v = reef.vents[Math.floor(Math.random() * reef.vents.length)];
        if (v && v.distanceToSquared(eye) < 500) bits.emit(PUFF, v.x, v.y, v.z, 0, 0.35, 0, Math.min(2.5, -v.y / 0.35), 0.035, -0.02, 0.1, bubble);
      }
      // hải âu: theo cầu cá mồi mà bổ xuống; đêm và mưa to thì đậu ở cọc
      // chập tối (nắng còn thấp dưới 3 độ) đã bay về, sáng nắng lên mới bay đi
      const roost = ATMOS.sunEl < 3 || env.rain > 0.5;
      const tops = d.roost ?? [];
      gulls.mesh.visible = !roost || tops.length > 0;
      gulls.tint(1 - night * 0.6);
      gulls.update(time.value, !hidden && bait.ball.k > 0 ? bait.ball : null, roost, tops, splash.splash);
      d.update?.(dt, now, env);
      d.flora?.update(eye);
      fireLight.intensity = d.fire ? (13 + Math.sin(now * 11) * 1.6 + Math.sin(now * 17.3) * 1.2) * (1 + night * 1.1) : 0;
      shopLight.intensity = 7 * (1 + night * 0.7);
      for (let i = 0; i < spare.length; i++) {
        const src = d.lights?.[i];
        if (!src) continue;
        const l = spare[i];
        src.getWorldPosition(l.position); l.color.copy(src.color); l.intensity = src.intensity; l.distance = src.distance; l.decay = src.decay;
      }
      for (let i = 0; i < d.boats.length; i++) {
        const b = d.boats[i], x = b.position.x, z = b.position.z;
        b.position.y = surfaceY(x, z, now) * 0.9 + Math.sin(now * 1.1 + i * 2) * 0.02;
        b.rotation.x = Math.sin(now * 0.9 + i) * 0.025; b.rotation.z = Math.sin(now * 1.25 + i * 3) * (0.04 + env.wind * 0.05);
      }
      captain.mixer.update(dt); cat.mixer.update(dt);
      catNext -= dt; capNext -= dt;
      if (catBusy > 0 && (catBusy -= dt) <= 0) cat.play('Idle');
      else if (catBusy <= 0 && catNext <= 0) { cat.play('Jump'); catBusy = 1.1; catNext = 8 + Math.random() * 8; }
      if (capBusy > 0 && (capBusy -= dt) <= 0) captain.play('Idle', 0.4);
      else if (capBusy <= 0 && capNext <= 0) { captain.play('Wave', 0.3); capBusy = 1.8; capNext = 11 + Math.random() * 9; }
      for (const c of crabs) {
        if (!c.actor.root.visible) continue;
        c.actor.mixer.update(dt);
        if ((c.wait -= dt) <= 0 && !c.walking) { c.to = c.home + (Math.random() - 0.5) * 0.35; c.walking = true; c.actor.play('Walk'); }
        const r = coastR(c.a) - c.inset;
        if (c.walking) {
          const step = (0.45 / r) * dt, da = c.to - c.a;
          c.a += Math.sign(da) * Math.min(Math.abs(da), step);
          if (Math.abs(c.to - c.a) < 1e-4) { c.walking = false; c.wait = 1 + Math.random() * 3; c.actor.play('Idle'); }
        }
        const x = Math.cos(c.a) * r, z = Math.sin(c.a) * r;
        c.actor.root.position.set(x, heightAt(x, z), z);
        c.actor.root.rotation.y = Math.atan2(x, z); // mặt quay ra biển, bò ngang
      }
    },
    setDiorama(k: number) {
      k = clamp(k, 0, 1);
      if (k === diorama) return;
      diorama = k; applyDiorama();
    },
    setSwap(k: number) {
      k = clamp(k, 0, 1);
      if (k === swap) return;
      swap = k;
      // đảo chìm xuống và thu nhẹ vào giữa; độ sâu nước đi theo nên bọt và vùng nông tan cùng lúc
      const e = k * k * (3 - 2 * k);
      isle.scale.set(1 - 0.3 * e, 1 - 0.5 * e, 1 - 0.3 * e);
      isle.position.y = -18 * e;
      lights.scale.copy(isle.scale); lights.position.copy(isle.position);
      isle.visible = k < 0.995;
      water.uniforms.uSwap.value = e;
      gfx.renderer.shadowMap.needsUpdate = true;
    },
    setOmen: omen.set,
    celebrate: party.celebrate, onShell: undefined as WorldView['onShell'],
    splash: splash.splash, burst: splash.burst,
    ripple: splash.ripple,
    feedCat() { cat.play('Yes'); catBusy = 1.8; catNext = 8; hearts.start(); },
    wild: wildlife.start,
  };
  let catBusy = 0, catNext = 9, capNext = 6, capBusy = 0;
  rebuild();
  view.update(0, 0, gfx.camera);
  gfx.scene.add(group);
  return view;
}
