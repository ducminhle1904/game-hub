// Vòng lặp chính: máy trạng thái câu cá, nối mô phỏng với hình, tiếng và giao diện.
import * as THREE from 'three';
import { clamp, damp, wrap } from '@hub/core/math.ts';
import { loadAssets } from './assets.ts';
import { createAudio } from './audio/index.ts';
import { SEAT_EYE, createBoatView } from './boatview.ts';
import type { BaitId, Boat, Catch, Clock, LegendId, TutorSignal, Fight, HudState, IsleId, Phase, RigState } from './contracts.ts';
import { createFishView } from './fishview.ts';
import { createGfx } from './gfx.ts';
import { createRig } from './rig/index.ts';
import { Player } from './rig/player.ts';
import { atEdge, canLand, mooring, stepBoat } from './sim/boat.ts';
import { castTarget, flight, flightTime, validWater } from './sim/cast.ts';
import { createClock } from './sim/clock.ts';
import { BAITS, RODS, SPECIES } from './sim/data.ts';
import { BUCKET_MAX, addCatch, buyBait, buyBoat, buyChart, buyRod, importSave, loadSave, makeCatch, newSave, sell, spendBait, useBait, useRod } from './sim/economy.ts';
import { createFight } from './sim/fight.ts';
import { ISLES, POI, heightAt, onDeck, setIsle, waveY } from './sim/island.ts';
import { activeLegend, allLegends } from './sim/legends.ts';
import { claimQuest, onCatchQuests, questText, refillQuests } from './sim/quests.ts';
import { createSchool } from './sim/school.ts';
import { createTutor } from './sim/tutor.ts';
import { createUi } from './ui/index.ts';
import { createWorld } from './world/index.ts';

const KEY = 'vinh-hoang-hon', LUCK_SEC = 120, BAIT_KEYS: BaitId[] = ['worm', 'shrimp', 'lure', 'spinner', 'glow'];
const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const loadEl = document.querySelector<HTMLElement>('#load')!;

const assets = await loadAssets((k) => { loadEl.querySelector('b')!.style.width = `${k * 100}%`; });
const moved = importSave(location.hash, localStorage.getItem(KEY));
if (moved.write) localStorage.setItem(KEY, moved.write);
if (moved.clear) history.replaceState(history.state, '', location.pathname + location.search);
const raw = localStorage.getItem(KEY);
let save = loadSave(raw);
setIsle(save.isle); refillQuests(save, Math.random);
const gfx = createGfx(canvas), world = createWorld(assets, gfx), rig = createRig(assets), fishView = createFishView(assets), audio = createAudio(), boatView = createBoatView(assets);
let school = createSchool(); const clock: Clock = createClock(Math.random, { hour: save.hour, weather: save.weather }), env = clock.env, player = new Player(gfx.camera);
const store = () => { save.hour = env.hour; save.weather = env.weather; localStorage.setItem(KEY, JSON.stringify(save)); };
gfx.scene.add(rig.world, fishView.group, boatView.group); gfx.camera.add(rig.root);
// Ghim trên bản đồ, màu khớp chú thích trong ui
const pinGeo = new THREE.ConeGeometry(1.3, 3.4, 6).rotateX(Math.PI), pins = new THREE.Group();
const pin = (color: number) => { const m = new THREE.Mesh(pinGeo, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true })); m.renderOrder = 10; pins.add(m); return m; };
const pinYou = pin(0xee5b3a), pinShop = pin(0xffb938); gfx.scene.add(pins);

// ─── trạng thái ───
let phase: Phase = 'title', back: Phase = 'walk';
let charge = 0, time = 0, fight: Fight | null = null, caught: Catch | null = null;
let luck = 0, dip = 0, dipHold = false, steerMouse = 0, retrieveT = 0, fly: { t: number; dur: number; from: THREE.Vector3; to: { x: number; z: number } } | null = null;
let iso = 1, isoTo = 1, isoSpin = 0, stepDist = 0, fovKick = 0, chargeUp = true, fightCalm = 0;
const lure = new THREE.Vector3(); let lureOut = false;
let boat: Boat | null = save.boat ? mooring() : null, aboard = false, throttle = 0, sailTo: IsleId | null = null, sailT = 0, swapped = false, saveT = 0;
let slowT = 0, slowK = 1, shake = 0, legend: LegendId | null = null, omenSeen: LegendId | null = null, suggestT = 0, endingDue = false, travelled = 0, looked = 0, partyT = 0;
const tutor = createTutor(save);
/** hãm hình: chạy chậm k lần trong sec giây thật */
const slow = (sec: number, k: number) => { slowT = sec; slowK = k; };
const bump = (v: number) => { if (save.settings.shake) shake = Math.max(shake, v); };
const keys = new Set<string>(); let mouseL = false, pausedAt = 0, noLock = false; // noLock: trình duyệt từ chối khoá chuột, chơi bằng kéo chuột
player.pos.set(POI.spawn.x, 1, POI.spawn.z); player.yaw = 0; player.pitch = -0.12;

