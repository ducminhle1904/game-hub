// Hai nơi và menu: dựng cảnh, chỉ hiện một nơi một lúc, camera menu bay giữa các góc, nạp trước để không khựng giữa trận.
import * as THREE from 'three';
import { clamp, smooth } from '@hub/core/math.ts';
import type { MapData } from '../../shared/map.ts';
import { buildShip } from '../../shared/ship.ts';
import { F } from '../../shared/types.ts';
import type { World } from '../../shared/world.ts';
import type { CampState, Place, SnapFoe, SnapLoad, SnapPlayer } from '../../shared/types.ts';
import type { ActorsApi, CampApi, CineApi, Frame, FxApi, MenuSpot, PropsApi, ShipStageApi, StageApi, Tag, UIApi } from './contracts.ts';
import { Actors } from './render/actors.ts';
import { bendPoint } from './render/bend.ts';
import { Camp } from './render/camp.ts';
import { Cine } from './render/cine.ts';
import { Fx } from './render/fx.ts';
import { Gfx } from './render/gfx.ts';
import { Props } from './render/props.ts';
import { ShipStage, SHIP_FOV } from './render/shipstage.ts';
import { Stage } from './render/stage.ts';

const SPOT_FLY = 0.8;
const CAST = new Map([[1, 0], [2, 1], [3, 2]]);

