// Vòng lặp chính: máy trạng thái câu cá, nối mô phỏng với hình, tiếng và giao diện.
import * as THREE from 'three';
import { loadProfile, saveProfile, visit } from '@hub/core/profile.ts';
import { clamp, damp, wrap } from '@hub/core/math.ts';
import { loadAssets } from './assets.ts';
import { createAudio } from './audio/index.ts';
import { EMOTES, GIANT, HELP_R, SCOOP_DIST, SCOOP_R, SCOOP_STAMINA, SEND } from '../shared/coop.ts';
import type { CoopEvent, PState, Pose } from '../shared/coop.ts';
import { SEAT_EYE, createBoatView, seatOf } from './boatview.ts';
import type { Angler, BaitId, Boat, Catch, Clock, FishAgent, LegendId, TutorSignal, Fight, HudState, IsleId, Phase, RigState } from './contracts.ts';
import { createFishView } from './fishview.ts';
import { createGfx } from './gfx.ts';
import { createCoopUi } from './coop/ui.ts';
import { createCrewView } from './coop/view.ts';
import { createSession } from './coop/session.ts';
import { MATE_COLORS } from './coop/contracts.ts';
import type { CoopHud } from './coop/contracts.ts';
import { createRig } from './rig/index.ts';
import { Player } from './rig/player.ts';
import { atEdge, canLand, mooring, stepBoat } from './sim/boat.ts';
import { castTarget, flight, flightTime, validWater } from './sim/cast.ts';
import { createClock } from './sim/clock.ts';
import { BAITS, RODS, SPECIES } from './sim/data.ts';
import { BUCKET_MAX, addCatch, buyBait, buyBoat, buyChart, buyRod, importSave, loadSave, makeCatch, newSave, sell, spendBait, useBait, useRod } from './sim/economy.ts';
import { createFight } from './sim/fight.ts';
import { ISLES, POI, heightAt, onDeck, setIsle, waveY } from './sim/island.ts';
import { LEGEND_IDS, activeLegend, allLegends } from './sim/legends.ts';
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
let school = createSchool(); let isle: IsleId = save.isle; const me: Angler = { id: 1, x: 0, z: 0, lure: null, luck: 0 }, anglers = [me]; const solo: Clock = createClock(Math.random, { hour: save.hour, day: save.day, weather: save.weather }); let clock: Clock = solo, env = clock.env; const player = new Player(gfx.camera);
const store = () => { save.hour = solo.env.hour; save.day = solo.env.day; save.weather = solo.env.weather; localStorage.setItem(KEY, JSON.stringify(save)); };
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
// ─── chơi chung ───
const coop = createSession({ profile: loadProfile, bait: () => save.bait, joined, left, reconnected: () => dropAction(), events: onEvent, chat: onChat, room: onRoom });
const crew = createCrewView(assets); let crewReady: Promise<void> | null = null;
/** id người mình kéo cùng; id chủ thuyền mình đi nhờ; 0 = không */
let helping = 0, ride = 0, lobby = false, sendT = 0, listT = 0, striking = 0, chumWait = 0, sailed = 0, giantT = 0, offIsle = 0, carry = 0;
const rideBoat: Boat = { x: 0, z: 0, heading: 0, speed: 0 };
const mateOf = (id: number) => coop.mates.find((o) => o.id === id);
const nameOf = (id: number) => coop.room?.players.find((o) => o.id === id)?.name ?? 'Ai đó';
const orderOf = (id: number) => Math.max(0, coop.room?.players.findIndex((o) => o.id === id) ?? 0);
const colorOf = (id: number) => MATE_COLORS[orderOf(id) % MATE_COLORS.length];
/** Về đầu cầu. Chơi chung thì mỗi người một chỗ, không thì hiện ra ngay trong đầu bạn mình. */
const SPOTS = [[0, 0], [0.9, 1.3], [-0.9, 1.3], [0, 2.6]] as const;
function toSpawn() { const [x, z] = SPOTS[coop.on ? orderOf(coop.id) % 4 : 0]; player.pos.set(POI.spawn.x + x, 1, POI.spawn.z + z); }
const myLine = () => coop.shared?.giant?.lines.find((l) => l.id === coop.id);
const busyFish = (bite: boolean) => school.agents.some((a) => a.by === me.id && (a.state === 'approach' || a.state === 'nibble' || (bite && a.state === 'bite')));
/** hãm hình: chạy chậm k lần trong sec giây thật */
const slow = (sec: number, k: number) => { if (coop.on) return; slowT = sec; slowK = k; }; // chơi chung thì không làm chậm thời gian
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
  close() { if (phase === 'map') return toggleMap(); ui.showShop(null); ui.showBook(null); ui.showChart(null); if (phase === 'ending') { ui.showEnding(null); isoTo = 0; } go('walk'); lock(); },
  buyBoat() { const ok = buyBoat(save); trade(ok); if (ok) { boat = mooring(); audio.play('horn'); ui.toast('Thuyền đậu cạnh cầu cảng. Lại gần và bấm E để lên.', 'good'); } },
  buyChart(id) { const ok = buyChart(save, id); trade(ok); if (ok) { refillQuests(save, Math.random); ui.toast(`Đã có hải đồ ${ISLES[id].name}. Bấm M để đi.`, 'good'); } },
  coop() { audio.unlock(); audio.play('open'); openLobby(); },
  claim(i) { const v = claimQuest(save, i, Math.random); if (v > 0) { audio.play('coin'); ui.toast(`Thuyền trưởng trả công +${v} xu`, 'good'); } refreshShop(); },
  sail(id) {
    if ((phase !== 'chart' && phase !== 'map') || id === isle || !save.boat || !save.charts.includes(id)) return;
    if (!coop.on) return setSail(id);
    ui.showChart(null); ui.showMap(null); isoTo = 0; coop.send({ t: 'sail', isle: id }); go('walk'); lock();
  },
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
  if (coop.on || !tutor.step || !tutor.signal(e)) return;
  if (tutor.step) audio.play('quest', { gain: 0.5 }); else { endTutor(); audio.play('newfish'); ui.toast('Xong bài học đầu! Biển là của bạn.', 'good'); }
}
function endTutor() { save.tutored = true; store(); }
/** Mẹo hiện đúng một lần, lúc gặp lần đầu. */
const LESSONS: Record<string, string> = {
  boat: 'W / S ga và lùi, A / D lái. Dừng lại là quăng câu được. Muốn sang đảo khác thì bấm M.',
  jump: 'Nó sắp nhảy! Giữ S để hạ cần, không thì dây giật căng và cá dễ tuột lưỡi.',
  dive: 'Nó sắp lặn sâu. Thả chuột ra, giữ cần cao và chờ nó ngoi lên.',
  puff: 'Nó phồng mình lên: cuốn lúc này chỉ tổ đứt dây. Thả chuột và đợi.',
  anchor: 'Nó bám đáy. Đừng giữ lì: nhấp chuột từng nhịp ngắn để cạy nó lên.',
  thrash: 'Nó lắc đầu. Nhấp nhả chuột để kim nằm trong vạch vàng, đừng chùng cũng đừng căng.',
};
let hintT = 0;
/** Dựng sẵn cá của đảo và biên dịch shader để không khựng khi loài mới xuất hiện. */
const prepare = () => { fishView.prepare(Object.values(SPECIES).filter((sp) => sp.isles.includes(isle)).map((sp) => sp.id)); gfx.renderer.compile(gfx.scene, gfx.camera); };
function setSail(id: IsleId) { ui.showChart(null); ui.showMap(null); sailTo = id; sailT = 0; swapped = false; isoTo = 1; audio.play('horn'); go('sail'); lock(); }
/** Dựng đảo mới và đưa mình về cầu. save.isle chỉ đổi sang đảo mình có hải đồ. */
function arrive(id: IsleId) {
  isle = id; if (save.charts.includes(id)) save.isle = id;
  setIsle(id); world.rebuild(); prepare(); school = coop.on ? coop.school : createSchool(); boat = save.boat ? mooring() : null; aboard = false; ride = 0; throttle = 0;
  toSpawn(); player.yaw = 0; player.pitch = -0.12; store();
}
/** Đổi đảo khi sa bàn đang che: chìm đảo cũ, dựng đảo mới, nổi lên. */
function sailing(dt: number) {
  if (phase !== 'sail' || iso < 1) return;
  sailT += dt; const T = 1.1;
  if (!swapped && sailT >= T) {
    swapped = true; arrive(sailTo!);
  }
  world.setSwap(clamp(swapped ? 2.1 - sailT / T : sailT / T, 0, 1));
  if (sailT > T * 2.5) { world.setSwap(0); sailTo = null; isoTo = 0; go('walk'); }
}
/** Lên / rời thuyền. */
function board() { aboard = true; throttle = 0; player.yaw = -boat!.heading; player.pitch = -0.1; audio.play('board'); teach('boat'); }
function land() { const p = canLand(boat!); if (!p) return; aboard = false; Object.assign(boat!, mooring()); player.pos.set(p.x, 1, p.z); audio.play('board'); }
const inBoat = () => (aboard && boat ? boat : null);
/** Ngồi vào thuyền `b`; sx, sz = chỗ ngồi theo thân thuyền, up = nhổm cao thêm. */
function sitIn(b: Boat, sx: number, sz: number, up = 0) {
  const s = Math.sin(b.heading), c = Math.cos(b.heading);
  player.seat(b.x + s * sz - c * sx, waveY(b.x, b.z, time) + SEAT_EYE + up, b.z - c * sz - s * sx);
}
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
function reelIn() { if (coop.on) coop.send({ t: 'reel' }); lureOut = false; dip = 0; dipHold = false; go('walk'); }
function useUpBait() { const b = save.bait; spendBait(save); if (save.bait !== b) { rig.setBait(save.bait); ui.toast(`Hết ${BAITS[b].name.toLowerCase()}, đổi sang ${BAITS[save.bait].name.toLowerCase()}`, 'info'); } store(); }
function strike() {
  const busy = busyFish(false);
  const f = school.strike(me.id); rig.jerk(f ? 1 : 0.5); audio.play('strike');
  if (coop.on) striking = 1; // chờ server báo 'hooked'
  else if (f) hook(f); else if (busy) early();
}
function early() { ui.toast('Giật sớm quá, cá giật mình!', 'bad'); dip = 0; learn('early'); }
function hook(f: FishAgent) {
  fight = createFight(f, { x: player.pos.x, z: player.pos.z }, RODS[save.rod], Math.random, !coop.on && !!tutor.step);
  dip = 0; dipHold = false; steerMouse = 0; fovKick = 1; useUpBait(); world.splash(f.x, f.z, 0.7); audio.play('splash'); slow(0.22, 0.25); bump(0.6); go('fight'); learn('hook');
  if (SPECIES[f.species].legend) { ui.shout(SPECIES[f.species].name.toLocaleUpperCase('vi')); audio.play('phase'); bump(1.4); }
}
/** Đổi phase của việc đang làm, kể cả khi menu tạm dừng đang đè lên. */
function setAct(p: Phase) { if (phase === 'pause') back = p; else go(p); }
function endFight(res: 'landed' | 'snapped' | 'escaped', net = 0) {
  if (phase === 'pause') { ui.showPause(false, save.settings); go(back); }
  if (coop.on) coop.school.how = { res, net };
  const f = fight!.fish; fight = null; lureOut = false; steerMouse = 0; school.release(f.id, res !== 'landed');
  if (res === 'landed') {
    caught = makeCatch(f); const old = save.log[f.species], isNew = !old, isRecord = !!old && caught.cm > old.bestCm;
    const big = !!SPECIES[f.species].legend; slow(big ? 0.9 : 0.3, 0.3); bump(big ? 1.2 : 0.4); if (big || isNew) world.celebrate(f.x, f.z, big); learn('land');
    world.splash(f.x, f.z, 1); fishView.present(caught, gfx.camera); ui.showCatch(caught, { isNew, isRecord });
    for (const i of onCatchQuests(save, caught, env, isle)) { ui.toast(`Xong việc: ${questText(save.quests[i])}. Về sạp nhận thưởng!`, 'good'); audio.play('quest'); } audio.play('land'); if (big) audio.play('legend'); else if (isNew) audio.play('newfish'); go('caught');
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
  if (endingDue) { endingDue = false; ending(); } else lock();
}
function ending() { aboard = false; ride = 0; if (boat) boat = mooring(); toSpawn(); save.ended = true; store(); isoTo = 1; go('ending'); ui.showEnding(save); world.celebrate(0, -34, true); }

// ─── tương tác ───
const near = (p: { x: number; z: number }, r: number) => Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < r;
function promptText(): string | null {
  if (coop.on) { const c = coopPrompt(); if (c !== undefined) return c; }
  if (phase !== 'walk') return null;
  const b = inBoat();
  if (b) return canLand(b) ? 'E · Lên cầu' : atEdge(b) ? 'E · Mở hải đồ' : null;
  if (near(POI.shop, 4)) return 'E · Mở sạp';
  if (near(POI.cat, 1.9)) return save.bucket.length ? 'E · Cho mèo ăn cá' : 'E · Vuốt mèo';
  if (boat && near(boat, 3.2)) return 'E · Lên thuyền';
  return null;
}
function interact() {
  if (coop.on && coopInteract()) return;
  const b = inBoat();
  if (b) { if (canLand(b)) land(); else if (atEdge(b)) { b.speed = 0; audio.play('page'); go('chart'); document.exitPointerLock?.(); ui.showChart({ ...save, isle }); } return; }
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
  if (phase === 'walk') { isoTo = 1; go('map'); document.exitPointerLock?.(); ui.showMap({ ...save, isle }); audio.play('open'); }
  else if (phase === 'map') { isoTo = 0; ui.showMap(null); go('walk'); lock(); audio.play('click'); }
}
function toggleBook() {
  if (phase === 'walk') { audio.play('page'); go('book'); document.exitPointerLock?.(); ui.showBook(save); }
  else if (phase === 'book') { ui.showBook(null); audio.play('page'); go('walk'); lock(); }
}
// ─── chơi chung: tương tác ───
/** người đang kéo cá đứng đủ gần để mình kéo cùng */
const canHelp = () => coop.mates.find((o) => !o.away && o.k === 'fight' && o.f && Math.hypot(o.x - player.pos.x, o.z - player.pos.z) <= HELP_R);
const canRide = () => coop.mates.find((o) => !o.away && o.boat && o.aboard === o.id && Math.abs(o.boat.v) < 1.5 && near(o.boat, 3.2));
const canScoop = () => coop.mates.find((o) => o.k === 'fight' && o.f && Math.hypot(o.f.x - player.pos.x, o.f.z - player.pos.z) <= SCOOP_R);
/** Điểm trên mặt nước đang nhìn, xa nhất 30 m. */
function aimWater() {
  const d = player.pitch < -0.02 ? Math.min(30, (player.pos.y + 1.65) / Math.tan(-player.pitch)) : 20;
  return { x: player.pos.x - Math.sin(player.yaw) * d, z: player.pos.z - Math.cos(player.yaw) * d };
}
function chumSpot() {
  for (let d = 8; d >= 3; d -= 0.5) { const x = player.pos.x - Math.sin(player.yaw) * d, z = player.pos.z - Math.cos(player.yaw) * d; if (validWater(x, z)) return { x, z }; }
  return null;
}
function coopPrompt(): string | null | undefined {
  const scoop = phase === 'walk' || phase === 'wait' ? canScoop() : undefined;
  if (scoop) { const f = scoop.f!; return f.dist <= SCOOP_DIST && f.stamina < SCOOP_STAMINA && (f.action === 'rest' || f.action === 'tired') ? `F · Vợt cá cho ${scoop.name}!` : `F · Vợt cá (đợi ${scoop.name} làm cá đuối)`; }
  if (phase !== 'walk') return undefined;
  if (helping) return 'E · Thôi kéo cùng';
  const h = canHelp(); if (h) return `E · Kéo cùng ${h.name}`;
  if (ride) return canLand(rideBoat) ? 'E · Lên cầu' : null;
  if (!aboard) { const r = canRide(); if (r) return `E · Đi nhờ thuyền ${r.name}`; }
  const at = aimWater(), seen = validWater(at.x, at.z) && school.agents.some((a) => Math.hypot(a.x - at.x, a.z - at.z) < 3);
  if (aboard || near(POI.shop, 4) || near(POI.cat, 1.9) || (boat && near(boat, 3.2))) return undefined;
  if (seen) return 'G · Đánh dấu chỗ có cá';
  if (save.bucket.length && !coop.shared?.chum && chumSpot() && player.pitch < -0.25) return 'C · Thả mồi chung';
  return undefined;
}
/** true = phím E đã dùng cho việc chơi chung */
function coopInteract(): boolean {
  if (helping) { helping = 0; return true; }
  const h = canHelp(); if (h) { helping = h.id; audio.play('click'); return true; }
  if (ride) { const p = canLand(rideBoat); if (p) { ride = 0; player.pos.set(p.x, 1, p.z); audio.play('board'); } return true; }
  const r = !aboard && canRide();
  if (r) { ride = r.id; Object.assign(rideBoat, { x: r.boat!.x, z: r.boat!.z, heading: r.boat!.h, speed: r.boat!.v }); player.yaw = -r.boat!.h; player.pitch = -0.1; audio.play('board'); return true; }
  return false;
}
function scoopKey() {
  const o = canScoop();
  if (o) { coop.send({ t: 'scoop', to: o.id }); audio.play('splash', { gain: 0.6 }); }
}
function chumKey() {
  if (coop.shared?.chum || chumWait > 0 || !save.bucket.length) return;
  const at = chumSpot();
  if (!at) { ui.toast('Quay ra phía nước đã', 'info'); return; }
  let i = 0; save.bucket.forEach((c, k) => { if (c.value < save.bucket[i].value) i = k; });
  const [f] = save.bucket.splice(i, 1); chumWait = 1.5; store(); coop.send({ t: 'chum', ...at });
  ui.toast(`Thả ${SPECIES[f.species].name.toLowerCase()} làm mồi chung`, 'good');
}
function coopKey(code: string): void {
  if (phase !== 'walk' && phase !== 'wait') return;
  if (code === 'KeyF') scoopKey();
  else if (code === 'KeyC' && phase === 'walk') chumKey();
  else if (code === 'KeyG') coop.send({ t: 'point', ...aimWater() });
  else if (/^Digit[6-9]$/.test(code)) coop.send({ t: 'emote', n: +code[5] - 6 });
}

// ─── chơi chung: phòng và sự kiện ───
function setRoomUrl(code: string | null) {
  const q = new URLSearchParams(location.search);
  if (code) q.set('room', code); else q.delete('room');
  history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
}
function openLobby() { lobby = true; listT = 0; coop.connect(); coop.refresh(); }
/** Bỏ việc đang làm dở, không đụng tới thẻ cá đã bắt. */
function dropAction() {
  fight = null; lureOut = false; fly = null; charge = 0; dip = 0; dipHold = false; helping = 0; striking = 0; mouseL = false; coop.school.own = 0;
  const p = phase === 'pause' ? back : phase;
  if (p === 'fight' || p === 'wait' || p === 'flight' || p === 'charge' || p === 'giant') setAct('walk');
}
function closeScreens() {
  if (phase === 'pause') { ui.showPause(false, save.settings); go(back); }
  if (phase === 'shop' || phase === 'chart' || phase === 'book' || phase === 'map') { ui.showShop(null); ui.showChart(null); ui.showBook(null); ui.showMap(null); isoTo = 0; go('walk'); }
}
function onRoom() {
  setRoomUrl(coop.room!.code); coopUi.showInvite(coop.room, coop.lan);
}
function joined(mine: PState | null) {
  lobby = false; coopUi.showLobby(null);
  dropAction(); closeScreens(); if (sailTo) { sailTo = null; world.setSwap(0); isoTo = 0; go('walk'); }
  clock = coop.clock; env = hs.env = clock.env; me.id = coop.id;
  school = coop.school;
  if (coop.shared!.isle !== isle) arrive(coop.shared!.isle); else { aboard = false; ride = 0; if (boat) boat = mooring(); toSpawn(); }
  // Tải lại trang: về đúng chỗ đang đứng
  if (mine) {
    player.pos.set(mine.x, mine.y, mine.z); player.yaw = mine.yaw; player.pitch = mine.pitch;
    if (boat && mine.boat) Object.assign(boat, { x: mine.boat.x, z: mine.boat.z, heading: mine.boat.h, speed: 0 });
    if (boat && mine.aboard === coop.id) aboard = true; else if (mine.aboard) ride = mine.aboard;
  }
  if (phase === 'title') { isoTo = 0; ui.showTitle(false, false); go('walk'); }
  ui.hint('6–9 biểu cảm · G đánh dấu chỗ cá · Enter để chat'); hintT = 8;
  crewReady ??= crew.load().then(() => { gfx.scene.add(crew.group); });
}
function left(why: string | null) {
  coopUi.showInvite(null, []);
  if (clock === solo) return; // chưa vào tới phòng (mã sai, phòng đầy)
  setRoomUrl(null); dropAction(); closeScreens(); crew.clear(); ride = 0;
  clock = solo; env = hs.env = clock.env; me.id = 1;
  if (sailTo) { sailTo = null; world.setSwap(0); isoTo = 0; go('walk'); }
  arrive(save.isle);
  if (why) ui.toast(why, 'info');
}
function onChat(id: number, name: string, text: string) { coopUi.line(name, text, colorOf(id)); }
/** Người khác (hoặc mình được chia) vừa có cá. */
function onLanded(e: Extract<CoopEvent, { e: 'landed' }>) {
  const mine = e.by === coop.id, share = e.share.includes(coop.id);
  if (mine || share) { save.coins += e.bonus; if (e.bonus > 0) { audio.play('coin'); if (mine) ui.toast(`Chuỗi cá ×${e.streak}: +${e.bonus} xu`, 'good'); } }
  if (share) {
    const full = save.bucket.length >= BUCKET_MAX;
    addCatch(save, e.c); if (full) save.coins += e.c.value;
    for (const i of onCatchQuests(save, e.c, env, isle)) { ui.toast(`Xong việc: ${questText(save.quests[i])}. Về sạp nhận thưởng!`, 'good'); audio.play('quest'); }
    if (full) ui.toast(`Xô đầy: đổi luôn thành ${e.c.value} xu`, 'info');
    audio.play('land'); endingDue ||= !save.ended && allLegends(save);
  }
  if (mine || share) store();
  if (!mine) coopUi.catchCard(nameOf(e.by), e.c, { shared: share, bonus: share ? e.bonus : 0, streak: e.streak, net: e.net ? nameOf(e.net) : null });
}
function onGiant(e: Extract<CoopEvent, { e: 'giant' }>) {
  const mine = e.id === coop.id;
  if (e.k === 'near') { ui.shout('MỰC KHỔNG LỒ!'); audio.play('omen'); coopUi.line(null, 'Mực Khổng Lồ nổi lên ngoài đầu cầu!', null); }
  else if (e.k === 'hook' && mine) {
    if (phase === 'pause' || phase === 'wait' || phase === 'flight') { setAct('giant'); lureOut = false; fly = null; giantT = 0; audio.play('phase'); bump(1); }
    else coop.send({ t: 'reel' });
  } else if (e.k === 'snap' && mine) { ui.shout('ĐỨT DÂY!'); audio.play('snap'); rig.jerk(0.8); bump(0.7); dropAction(); ui.toast('Quăng lại vào vòng để mắc dây tiếp', 'info'); }
  else if (e.k === 'phase') { ui.shout('NÓ NỔI GIẬN!'); audio.play('phase'); bump(1); }
  else if (e.k === 'win') {
    dropAction(); world.celebrate(GIANT.spot.x, GIANT.spot.z, true); audio.play('legend'); audio.play('firework');
    if (e.share.includes(coop.id)) { save.coins += GIANT.reward; save.giants++; store(); ui.toast(`Hạ được ${GIANT.name}! +${GIANT.reward} xu`, 'good'); }
  } else if (e.k === 'gone') { dropAction(); ui.toast(`${GIANT.name} lặn mất rồi`, 'bad'); }
}
function onEvent(e: CoopEvent) {
  switch (e.e) {
    case 'hooked':
      if (e.by !== coop.id) break;
      striking = 0;
      if (phase === 'wait') hook(e.fish); else { coop.school.how = { res: 'escaped', net: 0 }; school.release(e.fish.id, true); }
      break;
    case 'early': if (e.by === coop.id) { striking = 0; early(); } break;
    case 'splash': if (e.id !== coop.id) { world.splash(e.x, e.z, e.power); world.ripple(e.x, e.z, 1); } break;
    case 'landed': onLanded(e); break;
    case 'scoop':
      crew.scoop(e.from);
      if (e.to !== coop.id) break;
      if (fight?.scoop()) endFight('landed', e.from); else coop.send({ t: 'missed', from: e.from });
      break;
    case 'scoopMiss': if (e.from === coop.id) ui.toast('Vợt hụt! Cá tỉnh lại rồi', 'bad'); break;
    case 'chum': world.splash(e.x, e.z, 0.6); world.ripple(e.x, e.z, 2); audio.play('plop'); if (e.id !== coop.id) coopUi.line(null, `${nameOf(e.id)} vừa thả mồi chung`, null); break;
    case 'point': crew.point(e.x, e.z, colorOf(e.id)); audio.play('click'); break;
    case 'emote': crew.emote(e.id, e.n); coopUi.line(nameOf(e.id), EMOTES[e.n], colorOf(e.id)); break;
    case 'giant': onGiant(e); break;
    case 'voyage':
      if (e.k === 'go') { dropAction(); closeScreens(); sailed = 3; if (phase !== 'caught' && phase !== 'ending') setSail(e.isle); }
      else if (e.k === 'cancel') coopUi.line(null, `Không đi ${ISLES[e.isle].name} nữa`, null);
      else audio.play('horn');
      break;
    case 'thunder': coop.clock.thunder(); break;
  }
}
const coopUi = createCoopUi(document.querySelector<HTMLElement>('#ui')!, {
  open: openLobby, close() { lobby = false; coopUi.showLobby(null); }, refresh: () => coop.refresh(),
  profile(name, skin) { saveProfile({ name, skin }); coop.setProfile(name, skin); },
  create: () => coop.create({ isle, day: env.day, hour: Math.round(env.hour * 100) / 100, weather: env.weather }), join: (code) => coop.join(code),
  leave() { coop.leave(); }, chat: (text) => coop.send({ t: 'chat', text }),
});

const hud = { voyage: null, helping: null, line: null } as unknown as CoopHud, voy = {} as NonNullable<CoopHud['voyage']>;
function coopHud(): CoopHud | null {
  const room = coop.room, w = coop.shared;
  if (!coop.on || !room || !w) return null;
  const v = w.voyage, h = helping ? mateOf(helping) : undefined, l = myLine();
  Object.assign(hud, { room, me: coop.id, ping: coop.ping, up: coop.up, now: coop.now, mates: coop.mates, meter: w.meter, streak: w.streak, streakEnds: w.streakEnds, giant: w.giant });
  hud.voyage = v && Object.assign(voy, { isle: v.isle, name: nameOf(v.by), left: v.ends - coop.now, mine: v.by === coop.id, voted: v.yes.includes(coop.id), yes: v.yes.length, all: room.players.filter((p) => !p.away).length });
  hud.helping = h?.f ? { name: h.name, f: h.f } : null;
  hud.line = l ? { tension: l.tension, wear: l.wear } : null;
  return hud;
}
const pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, v: 0, k: 'walk', rod: 'bamboo', reel: false, steer: 0, lower: false, lure: null, boat: null, aboard: 0, help: 0, f: null };
/** Gửi tư thế của mình đều đặn để người khác vẽ. */
function sendPose(act: Phase) {
  const f = fight, lower = keys.has('KeyS') || keys.has('ArrowDown') || keys.has('Space');
  pose.x = player.pos.x; pose.y = player.pos.y; pose.z = player.pos.z; pose.yaw = player.yaw; pose.pitch = player.pitch; pose.v = player.speed; pose.rod = save.rod;
  pose.k = act === 'fight' ? 'fight' : act === 'giant' ? 'giant' : helping ? 'help' : act === 'charge' ? 'charge' : act === 'wait' || act === 'flight' ? 'wait' : act === 'walk' && phase !== 'pause' ? 'walk' : 'busy';
  pose.reel = mouseL && (act === 'fight' || act === 'giant' || !!helping); pose.steer = act === 'fight' ? rs.steer : 0; pose.lower = lower && (act === 'fight' || act === 'giant');
  pose.lure = lureOut ? { x: lure.x, y: lure.y, z: lure.z } : null;
  pose.boat = boat ? { x: boat.x, z: boat.z, h: boat.heading, v: boat.speed } : null;
  pose.aboard = aboard ? coop.id : ride; pose.help = helping;
  pose.f = f ? { fish: f.fish.id, x: f.fish.x, y: f.fish.y, z: f.fish.z, h: f.fish.heading, dist: f.dist, tension: f.tension, stamina: f.stamina, action: f.action, warn: f.warn?.action ?? null, pull: f.pull } : null;
  coop.send({ t: 'me', p: pose, legends: LEGEND_IDS.filter((id) => activeLegend(save, env, isle) === id), luck: luck > 0 });
}
/** Người cùng kéo trận của mình. */
const crewOn = { n: 0, reel: 0 };
function crewHelp() {
  crewOn.n = crewOn.reel = 0;
  for (const o of coop.mates) if (!o.away && o.help === coop.id && o.k === 'help' && Math.hypot(o.x - player.pos.x, o.z - player.pos.z) <= HELP_R + 0.5) { crewOn.n++; if (o.reel) crewOn.reel++; }
  return crewOn;
}
/** Việc chơi chung chạy trước mô phỏng mỗi khung. */
function coopStep(dt: number) {
  if (lobby) {
    if ((listT += dt) > 3) { listT = 0; coop.refresh(); }
    const p = loadProfile();
    coopUi.showLobby({ up: coop.up, name: p.name, skin: p.skin, list: coop.list, error: coop.error, busy: coop.busy });
  }
  coop.frame(dt);
  if (!coop.on) return;
  chumWait -= dt; striking = Math.max(0, striking - dt); sailed -= dt;
  // Lỡ mất tin chuyển đảo (vừa nối lại): theo đảo của phòng
  offIsle = coop.shared!.isle !== isle && !sailTo && sailed <= 0 ? offIsle + dt : 0;
  if (offIsle > 1) { dropAction(); closeScreens(); arrive(coop.shared!.isle); }
  if (helping) { const o = mateOf(helping); if (!o || o.away || o.k !== 'fight' || Math.hypot(o.x - player.pos.x, o.z - player.pos.z) > HELP_R + 0.4) helping = 0; }
  if (ride) {
    const o = mateOf(ride);
    if (!o?.boat || o.aboard !== o.id) { ride = 0; toSpawn(); player.yaw = 0; ui.toast('Thuyền đã cập bến, bạn về lại đầu cầu', 'info'); }
    else {
      const k = damp(10, dt), turn = wrap(o.boat.h - rideBoat.heading) * k;
      rideBoat.x += (o.boat.x - rideBoat.x) * k; rideBoat.z += (o.boat.z - rideBoat.z) * k; rideBoat.heading += turn; rideBoat.speed = o.boat.v; player.yaw -= turn;
    }
  }
  if (phase === 'walk' && endingDue) { endingDue = false; ending(); }
  if ((phase === 'giant' || back === 'giant') && (phase === 'giant' || phase === 'pause')) { giantT = myLine() ? 0 : giantT + dt; if (giantT > 1) dropAction(); }
  if ((sendT += dt) >= SEND) { sendT = 0; sendPose(phase === 'pause' ? back : phase); }
}
const MODAL = new Set<Phase>(['title', 'pause', 'shop', 'caught', 'map', 'chart', 'book', 'sail', 'ending']);
function pause() { if (MODAL.has(phase)) return; if (phase === 'charge') { charge = 0; phase = 'walk'; } back = phase; go('pause'); pausedAt = performance.now(); document.exitPointerLock?.(); mouseL = false; keys.clear(); ui.showPause(true, save.settings); }