const ui = createUi(document.querySelector<HTMLElement>('#ui')!, {
  play() { audio.unlock(); audio.play('open'); isoTo = 0; ui.showTitle(false, false); go('walk'); lock(); },
  resume() { ui.showPause(false, save.settings); go(back); lock(); },
  buyRod(id) { trade(buyRod(save, id)); if (save.rod === id) rig.setRod(id); },
  useRod(id) { if (useRod(save, id)) { rig.setRod(id); audio.play('click'); refreshShop(); } },
  buyBait(id, n) { trade(buyBait(save, id, n)); },
  useBait(id) { pickBait(id); refreshShop(); },
  sell(i) { const v = sell(save, i); if (v > 0) { audio.play('coin'); ui.toast(`+${v} xu`, 'good'); learn('sell'); } refreshShop(); },
  keep: () => finishCatch(true), free: () => finishCatch(false),
  close() { ui.showShop(null); ui.showBook(null); ui.showChart(null); if (phase === 'ending') { ui.showEnding(null); isoTo = 0; } go('walk'); lock(); },
  buyBoat() { const ok = buyBoat(save); trade(ok); if (ok) { boat = mooring(); audio.play('horn'); ui.toast('Thuyền đậu cạnh cầu cảng. Lại gần và bấm E để lên.', 'good'); } },
  buyChart(id) { const ok = buyChart(save, id); trade(ok); if (ok) { refillQuests(save, Math.random); ui.toast(`Đã có hải đồ ${ISLES[id].name}`, 'good'); } },
  claim(i) { const v = claimQuest(save, i, Math.random); if (v > 0) { audio.play('coin'); ui.toast(`Thuyền trưởng trả công +${v} xu`, 'good'); } refreshShop(); },
  sail(id) { if (phase === 'chart' && id !== save.isle && save.charts.includes(id)) setSail(id); },
  settings(s) { save.settings = { ...s }; applySettings(); store(); },
  skipTutor() { tutor.skip(); endTutor(); },
  reset() { save = newSave(); store(); location.reload(); },
});
function trade(ok: boolean) { audio.play(ok ? 'buy' : 'click'); if (ok) learn('buy'); if (!ok) ui.toast('Chưa đủ xu', 'bad'); refreshShop(); }
function refreshShop() { store(); if (phase === 'shop') ui.showShop(save); }
function applySettings() { audio.volume(save.settings.sound, save.settings.music); gfx.setQuality(save.settings.quality); gfx.resize(); }
function go(p: Phase) { phase = p; }
function lock() { canvas.requestPointerLock?.()?.catch?.(() => { /* trình duyệt từ chối: vẫn chơi được bằng kéo chuột */ }); }
function learn(e: TutorSignal) {
  if (!tutor.step || !tutor.signal(e)) return;
  if (tutor.step) audio.play('quest', { gain: 0.5 }); else { endTutor(); audio.play('newfish'); ui.toast('Xong bài học đầu! Biển là của bạn.', 'good'); }
}
function endTutor() { save.tutored = true; store(); }
/** Mẹo hiện đúng một lần, lúc gặp lần đầu. */
const LESSONS: Record<string, string> = {
  boat: 'W / S ga và lùi, A / D lái. Dừng lại là quăng câu được. Ra tới mép vịnh, bấm E để mở hải đồ.',
  jump: 'Nó sắp nhảy! Giữ S để hạ cần, không thì dây giật căng và cá dễ tuột lưỡi.',
  dive: 'Nó sắp lặn sâu. Thả chuột ra, giữ cần cao và chờ nó ngoi lên.',
  puff: 'Nó phồng mình lên: cuốn lúc này chỉ tổ đứt dây. Thả chuột và đợi.',
  anchor: 'Nó bám đáy. Đừng giữ lì: nhấp chuột từng nhịp ngắn để cạy nó lên.',
  thrash: 'Nó lắc đầu. Nhấp nhả chuột để kim nằm trong vạch vàng, đừng chùng cũng đừng căng.',
};
let hintT = 0;
/** Dựng sẵn cá của đảo và biên dịch shader để không khựng khi loài mới xuất hiện. */
const prepare = () => { fishView.prepare(Object.values(SPECIES).filter((sp) => sp.isles.includes(save.isle)).map((sp) => sp.id)); gfx.renderer.compile(gfx.scene, gfx.camera); };
function setSail(id: IsleId) { ui.showChart(null); sailTo = id; sailT = 0; swapped = false; isoTo = 1; audio.play('horn'); go('sail'); lock(); }
/** Đổi đảo khi sa bàn đang che: chìm đảo cũ, dựng đảo mới, nổi lên. */
function sailing(dt: number) {
  if (phase !== 'sail' || iso < 1) return;
  sailT += dt; const T = 1.1;
  if (!swapped && sailT >= T) {
    swapped = true; save.isle = sailTo!; setIsle(save.isle); world.rebuild(); prepare(); school = createSchool(); boat = mooring(); aboard = false; throttle = 0;
    player.pos.set(POI.spawn.x, 1, POI.spawn.z); player.yaw = 0; player.pitch = -0.12; store();
  }
  world.setSwap(clamp(swapped ? 2.1 - sailT / T : sailT / T, 0, 1));
  if (sailT > T * 2.5) { world.setSwap(0); sailTo = null; isoTo = 0; go('walk'); }
}
/** Lên / rời thuyền. */
function board() { aboard = true; throttle = 0; player.yaw = -boat!.heading; player.pitch = -0.1; audio.play('board'); teach('boat'); }
function land() { const p = canLand(boat!); if (!p) return; aboard = false; Object.assign(boat!, mooring()); player.pos.set(p.x, 1, p.z); audio.play('board'); }
const inBoat = () => (aboard && boat ? boat : null);
function teach(id: string) { if (save.taught.includes(id)) return; save.taught.push(id); store(); ui.hint(LESSONS[id]); hintT = 9; }
function pickBait(id: BaitId) {
  if (phase !== 'walk' && phase !== 'shop') return;
  if (useBait(save, id)) { rig.setBait(save.bait); audio.play('click'); store(); } else ui.toast(`Hết ${BAITS[id].name.toLowerCase()} rồi`, 'bad');
}