export function createViews(canvas: HTMLCanvasElement) {
  const gfx = new Gfx(canvas);
  const stage: StageApi = new Stage(), camp: CampApi = new Camp(), props: PropsApi = new Props(), deck: ShipStageApi = new ShipStage(), cine: CineApi = new Cine();
  const actors: ActorsApi = new Actors(), fx: FxApi = new Fx();
  gfx.scene.add(stage.root, camp.root, props.root, deck.root, cine.root, actors.root, fx.root);

  /** nơi đang hiện */
  function show(place: Place | 'none'): void {
    stage.root.visible = camp.root.visible = props.root.visible = place === 'reu';
    deck.root.visible = place === 'ship';
  }
  show('none');

  /**
   * Mồi một nơi: ngay trước khung thật kế tiếp, vẽ một khung có mọi vật của nơi đó (kể cả đang ẩn) để shader,
   * bóng và buffer lên GPU lúc còn màn tải. `compileAsync` không đủ: biên dịch sai biến thể và bỏ pass bóng.
   */
  let priming: { place: Place | 'cine'; done: () => void } | null = null;
  const draw = gfx.render.bind(gfx);
  gfx.render = (dt, focus) => {
    if (priming) {
      const was: [THREE.Object3D, boolean, boolean][] = [];
      gfx.scene.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); });
      // lượt đổ bóng dùng bộ đèn của khung TRƯỚC: phim từ không gian đáp xuống Rêu nên phải mồi cả cặp đó
      if (priming.place === 'reu') { show('none'); cine.root.visible = false; draw(dt, focus); }
      // phim chiếu ở hai bộ đèn: ngoài không gian ('cine', mồi ở màn tải) và trên Rêu (mồi cùng Rêu)
      show(priming.place === 'cine' ? 'none' : priming.place); cine.root.visible = priming.place !== 'ship';
      // nhóm đang ẩn mà chứa đèn thì để yên: bật lên là đổi số đèn, ra một biến thể shader khác
      const lit = (o: THREE.Object3D): boolean => (o as THREE.Light).isLight || o.children.some(lit);
      const open = (o: THREE.Object3D): void => {
        if (o === deck.root || o === cine.root || o === stage.root || o === camp.root || o === props.root) { if (!o.visible) return; } else if (!o.visible && lit(o)) return;
        o.visible = true; o.frustumCulled = false;
        o.children.forEach(open);
      };
      gfx.scene.children.forEach(open);
      draw(dt, focus);
      if (priming.place === 'reu') draw(dt, focus);
      for (const [o, v, c] of was) { o.visible = v; o.frustumCulled = c; }
      priming.done(); priming = null;
    }
    draw(dt, focus);
  };
  const origin = { x: 0, y: 0, z: 0 };
  const prime = (place: Place | 'cine'): Promise<void> => new Promise((done) => {
    priming = { place, done };
    // lúc đang tải chưa ai gọi render: tự vẽ. Có khung của main chạy trước thì nó đã mồi rồi.
    requestAnimationFrame(() => { if (priming) gfx.render(0, origin); });
  });

  // dựng tuần tự: hai lần build chồng nhau là hỏng cảnh
  let queue: Promise<void> = Promise.resolve(), deckSeed = -1, reuSeed = -1;
  const chain = (job: () => Promise<void>): Promise<void> => (queue = queue.then(job, job));
  const buildDeck = (seed: number, progress?: (k: number) => void) => chain(async () => {
    if (seed === deckSeed) return;
    deckSeed = -1;
    // build không tự dọn tàu cũ: không gọi dispose thì mỗi lượt chồng thêm một tàu
    deck.dispose();
    await deck.build(buildShip(seed), progress);
    await prime('ship');
    deckSeed = seed;
  });
  const buildReu = (map: MapData, progress: (k: number) => void = () => {}) => chain(async () => {
    if (map.seed === reuSeed) return;
    reuSeed = -1;
    await stage.build(map, (k) => progress(k * 0.6));
    await camp.build(map, (k) => progress(0.6 + k * 0.25));
    await props.build(map, (k) => progress(0.85 + k * 0.15));
    await prime('reu');
    reuSeed = map.seed;
  });

  /** vẽ một khung có đủ người, bốn loại quái, bốn món nặng và hiệu ứng, lúc còn ở màn tải */
  async function warm(seed: number, progress: (k: number) => void): Promise<void> {
    await Promise.all([actors.load(), cine.load()]);
    await buildDeck(seed, progress);
    deck.sync(null);
    show('ship');
    const at = deck.heroes[0], p = { x: at.x, y: 0, z: at.z };
    const players: SnapPlayer[] = [0, 1, 2, 3].map((i) => ({ id: i + 1, x: p.x + i, y: 0, z: p.z, yaw: 0, pit: 0, vx: 0, vz: 0, f: 0, hp: 100, o2: 100, en: 100 }));
    const foes: SnapFoe[] = [0, 1, 2, 3].map((k) => ({ id: k + 1, k, x: p.x + k, y: 0, z: p.z + 2, yaw: 0, st: 0, hp: 1 }));
    const loads: SnapLoad[] = [0, 1, 2, 3].map((k) => ({ k, x: p.x + k, y: 0, z: p.z + 4, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: 0 }));
    actors.cast(new Map([[1, 0], [2, 1], [3, 2], [4, 3]]));
    actors.update({ players, foes, loads, me: 1 }, 1 / 60);
    fx.bolt(p, { x: p.x, y: 1, z: p.z + 3 }, 'foe'); fx.splat(p); fx.dust(p); fx.land(p); fx.boom(p, 2); fx.ring(p, 2, 1);
    fx.lob('spit', p, p, 1, 1); fx.lob('boom', p, p, 1, 1); fx.chips(p, '#ffffff'); fx.sparkle(p, '#ffffff'); fx.steam(p); fx.dock(p);
    deck.shot('deck', 0, gfx.camera.aspect, pos, look);
    gfx.camera.position.copy(pos); gfx.camera.lookAt(look);
    fx.update(1 / 60, gfx.camera);
    await gfx.renderer.compileAsync(gfx.scene, gfx.camera);
    gfx.render(1 / 60, p);
    actors.clear();
    for (let i = 0; i < 100; i++) fx.update(0.1, gfx.camera);
    await chain(() => prime('cine'));
  }

  // ── menu: ba phi hành gia trong tàu ──
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), fromPos = new THREE.Vector3(), fromLook = new THREE.Vector3(), at = new THREE.Vector3(), aim = new THREE.Vector3(), proj = new THREE.Vector3();
  let spot: MenuSpot = 'deck', fly = 1, t = 0, chosen = -1;
  const still: Frame = { players: [], foes: [], loads: [], me: 0 };
  const hots: { spot: MenuSpot; x: number; y: number }[] = [];
  function project(x: number, y: number, z: number): boolean {
    proj.set(x, y, z);
    bendPoint(proj, gfx.camera.position).project(gfx.camera);
    const front = proj.z < 1;
    proj.x = ((proj.x + 1) / 2) * innerWidth; proj.y = ((1 - proj.y) / 2) * innerHeight;
    return front;
  }
  function menu(ui: UIApi, now: number, dt: number): void {
    t += dt; fly = Math.min(1, fly + dt / SPOT_FLY);
    const cam = gfx.camera;
    deck.shot(spot, t, cam.aspect, pos, look);
    const k = smooth(0, 1, fly);
    at.lerpVectors(fromPos, pos, k); aim.lerpVectors(fromLook, look, k);
    if (fly >= 1) { at.copy(pos); aim.copy(look); }
    cam.position.copy(at); cam.lookAt(aim);
    if (cam.fov !== SHIP_FOV) { cam.fov = SHIP_FOV; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    still.players.length = 0;
    deck.heroes.forEach((h, i) => still.players.push({ id: i + 1, x: h.x, y: h.y, z: h.z, yaw: h.yaw, pit: 0, vx: 0, vz: 0, f: 0, hp: 100, o2: 100, en: 100 }));
    deck.update(now, dt, now, cam.position, still.players);
    actors.cast(CAST);
    actors.update(still, dt);
    // con vừa chọn vẫy tay chào
    if (chosen !== ui.prefs.crew) actors.wave((chosen = ui.prefs.crew) + 1);
    hots.length = 0;
    for (const s of ['helm', 'radio', 'locker', 'panel'] as const) {
      const h = deck.hot[s], seen = project(h.x, h.y, h.z);
      hots.push({ spot: s, x: seen ? proj.x : -999, y: proj.y });
    }
    // nhãn tên dưới chân con đang chọn
    const h = deck.heroes[ui.prefs.crew];
    if (spot === 'deck' && project(h.x, h.y, h.z)) hots.push({ spot: 'deck', x: proj.x, y: proj.y });
    ui.hot(hots);
  }
  // ── nhãn tên đồng đội ──
  const tags: Tag[] = [];
  function mates(world: World, players: readonly SnapPlayer[], me: number, name: (id: number) => string, color: (id: number) => string): Tag[] {
    tags.length = 0;
    const W = innerWidth, H = innerHeight, cam = gfx.camera.position;
    for (const p of players) {
      if (p.id === me) continue;
      proj.set(p.x, p.y + 2.1, p.z);
      const dx = proj.x - cam.x, dy = proj.y - cam.y, dz = proj.z - cam.z, d = Math.hypot(dx, dy, dz);
      const seen = d < 1 || world.rayGround(cam, { x: dx / d, y: dy / d, z: dz / d }, d) > d - 0.6;
      bendPoint(proj, cam).applyMatrix4(gfx.camera.matrixWorldInverse);
      const behind = proj.z > 0;
      proj.applyMatrix4(gfx.camera.projectionMatrix);
      let x = ((proj.x + 1) / 2) * W, y = ((1 - proj.y) / 2) * H;
      // người ngoài màn hình: mũi tên nằm ở mép, tránh ba lô và la bàn phía dưới
      if (behind) { x = proj.x > 0 ? -100 : W + 100; y = H * 0.6; }
      else if (x < 0 || x > W || y > H) y = clamp(y, H * 0.15, H * 0.6);
      tags.push({ id: p.id, name: name(p.id), color: color(p.id), x, y, down: !!(p.f & F.DOWN), seen });
    }
    return tags;
  }
  return {
    tags: mates,
    gfx, stage, camp, props, deck, cine, actors, fx, show, buildDeck, buildReu, warm, menu,
    get reuReady() { return reuSeed; }, get deckReady() { return deckSeed; },
    /** bay tới góc máy khác của menu */
    spot(s: MenuSpot): void { if (s === spot) return; fromPos.copy(gfx.camera.position); fromLook.copy(aim); spot = s; fly = 0; },
    /** vào menu: tàu còn lành */
    enterMenu(): void { actors.clear(); deck.sync(null); show('ship'); spot = 'deck'; fly = 1; chosen = -1; },
    /** con phi hành gia dưới con trỏ ở menu, -1 = không */
    hero(x: number, y: number): number {
      let best = -1, bd = Infinity;
      for (const p of still.players) {
        if (!project(p.x, p.y + 0.9, p.z)) continue;
        const tall = innerHeight * 0.2, d = Math.abs(x - proj.x);
        if (d < tall * 0.45 && Math.abs(y - proj.y) < tall && d < bd) { bd = d; best = p.id - 1; }
      }
      return best;
    },
    sync(s: CampState, first: boolean): void {
      if (s.place === 'ship') deck.sync(s);
      else { camp.sync(s, first); props.sync(s, first); }
    },
  };
}
export type Views = ReturnType<typeof createViews>;