addEventListener('keydown', (e) => {
  if (e.repeat || lobby || coopUi.typing) return;
  if (coop.on) {
    if (e.code === 'Enter' && coopUi.openChat()) { e.preventDefault(); keys.clear(); mouseL = false; return; }
    const v = coop.shared?.voyage;
    if (v && (e.code === 'KeyY' || e.code === 'KeyN') && !v.yes.includes(coop.id)) coop.send({ t: 'vote', on: e.code === 'KeyY' });
  }
  keys.add(e.code);
  if (e.code === 'Escape') { if (phase === 'shop' || phase === 'chart') { ui.showShop(null); ui.showChart(null); go('walk'); lock(); } else if (phase === 'book') toggleBook(); else if (phase === 'pause') { if (performance.now() - pausedAt < 300) return; /* cùng một lần nhấn Esc vừa nhả chuột */ ui.showPause(false, save.settings); go(back); lock(); } else if (phase === 'map') toggleMap(); else pause(); }
  else if (e.code === 'KeyM') toggleMap();
  else if (e.code === 'KeyB') toggleBook();
  else if (e.code === 'KeyE') { if (phase === 'walk') interact(); else if (phase === 'caught') finishCatch(true); }
  else if (e.code === 'KeyF' && phase === 'caught') finishCatch(false);
  else if (e.code === 'KeyR' && phase === 'wait') reelIn();
  else if (e.code === 'KeyR' && phase === 'giant') { coop.send({ t: 'reel' }); dropAction(); }
  else if (coop.on && (e.code === 'KeyF' || e.code === 'KeyC' || e.code === 'KeyG' || /^Digit[6-9]$/.test(e.code))) coopKey(e.code);
  else if (/^Digit[1-5]$/.test(e.code) && phase === 'walk') pickBait(BAIT_KEYS[+e.code[5] - 1]);
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouseL = false; pause(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); else noLock = false; });
document.addEventListener('pointerlockerror', () => { noLock = true; });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas && !(e.buttons & 1 && e.target === canvas)) return;
  if (phase === 'fight' || phase === 'giant') steerMouse = clamp(steerMouse + e.movementX * 0.005 * save.settings.sens, -1, 1);
  else if (phase === 'walk' || phase === 'charge' || phase === 'wait' || phase === 'flight') player.look(e.movementX, e.movementY, save.settings.sens * (phase === 'wait' ? 0.6 : 1));
});
canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (MODAL.has(phase) && phase !== 'caught' && phase !== 'pause') return;
  if (document.pointerLockElement !== canvas && phase !== 'caught') { lock(); if (!noLock) return; } // cú bấm đầu chỉ để bắt lại chuột
  if (e.button === 2 && phase === 'wait') { rig.jerk(0.25); world.ripple(lure.x, lure.z, 0.8); schoolEvents(school.twitch(me.id)); dip = Math.max(dip, 0.25); return; }
  if (e.button !== 0) return; mouseL = true;
  if (helping) return;
  if (phase === 'walk' && iso < 0.02) { if ((aboard && Math.abs(boat!.speed) > 1) || (ride && Math.abs(rideBoat.speed) > 1)) { ui.toast('Dừng thuyền rồi hãy quăng', 'info'); return; } charge = 0; chargeUp = true; audio.play('charge'); go('charge'); }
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
  if (!tutor.step || phase === 'title' || coop.on) { hs.tutor = null; return; }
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
  legend = activeLegend(save, env, isle); const om = school.omen;
  if (om) { ov.x = om.x; ov.z = om.z; ov.k = om.k * (fight || phase === 'caught' ? 0.3 : 1); ov.color = SPECIES[om.id].legend!.tint; } world.setOmen(om ? ov : null);
  if (!om) omenSeen = null; else if (om.k > 0.3 && omenSeen !== om.id) { omenSeen = om.id; audio.play('omen'); ui.toast('Ngoài khơi có xoáy nước lạ…', 'info'); }
  if (phase === 'ending' && (partyT += real) > 3.2) { partyT = 0; world.celebrate((Math.random() - 0.5) * 50, -34 + Math.random() * 20, true); audio.play('firework', { gain: 0.5 }); }
  if (tutor.step && phase === 'walk' && iso === 0) { travelled += player.speed * dt; if (travelled > 3) learn('move'); if (Math.abs(player.yaw) > 0.05) looked += dt; if (looked > 0.6) learn('look'); }
  if (save.settings.auto && (suggestT += real) > 2) { suggestT = 0; const q = gfx.suggest(); if (q && q !== save.settings.quality) { save.settings.quality = q; gfx.setQuality(q); store(); } }
}
const ov = { x: 0, z: 0, k: 0, color: 0 };
function step(real: number) {
  const dt = slowT > 0 ? real * slowK : real; slowT = Math.max(0, slowT - real);
  coopStep(real);
  const playing = phase !== 'pause' || coop.on; // chơi chung thì tạm dừng không dừng thế giới
  const act: Phase = phase === 'pause' && coop.on ? back : phase;
  if (playing) {
    time += dt; luck = Math.max(0, luck - dt); fovKick *= Math.exp(-6 * dt); if (hintT > 0 && (hintT -= dt) <= 0) ui.hint(null);
    const free = (phase === 'walk' || phase === 'charge') && !coopUi.typing;
    move.x = free ? axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') : 0; move.y = free ? axis('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown') : 0;
    if (phase === 'charge') { move.x *= 0.4; move.y *= 0.4; charge += (chargeUp ? 1 : -1) * dt / 1.15; if (charge >= 1) { charge = 1; chargeUp = false; } if (charge <= 0.05 && !chargeUp) chargeUp = true; }
    if (phase === 'shop') aimAt(POI.shop.x, 1.9, POI.shop.z, dt, 5, -0.42);
    if (phase === 'giant' && coop.shared?.giant) aimAt(coop.shared.giant.x, 1.5, coop.shared.giant.z, dt, 3, 0);
    if (phase === 'fight' && fight) aimAt(fight.fish.x, 0.1, fight.fish.z, dt, 3.2, 0);
    for (const e of clock.update(dt)) { if (e === 'thunder') audio.play('thunder'); }
    if ((saveT += dt) > 20) { saveT = 0; store(); }
    const b = inBoat();
    if (b) {
      throttle = phase === 'walk' && iso < 0.4 ? move.y : 0; const h = b.heading;
      stepBoat(b, dt, throttle, throttle || Math.abs(b.speed) > 0.2 ? move.x : 0, env.wind);
      player.yaw -= wrap(b.heading - h);
      // chở bạn thì lùi về ghế lái và nhổm lên, không thì bạn ngồi trước che hết tầm nhìn
      carry += ((coop.mates.some((o) => o.aboard === coop.id) ? 1 : 0) - carry) * damp(5, dt); sitIn(b, 0, seatOf(0, 0)[1] * carry, 0.6 * carry);
    } else if (ride) sitIn(rideBoat, ...seatOf(orderOf(coop.id), orderOf(ride)));
    else player.update(dt, move, keys.has('ShiftLeft'), !free || iso > 0.4);
    sailing(dt);
    if (!b && !ride) stepDist += player.speed * dt; if (stepDist > 1.9) { stepDist = 0; audio.play(onDeck(player.pos.x, player.pos.z) ? 'stepWood' : 'step', { gain: 0.5 }); }

    if (act === 'flight' && fly) {
      fly.t += dt; const k = Math.min(1, fly.t / fly.dur), p = flight(fly.from, fly.to, k); lure.set(p.x, p.y, p.z);
      if (k >= 1) { fly = null; world.splash(lure.x, lure.z, 0.4); world.ripple(lure.x, lure.z, 1); audio.play('plop'); school.splash(lure.x, lure.z); setAct('wait'); }
    }
    const waiting = phase === 'wait' || (phase === 'pause' && coop.on && back === 'wait'); // tính lại: vừa đáp nước ở trên thì đã là 'wait'
    me.x = player.pos.x; me.z = player.pos.z; me.lure = waiting ? { x: lure.x, z: lure.z, bait: save.bait } : null; me.luck = luck > 0 ? 1 : 0;
    schoolEvents(school.update(dt, anglers, env, legend, !coop.on && !!tutor.step));
    watch(real, dt);
    if (waiting) {
      if (!dipHold) dip *= Math.exp(-5 * dt);
      lure.y = waveY(lure.x, lure.z, time);
      // giữ chuột trái khi không có cá để ý: thu dây
      const busy = busyFish(true) || striking > 0;
      retrieveT = mouseL && !busy ? retrieveT + dt : 0; if (retrieveT > 0.4) reelIn();
    }
    if (act === 'fight' && fight) {
      const steer = clamp(axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') + steerMouse, -1, 1), lower = keys.has('KeyS') || keys.has('ArrowDown') || keys.has('Space');
      steerMouse *= Math.exp(-1.1 * dt); const f = fight; rs.steer = steer; rs.lower = lower;
      for (const e of f.step(dt, { reel: mouseL, steer, lower }, coop.on ? crewHelp() : undefined)) {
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
  const line = mode === 'giant' ? myLine() : undefined;
  rs.phase = mode === 'giant' ? 'fight' : mode; rs.charge = charge; rs.lure = lureOut ? lure : null; rs.tension = fight?.tension ?? line?.tension ?? 0; rs.reeling = (!!fight || mode === 'giant' || !!helping) && mouseL; rs.dip = dip; rs.walk = aboard ? 0 : player.speed; rs.aboard = aboard || !!ride;
  rig.update(playing ? dt : 0, time, rs);
  fishView.update(playing ? dt : 0, time, school.agents, fight, fight ? hooked : null);
  if (coop.on) crew.update(playing ? dt : 0, time, { mates: coop.mates, me: coop.id, order: orderOf(coop.id), boat: inBoat(), mine: rig.tip, chum: coop.shared!.chum, giant: coop.shared!.giant, camera: gfx.camera });
  gfx.setEnv(env); world.update(playing ? dt : 0, time, gfx.camera, env, school.agents); boatView.update(playing ? dt : 0, time, boat, aboard, throttle);
  const rod = RODS[save.rod];
  hs.phase = phase === 'walk' && iso > 0.03 ? 'title' : phase; hs.coins = save.coins; hs.bucket = save.bucket.length; hs.rod = rod; hs.bait = BAITS[save.bait]; hs.baitLeft = save.bait === 'worm' ? Infinity : save.baits[save.bait];
  hs.charge = charge; hs.castDist = phase === 'charge' ? castTarget(player.pos, player.yaw, charge, rod).dist : 0; hs.fight = fight; hs.prompt = promptText(); hs.luck = luck / LUCK_SEC;
  hs.isle = isle; hs.quests = save.quests; hs.boatSpeed = aboard ? Math.abs(boat!.speed) : ride ? Math.abs(rideBoat.speed) : null;
  pointTutor(); ui.update(real, hs); coopUi.update(real, coopHud());
  audio.update(dt, { reel: (fight || mode === 'giant') && mouseL && playing ? rod.reel : 0, tension: playing ? rs.tension : 0, shore: 1 - clamp(Math.abs(heightAt(player.pos.x, player.pos.z)) / 3, 0, 0.7), map: iso > 0.5, env, isle, boat: aboard ? Math.min(1, Math.abs(boat!.speed) / 7) : 0, mood: phase === 'ending' ? 3 : fight ? (SPECIES[fight.fish.species].legend ? 2 : 1) : mode === 'giant' ? 2 : 0 });
}

let last = performance.now();
function frame(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); gfx.render(dt); requestAnimationFrame(frame); }

rig.setRod(save.rod); rig.setBait(save.bait); applySettings(); ui.showTitle(true, !!raw);
prepare();
visit('fishing');
const invite = new URLSearchParams(location.search).get('room')?.toUpperCase();
if (invite) { openLobby(); coop.join(invite); }
requestAnimationFrame((t) => { last = t; frame(t); loadEl.style.opacity = '0'; setTimeout(() => loadEl.remove(), 700); document.title = import.meta.env.DEV && location.search.includes('test') ? 'ready' : document.title; });
if (import.meta.env.DEV) Object.assign(window, { game: { player, get school() { return school; }, coop, crew, gfx, lure, get env() { return env; }, get clock() { return clock; }, tutor, world, get legend() { return legend; }, get boat() { return boat; }, get aboard() { return aboard; }, get iso() { return iso; }, get phase() { return phase; }, get save() { return save; }, get fight() { return fight; }, get caught() { return caught; } } });