// ─── câu cá ───
function throwLine() {
  const rod = RODS[save.rod]; let c = charge, to = castTarget(player.pos, player.yaw, c, rod);
  while (c > 0 && !validWater(to.x, to.z)) { c = Math.max(0, c - 0.04); to = castTarget(player.pos, player.yaw, c, rod); }
  charge = 0;
  if (!validWater(to.x, to.z)) { ui.toast('Hướng này không có nước đủ sâu', 'info'); go('walk'); return; }
  rig.swing(); audio.play('cast'); fly = { t: 0, dur: flightTime(to.dist), from: rig.tip.clone(), to }; lureOut = true; lure.copy(rig.tip); go('flight'); learn('cast');
}
function reelIn() { lureOut = false; dip = 0; dipHold = false; go('walk'); }
function useUpBait() { const b = save.bait; spendBait(save); if (save.bait !== b) { rig.setBait(save.bait); ui.toast(`Hết ${BAITS[b].name.toLowerCase()}, đổi sang ${BAITS[save.bait].name.toLowerCase()}`, 'info'); } store(); }
function strike() {
  const busy = school.agents.some((a) => a.state === 'approach' || a.state === 'nibble');
  const f = school.strike(); rig.jerk(f ? 1 : 0.5); audio.play('strike');
  if (f) {
    fight = createFight(f, { x: player.pos.x, z: player.pos.z }, RODS[save.rod], Math.random, !!tutor.step);
    dip = 0; dipHold = false; steerMouse = 0; fovKick = 1; useUpBait(); world.splash(f.x, f.z, 0.7); audio.play('splash'); slow(0.22, 0.25); bump(0.6); go('fight'); learn('hook');
    if (SPECIES[f.species].legend) { ui.shout(SPECIES[f.species].name.toLocaleUpperCase('vi')); audio.play('phase'); bump(1.4); }
  } else if (busy) { ui.toast('Giật sớm quá, cá giật mình!', 'bad'); dip = 0; learn('early'); }
}
function endFight(res: 'landed' | 'snapped' | 'escaped') {
  const f = fight!.fish; fight = null; lureOut = false; steerMouse = 0; school.release(f.id, res !== 'landed');
  if (res === 'landed') {
    caught = makeCatch(f); const old = save.log[f.species], isNew = !old, isRecord = !!old && caught.cm > old.bestCm;
    const big = !!SPECIES[f.species].legend; slow(big ? 0.9 : 0.3, 0.3); bump(big ? 1.2 : 0.4); if (big || isNew) world.celebrate(f.x, f.z, big); learn('land');
    world.splash(f.x, f.z, 1); fishView.present(caught, gfx.camera); ui.showCatch(caught, { isNew, isRecord });
    for (const i of onCatchQuests(save, caught, env, save.isle)) { ui.toast(`Xong việc: ${questText(save.quests[i])}. Về sạp nhận thưởng!`, 'good'); audio.play('quest'); } audio.play('land'); if (big) audio.play('legend'); else if (isNew) audio.play('newfish'); go('caught');
    document.exitPointerLock?.();
  } else {
    ui.shout(res === 'snapped' ? 'ĐỨT DÂY!' : 'SỔNG MẤT!'); audio.play(res === 'snapped' ? 'snap' : 'escape'); rig.jerk(0.8); bump(0.7); learn('lose');
    ui.toast(res === 'snapped' ? 'Dây quá căng. Thả chuột sớm hơn khi cá vùng.' : 'Dây chùng quá lâu. Cuốn đều tay hơn nhé.', 'bad'); go('walk');
  }
}
function finishCatch(keep: boolean) {
  if (phase !== 'caught' || !caught) return;
  if (keep && save.bucket.length >= BUCKET_MAX) { ui.toast('Xô đầy rồi! Thả con này hoặc đem bán bớt.', 'bad'); return; }
  const had = save.bucket.length; addCatch(save, caught); // luôn ghi sổ; thả thì lấy lại khỏi xô
  if (!keep) { save.bucket.length = had; luck = Math.max(luck, LUCK_SEC * 0.35); ui.toast(`${SPECIES[caught.species].name} vẫy đuôi cảm ơn. May mắn +`, 'good'); audio.play('splash'); }
  else audio.play('plop');
  store(); caught = null; fishView.present(null, gfx.camera); ui.showCatch(null, { isNew: false, isRecord: false }); go('walk'); learn('keep');
  endingDue ||= !save.ended && allLegends(save);
  if (endingDue) { endingDue = false; aboard = false; if (boat) boat = mooring(); player.pos.set(POI.spawn.x, 1, POI.spawn.z); save.ended = true; store(); isoTo = 1; go('ending'); ui.showEnding(save); world.celebrate(0, -34, true); } else lock();
}

// ─── tương tác ───
const near = (p: { x: number; z: number }, r: number) => Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < r;
function promptText(): string | null {
  if (phase !== 'walk') return null;
  const b = inBoat();
  if (b) return canLand(b) ? 'E · Lên cầu' : atEdge(b) ? 'E · Mở hải đồ' : null;
  if (near(POI.shop, 4)) return 'E · Mở sạp';
  if (near(POI.cat, 1.9)) return save.bucket.length ? 'E · Cho mèo ăn cá' : 'E · Vuốt mèo';
  if (boat && near(boat, 3.2)) return 'E · Lên thuyền';
  return null;
}
function interact() {
  const b = inBoat();
  if (b) { if (canLand(b)) land(); else if (atEdge(b)) { b.speed = 0; audio.play('page'); go('chart'); document.exitPointerLock?.(); ui.showChart(save); } return; }
  if (near(POI.shop, 4)) { audio.play('open'); learn('shop'); go('shop'); document.exitPointerLock?.(); ui.showShop(save); return; }
  if (near(POI.cat, 1.9)) {
    world.feedCat();
    if (!save.bucket.length) { audio.play('purr'); return; }
    let i = 0; save.bucket.forEach((c, k) => { if (c.value < save.bucket[i].value) i = k; });
    const [f] = save.bucket.splice(i, 1); luck = LUCK_SEC; audio.play('meow'); audio.play('purr'); store();
    ui.toast(`Mèo xơi ${SPECIES[f.species].name.toLowerCase()}. Vận may theo bạn 2 phút!`, 'good');
    return;
  }
  if (boat && near(boat, 3.2)) board();
}
function toggleMap() {
  if (phase === 'walk') { isoTo = 1; go('map'); ui.showMap(true); audio.play('open'); }
  else if (phase === 'map') { isoTo = 0; ui.showMap(false); go('walk'); audio.play('click'); }
}
function toggleBook() {
  if (phase === 'walk') { audio.play('page'); go('book'); document.exitPointerLock?.(); ui.showBook(save); }
  else if (phase === 'book') { ui.showBook(null); audio.play('page'); go('walk'); lock(); }
}
const MODAL = new Set<Phase>(['title', 'pause', 'shop', 'caught', 'map', 'chart', 'book', 'sail', 'ending']);
function pause() { if (MODAL.has(phase)) return; if (phase === 'charge') { charge = 0; phase = 'walk'; } back = phase; go('pause'); pausedAt = performance.now(); document.exitPointerLock?.(); mouseL = false; keys.clear(); ui.showPause(true, save.settings); }

addEventListener('keydown', (e) => {
  if (e.repeat) return; keys.add(e.code);
  if (e.code === 'Escape') { if (phase === 'shop' || phase === 'chart') { ui.showShop(null); ui.showChart(null); go('walk'); lock(); } else if (phase === 'book') toggleBook(); else if (phase === 'pause') { if (performance.now() - pausedAt < 300) return; /* cùng một lần nhấn Esc vừa nhả chuột */ ui.showPause(false, save.settings); go(back); lock(); } else if (phase === 'map') toggleMap(); else pause(); }
  else if (e.code === 'KeyM') toggleMap();
  else if (e.code === 'KeyB') toggleBook();
  else if (e.code === 'KeyE') { if (phase === 'walk') interact(); else if (phase === 'caught') finishCatch(true); }
  else if (e.code === 'KeyF' && phase === 'caught') finishCatch(false);
  else if (e.code === 'KeyR' && phase === 'wait') reelIn();
  else if (/^Digit[1-5]$/.test(e.code) && phase === 'walk') pickBait(BAIT_KEYS[+e.code[5] - 1]);
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouseL = false; pause(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); else noLock = false; });
document.addEventListener('pointerlockerror', () => { noLock = true; });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas && !(e.buttons & 1 && e.target === canvas)) return;
  if (phase === 'fight') steerMouse = clamp(steerMouse + e.movementX * 0.005 * save.settings.sens, -1, 1);
  else if (phase === 'walk' || phase === 'charge' || phase === 'wait' || phase === 'flight') player.look(e.movementX, e.movementY, save.settings.sens * (phase === 'wait' ? 0.6 : 1));
});
canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (MODAL.has(phase) && phase !== 'caught' && phase !== 'pause') return;
  if (document.pointerLockElement !== canvas && phase !== 'caught') { lock(); if (!noLock) return; } // cú bấm đầu chỉ để bắt lại chuột
  if (e.button === 2 && phase === 'wait') { rig.jerk(0.25); world.ripple(lure.x, lure.z, 0.8); schoolEvents(school.twitch()); dip = Math.max(dip, 0.25); return; }
  if (e.button !== 0) return; mouseL = true;
  if (phase === 'walk' && iso < 0.02) { if (aboard && Math.abs(boat!.speed) > 1) { ui.toast('Dừng thuyền rồi hãy quăng', 'info'); return; } charge = 0; chargeUp = true; audio.play('charge'); go('charge'); }
  else if (phase === 'wait') { retrieveT = 0; strike(); }
});
addEventListener('mouseup', (e) => { if (e.button !== 0) return; mouseL = false; if (phase === 'charge') throwLine(); });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => gfx.resize());

function schoolEvents(ev: ReturnType<typeof school.update>) {
  for (const { type, fish } of ev) {
    if (type === 'nibble') { learn('nibble'); dip = 0.45; audio.play('nibble'); world.ripple(lure.x, lure.z, 0.6); rig.jerk(0.12); }
    else if (type === 'bite') { dip = 1; dipHold = true; fovKick = 0.6; audio.play('bite'); ui.shout('GIẬT CẦN!'); world.splash(lure.x, lure.z, 0.35); }
    else if (type === 'missed') { dipHold = false; ui.toast(`${SPECIES[fish.species].name} nhả mồi mất rồi`, 'bad'); useUpBait(); }
    else if (type === 'spook') dip = Math.min(dip, 0.2);
  }
}

// ─── camera ───
const ISO = { yaw: 2.456, pitch: -0.635, r: 172, x: 0, y: -6, z: -4 }, fwd = new THREE.Vector3();
const ramp = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function moveCamera(dt: number) {
  const cam = gfx.camera; iso += clamp(isoTo - iso, -dt / 2, dt / 2); isoSpin += dt * (phase === 'title' ? 0.05 : 0.015) * (iso > 0 ? 1 : 0);
  const k = iso * iso * iso * (iso * (iso * 6 - 15) + 10); world.setDiorama(k);
  let fov = 62 - (phase === 'fight' ? 5 : 0) - charge * 3 + fovKick * 4;
  pins.visible = phase === 'map' && k > 0.5;
  if (pins.visible) { const y = Math.sin(time * 3) * 0.5; pinYou.position.set(player.pos.x, player.pos.y + 4 + y, player.pos.z); pinShop.position.set(POI.shop.x, 7.5 - y, POI.shop.z); }
  if (k > 0) {
    // Vòng quanh người chơi rồi lùi ra xa: luôn nhìn về tâm nên không bao giờ quay mặt ra biển trống
    const eye = cam.position, yaw = player.yaw + wrap(ISO.yaw + Math.sin(isoSpin) * 0.5 - player.yaw) * ramp(0.02, 0.62, k), pitch = player.pitch + (ISO.pitch - player.pitch) * ramp(0, 0.35, k), r = ISO.r * k ** 1.5, c = ramp(0.05, 0.8, k);
    fwd.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    eye.set(eye.x + (ISO.x - eye.x) * c, eye.y + (ISO.y - eye.y) * c, eye.z + (ISO.z - eye.z) * c).addScaledVector(fwd, -r);
    cam.rotation.set(pitch, yaw, 0, 'YXZ'); fov += (34 - fov) * k;
  }
  titleShift += ((phase === 'title' || phase === 'ending' ? 0.2 : 0) - titleShift) * damp(3, dt);
  if (titleShift > 0.002) cam.setViewOffset(innerWidth, innerHeight, -titleShift * innerWidth, 0, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset();
  if (Math.abs(cam.fov - fov) > 0.01) { cam.fov += (fov - cam.fov) * (k > 0 ? 1 : damp(9, dt)); cam.updateProjectionMatrix(); }
  if (shake > 0.002) { shake *= Math.exp(-5 * dt); cam.rotation.x += Math.sin(time * 71) * shake * 0.012; cam.rotation.y += Math.sin(time * 57 + 2) * shake * 0.012; cam.rotation.z = Math.sin(time * 63 + 4) * shake * 0.01; }
  cam.updateMatrixWorld();
}
let titleShift = 0.2;
function aimAt(x: number, y: number, z: number, dt: number, speed: number, offYaw = 0) {
  const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz);
  player.yaw += wrap(Math.atan2(-dx, -dz) + offYaw - player.yaw) * damp(speed, dt);
  player.pitch += (Math.atan2(y - player.pos.y - 1.65, d) - player.pitch) * damp(speed, dt);
}

// ─── vòng lặp ───
const rs: RigState = { phase, charge: 0, lure: null, tension: 0, reeling: false, steer: 0, lower: false, dip: 0, walk: 0, aboard: false };
const hs: HudState = { phase, coins: 0, bucket: 0, rod: RODS.bamboo, bait: BAITS.worm, baitLeft: 0, charge: 0, castDist: 0, fight: null, prompt: null, luck: 0, env, isle: save.isle, quests: save.quests, boatSpeed: null, tutor: null };
const tv: NonNullable<HudState['tutor']> = { step: tutor.step!, x: 0, y: 0, off: false, show: false }, tp = new THREE.Vector3();
/** Chiếu đích hướng dẫn lên màn hình, kẹp vào mép nếu ở ngoài khung. */
function pointTutor() {
  if (!tutor.step || phase === 'title') { hs.tutor = null; return; }
  tv.step = tutor.step; hs.tutor = tv; tv.show = false; const t = tutor.step.target;
  if (t === 'shop') tp.set(POI.shop.x, 3.4, POI.shop.z);
  else if (t === 'lure' && lureOut) tp.set(lure.x, 0.6, lure.z);
  else if (t === 'fish') {
    let best = 40;
    for (const a of school.agents) { const d = Math.hypot(a.x - player.pos.x, a.z - player.pos.z); if (d > 4 && d < best && SPECIES[a.species].rarity === 1) { best = d; tp.set(a.x, 0.3, a.z); } }
    if (best === 40) return;
  } else return;
  tp.applyMatrix4(gfx.camera.matrixWorldInverse); const behind = tp.z > 0, side = Math.sign(tp.x || 1); tp.applyMatrix4(gfx.camera.projectionMatrix);
  const x = behind ? side : tp.x, y = behind ? 0 : tp.y; tv.off = behind || Math.abs(x) > 0.92 || Math.abs(y) > 0.85;
  tv.x = clamp(x, -0.92, 0.92) / 2 + 0.5; tv.y = 0.5 - clamp(y, -0.6, tv.off ? 0.5 : 0.85) / 2; tv.show = phase === 'walk' || phase === 'charge' || phase === 'wait';
}
const move = { x: 0, y: 0 }, hooked = new THREE.Vector3();
const axis = (a: string, b: string, c: string, d: string) => (keys.has(a) || keys.has(b) ? 1 : 0) - (keys.has(c) || keys.has(d) ? 1 : 0);

/** Huyền thoại, tín hiệu hướng dẫn và chất lượng tự động. */
function watch(real: number, dt: number) {
  legend = activeLegend(save, env, save.isle); const om = school.omen;
  if (om) { ov.x = om.x; ov.z = om.z; ov.k = om.k * (fight || phase === 'caught' ? 0.3 : 1); ov.color = SPECIES[om.id].legend!.tint; } world.setOmen(om ? ov : null);
  if (!om) omenSeen = null; else if (om.k > 0.3 && omenSeen !== om.id) { omenSeen = om.id; audio.play('omen'); ui.toast('Ngoài khơi có xoáy nước lạ…', 'info'); }
  if (phase === 'ending' && (partyT += real) > 3.2) { partyT = 0; world.celebrate((Math.random() - 0.5) * 50, -34 + Math.random() * 20, true); audio.play('firework', { gain: 0.5 }); }
  if (tutor.step && phase === 'walk' && iso === 0) { travelled += player.speed * dt; if (travelled > 3) learn('move'); if (Math.abs(player.yaw) > 0.05) looked += dt; if (looked > 0.6) learn('look'); }
  if (save.settings.auto && (suggestT += real) > 2) { suggestT = 0; const q = gfx.suggest(); if (q && q !== save.settings.quality) { save.settings.quality = q; gfx.setQuality(q); store(); } }
}
const ov = { x: 0, z: 0, k: 0, color: 0 };
function step(real: number) {
  const dt = slowT > 0 ? real * slowK : real; slowT = Math.max(0, slowT - real);
  const playing = phase !== 'pause';
  if (playing) {
    time += dt; luck = Math.max(0, luck - dt); fovKick *= Math.exp(-6 * dt); if (hintT > 0 && (hintT -= dt) <= 0) ui.hint(null);
    const free = phase === 'walk' || phase === 'charge';
    move.x = free ? axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') : 0; move.y = free ? axis('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown') : 0;
    if (phase === 'charge') { move.x *= 0.4; move.y *= 0.4; charge += (chargeUp ? 1 : -1) * dt / 1.15; if (charge >= 1) { charge = 1; chargeUp = false; } if (charge <= 0.05 && !chargeUp) chargeUp = true; }
    if (phase === 'shop') aimAt(POI.shop.x, 1.9, POI.shop.z, dt, 5, -0.42);
    if (phase === 'fight' && fight) aimAt(fight.fish.x, 0.1, fight.fish.z, dt, 3.2, 0);
    for (const e of clock.update(dt)) { if (e === 'thunder') audio.play('thunder'); }
    if ((saveT += dt) > 20) { saveT = 0; store(); }
    const b = inBoat();
    if (b) {
      throttle = phase === 'walk' && iso < 0.4 ? move.y : 0; const h = b.heading;
      stepBoat(b, dt, throttle, throttle || Math.abs(b.speed) > 0.2 ? move.x : 0, env.wind);
      player.yaw -= wrap(b.heading - h); player.seat(b.x, waveY(b.x, b.z, time) + SEAT_EYE, b.z);
    } else player.update(dt, move, keys.has('ShiftLeft'), !free || iso > 0.4);
    sailing(dt);
    if (!b) stepDist += player.speed * dt; if (stepDist > 1.9) { stepDist = 0; audio.play(onDeck(player.pos.x, player.pos.z) ? 'stepWood' : 'step', { gain: 0.5 }); }

    if (phase === 'flight' && fly) {
      fly.t += dt; const k = Math.min(1, fly.t / fly.dur), p = flight(fly.from, fly.to, k); lure.set(p.x, p.y, p.z);
      if (k >= 1) { fly = null; world.splash(lure.x, lure.z, 0.4); world.ripple(lure.x, lure.z, 1); audio.play('plop'); school.splash(lure.x, lure.z); go('wait'); }
    }
    const waiting = phase === 'wait';
    schoolEvents(school.update(dt, waiting ? { x: lure.x, z: lure.z, bait: save.bait } : null, luck > 0 ? 1 : 0, env, player.pos, legend, !!tutor.step));
    watch(real, dt);
    if (waiting) {
      if (!dipHold) dip *= Math.exp(-5 * dt);
      lure.y = waveY(lure.x, lure.z, time);
      // giữ chuột trái khi không có cá để ý: thu dây
      const busy = school.agents.some((a) => a.state === 'approach' || a.state === 'nibble' || a.state === 'bite');
      retrieveT = mouseL && !busy ? retrieveT + dt : 0; if (retrieveT > 0.4) reelIn();
    }
    if (phase === 'fight' && fight) {
      const steer = clamp(axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') + steerMouse, -1, 1), lower = keys.has('KeyS') || keys.has('ArrowDown') || keys.has('Space');
      steerMouse *= Math.exp(-1.1 * dt); const f = fight; rs.steer = steer; rs.lower = lower;
      for (const e of f.step(dt, { reel: mouseL, steer, lower })) {
        if (e === 'warn') { audio.play('warn'); const a = f.warn?.action; if (a && a in LESSONS) teach(a); }
        else if (e === 'phase') { ui.shout('NÓ NỔI GIẬN!'); audio.play('phase'); world.splash(f.fish.x, f.fish.z, 1); bump(1.2); slow(0.35, 0.35); rig.jerk(0.6); }
        else if (e === 'jump') { fishView.jump(); world.splash(f.fish.x, f.fish.z, 0.9); audio.play('jump'); }
        else if (e === 'pull' || e === 'dive' || e === 'puff') { world.splash(f.fish.x, f.fish.z, 0.45); audio.play('splash', { gain: 0.6 }); rig.jerk(0.2); }
        else if (e === 'tired') audio.play('newfish', { gain: 0.35, rate: 1.4 });
      }
      hooked.set(f.fish.x, f.fish.y, f.fish.z); lure.set(f.fish.x, Math.max(-0.35, f.fish.y), f.fish.z);
      if ((fightCalm += dt) > 0.35) { fightCalm = 0; world.ripple(f.fish.x, f.fish.z, 0.9); }
      if (f.result) { endFight(f.result); rs.steer = 0; rs.lower = false; }
    }
  }
  moveCamera(playing ? real : 0);
  const mode: Phase = iso > 0.03 ? (phase === 'title' ? 'title' : 'map') : phase === 'pause' ? back : phase;
  rs.phase = mode; rs.charge = charge; rs.lure = lureOut ? lure : null; rs.tension = fight?.tension ?? 0; rs.reeling = !!fight && mouseL; rs.dip = dip; rs.walk = aboard ? 0 : player.speed; rs.aboard = aboard;
  rig.update(playing ? dt : 0, time, rs);
  fishView.update(playing ? dt : 0, time, school.agents, fight, fight ? hooked : null);
  gfx.setEnv(env); world.update(playing ? dt : 0, time, gfx.camera, env); boatView.update(playing ? dt : 0, time, boat, aboard, throttle);
  const rod = RODS[save.rod];
  hs.phase = phase === 'walk' && iso > 0.03 ? 'title' : phase; hs.coins = save.coins; hs.bucket = save.bucket.length; hs.rod = rod; hs.bait = BAITS[save.bait]; hs.baitLeft = save.bait === 'worm' ? Infinity : save.baits[save.bait];
  hs.charge = charge; hs.castDist = phase === 'charge' ? castTarget(player.pos, player.yaw, charge, rod).dist : 0; hs.fight = fight; hs.prompt = promptText(); hs.luck = luck / LUCK_SEC;
  hs.isle = save.isle; hs.quests = save.quests; hs.boatSpeed = aboard ? Math.abs(boat!.speed) : null;
  pointTutor(); ui.update(real, hs);
  audio.update(dt, { reel: fight && mouseL && playing ? rod.reel : 0, tension: playing ? (fight?.tension ?? 0) : 0, shore: 1 - clamp(Math.abs(heightAt(player.pos.x, player.pos.z)) / 3, 0, 0.7), map: iso > 0.5, env, isle: save.isle, boat: aboard ? Math.min(1, Math.abs(boat!.speed) / 7) : 0, mood: phase === 'ending' ? 3 : fight ? (SPECIES[fight.fish.species].legend ? 2 : 1) : 0 });
}

let last = performance.now();
function frame(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); gfx.render(dt); requestAnimationFrame(frame); }

rig.setRod(save.rod); rig.setBait(save.bait); applySettings(); ui.showTitle(true, !!raw);
prepare();
requestAnimationFrame((t) => { last = t; frame(t); loadEl.style.opacity = '0'; setTimeout(() => loadEl.remove(), 700); document.title = import.meta.env.DEV && location.search.includes('test') ? 'ready' : document.title; });
if (import.meta.env.DEV) Object.assign(window, { game: { player, get school() { return school; }, gfx, lure, env, clock, tutor, world, get legend() { return legend; }, get boat() { return boat; }, get aboard() { return aboard; }, get iso() { return iso; }, get phase() { return phase; }, get save() { return save; }, get fight() { return fight; }, get caught() { return caught; } } });
