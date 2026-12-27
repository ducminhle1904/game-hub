// Vòng lặp chính: máy trạng thái câu cá, nối mô phỏng với hình, tiếng và giao diện.
import * as THREE from 'three';
import { loadProfile, saveProfile, visit } from '@hub/core/profile.ts';
import { createSync } from '@hub/core/cloud.ts';
import { cloudSave } from '../hub/progress.ts';
import { clamp, damp, wrap } from '@hub/core/math.ts';
import { isTouch, onInputMode } from '@hub/core/input/mode.ts';
import { onInterrupt } from '@hub/core/input/interrupt.ts';
import { setupPhone } from '@hub/core/input/phone.ts';
import { loadAssets } from './assets.ts';
import { createAudio } from './audio/index.ts';
import { CHEST, EMOTES, GIANT, GIANTS, GIFT_R, HELP_R, JOBS, POT, POT_AT, SCOOP_DIST, SCOOP_R, SCOOP_STAMINA, SEND, rankOf } from '../shared/coop.ts';
import type { CoopEvent, PState, Pose, GiantState } from '../shared/coop.ts';
import { SEAT_EYE, createBoatView, seatOf } from './boatview.ts';
import type { Words, Angler, BaitId, Boat, Catch, Clock, FishAgent, LegendId, TutorSignal, Fight, HudState, IsleId, Phase, RigState } from './contracts.ts';
import { createFishView } from './fishview.ts';
import { createGfx } from './gfx.ts';
import { createCoopUi } from './coop/ui.ts';
import { createCrewView } from './coop/view.ts';
import { createSession } from './coop/session.ts';
import { MATE_COLORS } from './coop/contracts.ts';
import type { CoopHud, Mate } from './coop/contracts.ts';
import { createRig } from './rig/index.ts';
import { Player } from './rig/player.ts';
import { atEdge, canLand, mooring, stepBoat } from './sim/boat.ts';
import { castTarget, flight, flightTime, validWater } from './sim/cast.ts';
import { createClock } from './sim/clock.ts';
import { BAITS, RODS, SPECIES } from './sim/data.ts';
import { BUCKET_MAX, addCatch, buyBait, buyBoat, buyChart, buyRod, importSave, loadSave, makeCatch, newSave, sell, spendBait, useBait, useRod } from './sim/economy.ts';
import { createFight } from './sim/fight.ts';
import { createNudge } from './sim/nudge.ts';
import { fightHands, type Hands, type Nag } from './ui/cue.ts';
import { crateHands, giantHands } from './coop/cue.ts';
import { ISLES, OBSTACLES, POI, groundAt, heightAt, onDeck, setIsle, waveY } from './sim/island.ts';
import { LEGEND_IDS, activeLegend, allLegends } from './sim/legends.ts';
import { claimQuest, onCatchQuests, questText, refillQuests } from './sim/quests.ts';
import { createSchool } from './sim/school.ts';
import { lungeLands } from './coop/lunge.ts';
import { createTutor } from './sim/tutor.ts';
import { boatStick, fightStick, stillFighting, walkStick } from './stick.ts';
import { createUi } from './ui/index.ts';
import { createTouch, type Deed } from './touch.ts'; // sau ui/ và coop/: touch.css đè lên CSS của chúng
import { ATMOS } from './world/atmos.ts';
import { createWorld } from './world/index.ts';

const KEY = 'vinh-hoang-hon', LUCK_SEC = 120, BAIT_KEYS: BaitId[] = ['worm', 'shrimp', 'lure', 'spinner', 'glow'];
const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const loadEl = document.querySelector<HTMLElement>('#load')!;

const assets = await loadAssets((k) => { loadEl.querySelector('b')!.style.width = `${k * 100}%`; });
const moved = importSave(location.hash, localStorage.getItem(KEY));
if (moved.write) localStorage.setItem(KEY, moved.write);
if (moved.clear) history.replaceState(history.state, '', location.pathname + location.search);
await createSync(cloudSave).open();
const raw = localStorage.getItem(KEY);
let save = raw === null ? newSave(isTouch()) : loadSave(raw);
// người bật "giảm chuyển động": phía vẽ còn 30%, người mới thì tắt rung sẵn
const calm = matchMedia('(prefers-reduced-motion: reduce)'), paintCalm = () => { ATMOS.motion = calm.matches ? 0.3 : 1; };
paintCalm(); calm.addEventListener('change', paintCalm);
if (raw === null && calm.matches) save.settings.shake = false;
setIsle(save.isle); refillQuests(save, Math.random);
const gfx = createGfx(canvas, { restored: () => warm(), save: () => { if (phase !== 'title') store(); } }), world = createWorld(assets, gfx), rig = createRig(assets), fishView = createFishView(assets), audio = createAudio(), boatView = createBoatView(assets);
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
let luck = 0, dip = 0, dipHold = false, retrieveT = 0, /** bấm R lúc dây còn bay: chạm nước rồi thu */ reelSoon = false, fly: { t: number; dur: number; from: THREE.Vector3; to: { x: number; z: number } } | null = null;
let iso = 1, isoTo = 1, isoSpin = 0, stepDist = 0, fovKick = 0, chargeUp = true, fightCalm = 0;
const lure = new THREE.Vector3(); let lureOut = false;
/** tay đang cần làm trong trận cá, để biết lúc nào rê chuột là nhầm */
const nudge = createNudge(), want: Hands = { hand: 'hold', side: 0, lower: false, soon: false };
/** tay đang cần làm trên dây vào trùm hoặc thùng hàng */
const bossWant: Hands = { hand: 'hold', side: 0, lower: false, soon: false };
const NO_HANDS: Readonly<Hands> = { hand: 'free', side: 0, lower: false, soon: false };
function handsNow(): Readonly<Hands> {
  if (phase !== 'giant') return fight ? fightHands(fight, want.hand, want) : NO_HANDS;
  const g = coop.shared?.giant, j = coop.shared?.job, l = myLine();
  return !l ? NO_HANDS : g ? giantHands(g, coop.id, l.tension, bossWant.hand, bossWant) : j?.k === 'crate' ? crateHands(j, bossWant) : NO_HANDS;
}
/** lời nhắc rê chuột đang chớp: nút chuột, hay bên phải ghìm (-1, 1) */
let nagging: 'mouse' | -1 | 1 | null = null;
/** tấm nhắc của trận một mình và của dây vào trùm cùng một đường gọi */
function nag(what: Nag | null) { ui.nag(what); coopUi.nag(what); }
let boat: Boat | null = save.boat ? mooring() : null, aboard = false, throttle = 0, sailTo: IsleId | null = null, sailT = 0, swapped = false, saveT = 0;
let slowT = 0, slowK = 1, shake = 0, legend: LegendId | null = null, omenSeen: LegendId | null = null, suggestT = 0, endingDue = false, travelled = 0, looked = 0, partyT = 0;
const tutor = createTutor(save);
// ─── chơi chung ───
const coop = createSession({ profile: loadProfile, bait: () => save.bait, joined, left, reconnected() { me.id = coop.id; bossWarn = ''; dropAction(); }, events: onEvent, chat: onChat, room: onRoom });
const crew = createCrewView(assets); let crewReady: Promise<void> | null = null;
/** id người mình kéo cùng; id chủ thuyền mình đi nhờ; 0 = không */
let helping = 0, ride = 0, lobby = false, sendT = 0, listT = 0, striking = 0, chumWait = 0, sailed = 0, giantT = 0, offIsle = 0, carry = 0, /** số lần nhấp chuột trái từ lúc mắc dây, để đập băng */ taps = 0, /** đòn trùm đang thấy, để kêu đúng một lần */ bossAct = '', /** đòn đang được báo ở snapshot trước */ bossWarn = '';
const rideBoat: Boat = { x: 0, z: 0, heading: 0, speed: 0 };
const mateOf = (id: number) => coop.mates.find((o) => o.id === id);
const nameOf = (id: number) => coop.room?.players.find((o) => o.id === id)?.name ?? 'Ai đó';
const orderOf = (id: number) => Math.max(0, coop.room?.players.findIndex((o) => o.id === id) ?? 0);
const colorOf = (id: number) => MATE_COLORS[orderOf(id) % MATE_COLORS.length];
/** Về đầu cầu. Chơi chung thì mỗi người một chỗ, không thì hiện ra ngay trong đầu bạn mình. */
const SPOTS = [[0, 0], [0.9, 1.3], [-0.9, 1.3], [0, 2.6]] as const;
function toSpawn() { const [x, z] = SPOTS[coop.on ? orderOf(coop.id) % 4 : 0]; player.place(POI.spawn.x + x, 1, POI.spawn.z + z); }
/** dây của mình: vào mực, hoặc vào thùng hàng trôi */
function myLine() {
  const w = coop.shared, j = w?.job;
  return w?.giant?.lines.find((l) => l.id === coop.id) ?? (j?.k === 'crate' ? j.lines.find((l) => l.id === coop.id) : undefined);
}
const busyFish = (bite: boolean) => school.agents.some((a) => a.by === me.id && (a.state === 'approach' || a.state === 'nibble' || (bite && a.state === 'bite')));
/** hãm hình: chạy chậm k lần trong sec giây thật */
const slow = (sec: number, k: number) => { if (coop.on) return; slowT = sec; slowK = k; }; // chơi chung thì không làm chậm thời gian
const bump = (v: number) => { if (save.settings.shake) shake = Math.max(shake, v); };
const keys = new Set<string>(); let mouseL = false, pausedAt = 0, noLock = !canvas.requestPointerLock; // noLock: trình duyệt không có hoặc từ chối khoá chuột, chơi bằng kéo chuột
player.place(POI.spawn.x, 1, POI.spawn.z); player.yaw = 0; player.pitch = -0.12;

const ui = createUi(document.querySelector<HTMLElement>('#ui')!, {
  play() { audio.unlock(); audio.play('open'); isoTo = 0; ui.showTitle(false, false); go('walk'); lock(); },
  resume() { ui.showPause(false, save.settings); go(back); lock(); },
  buyRod(id) { trade(buyRod(save, id)); if (save.rod === id) rig.setRod(id); },
  useRod(id) { if (useRod(save, id)) { rig.setRod(id); audio.play('click'); refreshShop(); } },
  buyBait(id, n) { trade(buyBait(save, id, n)); },
  useBait(id) { pickBait(id); refreshShop(); },
  sell(i) { const v = sell(save, i); if (v > 0) { audio.play('coins'); ui.pay(v); learn('sell'); } refreshShop(); },
  keep: () => finishCatch(true), free: () => finishCatch(false),
  close() { if (phase === 'map') return toggleMap(); ui.showShop(null); ui.showBook(null); ui.showChart(null); if (phase === 'ending') { ui.showEnding(null); isoTo = 0; } go('walk'); lock(); },
  buyBoat() { const ok = buyBoat(save); trade(ok); if (ok) { boat = mooring(); audio.play('horn'); ui.toast({ keys: 'Thuyền đậu cạnh cầu cảng. Lại gần và bấm E để lên.', touch: 'Thuyền đậu cạnh cầu cảng. Lại gần rồi chạm Lên thuyền.' }, 'good'); } },
  buyChart(id) { const ok = buyChart(save, id); trade(ok); if (ok) { refillQuests(save, Math.random); const got = `Đã có hải đồ ${ISLES[id].name}.`; ui.toast({ keys: `${got} Bấm M để đi.`, touch: `${got} Mở bản đồ để đi.` }, 'good'); } },
  coop() { audio.unlock(); audio.play('open'); openLobby(); },
  claim(i) { const v = claimQuest(save, i, Math.random); if (v > 0) { audio.play('coins'); ui.pay(v); ui.toast('Thuyền trưởng trả công', 'good'); } refreshShop(); },
  sail(id) {
    if ((phase !== 'chart' && phase !== 'map') || id === isle || !save.boat || !save.charts.includes(id)) return;
    if (!coop.on) return setSail(id);
    ui.showChart(null); ui.showMap(null); isoTo = 0; coop.send({ t: 'sail', isle: id }); go('walk'); lock();
  },
  settings(s) { const picked = !s.auto && (save.settings.auto || s.quality !== save.settings.quality); save.settings = { ...s }; applySettings(picked); store(); },
  skipTutor() { tutor.skip(); endTutor(); },
  home() { if (phase !== 'title') store(); }, // còn ở tiêu đề thì chưa có gì để lưu
  reset() { save = newSave(isTouch()); store(); location.reload(); },
});
function trade(ok: boolean) { audio.play(ok ? 'buy' : 'click'); if (ok) learn('buy'); if (!ok) ui.toast('Chưa đủ xu', 'bad'); refreshShop(); }
function refreshShop() { store(); if (phase === 'shop') ui.showShop(save); }
function applySettings(picked = false) { audio.volume(save.settings.sound, save.settings.music); gfx.setQuality(save.settings.quality, picked); gfx.resize(); }
function go(p: Phase) { phase = p; }
function lock() { if (!isTouch()) canvas.requestPointerLock?.()?.catch?.(() => { /* trình duyệt từ chối: vẫn chơi được bằng kéo chuột */ }); }
function learn(e: TutorSignal) {
  if (coop.on || !tutor.step || !tutor.signal(e)) return;
  if (tutor.step) audio.play('quest', { gain: 0.5 }); else { endTutor(); audio.play('newfish'); ui.toast('Xong bài học đầu! Biển là của bạn.', 'good'); }
}
function endTutor() { save.tutored = true; store(); }
/** Mẹo hiện đúng một lần, lúc gặp lần đầu. */
const LESSONS: Record<string, Words> = {
  pull: { keys: 'Cá chạy sang một bên: giữ A hoặc D để ghìm ngược lại, tay kia vẫn giữ chuột trái.', touch: 'Cá chạy sang một bên: đẩy cần ảo ngược lại để ghìm, tay kia vẫn giữ nút Cuốn.' },
  boat: { keys: 'W / S ga và lùi, A / D lái. Dừng lại là quăng câu được. Muốn sang đảo khác thì bấm M.', touch: 'Đẩy cần trái lên để ga, xuống để lùi, sang ngang để lái. Dừng lại là quăng câu được. Muốn sang đảo khác thì mở bản đồ.' },
  jump: { keys: 'Nó sắp nhảy! Giữ S để hạ cần, không thì dây giật căng và cá dễ tuột lưỡi.', touch: 'Nó sắp nhảy! Kéo cần trái xuống để hạ cần, không thì dây giật căng và cá dễ tuột lưỡi.' },
  dive: { keys: 'Nó sắp lặn sâu. Thả chuột ra, giữ cần cao và chờ nó ngoi lên.', touch: 'Nó sắp lặn sâu. Thả nút Cuốn, giữ cần cao và chờ nó ngoi lên.' },
  puff: { keys: 'Nó phồng mình lên: cuốn lúc này chỉ tổ đứt dây. Thả chuột và đợi.', touch: 'Nó phồng mình lên: cuốn lúc này chỉ tổ đứt dây. Thả nút Cuốn và đợi.' },
  anchor: { keys: 'Nó bám đáy. Đừng giữ lì: nhấp chuột từng nhịp ngắn để cạy nó lên.', touch: 'Nó bám đáy. Đừng giữ lì: nhấp nút Cuốn từng nhịp ngắn để cạy nó lên.' },
  thrash: { keys: 'Nó lắc đầu. Nhấp nhả chuột để kim nằm trong vạch vàng, đừng chùng cũng đừng căng.', touch: 'Nó lắc đầu. Nhấp nhả nút Cuốn để kim nằm trong vạch vàng, đừng chùng cũng đừng căng.' },
};
let hintT = 0;
/** Dựng sẵn cá của đảo và biên dịch shader để không khựng khi loài mới xuất hiện. */
/** Vẽ nháp một khung có cả món đang ẩn, dưới màn che: nước toé, pháo giấy hiện lần đầu không phải đợi GPU ngay lúc cá vọt lên. */
const rehearse = () => {
  const undo: (() => void)[] = [];
  const visit = (o: THREE.Object3D, shown: boolean) => {
    const seen = shown && o.visible, m = o as THREE.InstancedMesh, g = m.geometry as THREE.InstancedBufferGeometry | undefined;
    // đèn đang tắt phải tắt nguyên: đổi số đèn là mọi vật liệu biên dịch lại
    const want = !(o as THREE.Light).isLight || seen;
    if (o.visible !== want) { o.visible = want; undo.push(() => { o.visible = !want; }); }
    if (!seen && o.frustumCulled) { o.frustumCulled = false; undo.push(() => { o.frustumCulled = true; }); }
    if (m.isInstancedMesh && !m.count) { m.count = 1; undo.push(() => { m.count = 0; }); }
    if (g?.isInstancedBufferGeometry && !g.instanceCount) { g.instanceCount = 1; undo.push(() => { g.instanceCount = 0; }); }
    for (const c of o.children) visit(c, seen);
  };
  const unstage = fishView.stage(gfx.camera, isleFish(), true);
  visit(gfx.scene, true); gfx.render(0); for (const f of undo) f();
  unstage(); gfx.render(0); // vẽ lại ngay, kẻo khung nháp lộ ra khi đang chơi
};
const isleFish = () => Object.values(SPECIES).filter((sp) => sp.isles.includes(isle)).map((sp) => sp.id);
/** Cảnh được vẽ vào bộ đệm màu tuyến tính: phải đặt sẵn một cái, không thì three biên dịch nhầm biến thể vẽ thẳng ra màn hình. */
const linear = new THREE.WebGLRenderTarget(1, 1);
/** Bắt đầu biên dịch shader của đảo hiện tại, chưa chờ xong. */
const prepare = () => {
  const ids = isleFish(); fishView.prepare(ids); gfx.renderer.setRenderTarget(linear);
  // hai lượt: cá huyền thoại lúc còn dưới nước (cá có xương) và lúc khoe dùng vật liệu khác nhau
  for (const dressed of [false, true]) { const unstage = fishView.stage(gfx.camera, ids, dressed); gfx.renderer.compile(gfx.scene, gfx.camera); unstage(); }
  gfx.renderer.setRenderTarget(null);
};
/** Đảo mới: chưa có shader mà vẽ thì luồng chính đứng nhiều giây, tới mức server tưởng rớt mạng. Nên giữ hình cũ, chờ biên dịch xong mới vẽ. */
let warming = false, warmN = 0;
function warm() {
  const n = ++warmN; warming = true;
  if (gfx.lost) return; // có lại context thì gfx gọi lại
  prepare();
  // compileAsync của three chỉ chờ một biến thể mỗi vật liệu, nên tự hỏi từng shader
  const wait = () => { if (n !== warmN || gfx.lost) return; if (gfx.renderer.info.programs!.some((p) => !(p as unknown as { isReady(): boolean }).isReady())) { setTimeout(wait, 10); return; } rehearse(); warming = false; };
  wait();
}
function setSail(id: IsleId) { ui.showChart(null); ui.showMap(null); sailTo = id; sailT = 0; swapped = false; isoTo = 1; audio.play('horn'); go('sail'); lock(); }
/** Dựng đảo mới và đưa mình về cầu. save.isle chỉ đổi sang đảo mình có hải đồ. */
function arrive(id: IsleId) {
  isle = id; if (save.charts.includes(id)) save.isle = id;
  setIsle(id); world.rebuild(); if (coop.on) crew.prime(GIANTS[id].kind); warm(); school = coop.on ? coop.school : createSchool(); boat = save.boat ? mooring() : null; aboard = false; ride = 0; throttle = 0;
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
function land() { const p = canLand(boat!); if (!p) return; aboard = false; Object.assign(boat!, mooring()); player.place(p.x, 1, p.z); audio.play('board'); }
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
  reelSoon = false;
  const rod = RODS[save.rod]; let c = charge, to = castTarget(player.pos, player.yaw, c, rod);
  while (c > 0 && !validWater(to.x, to.z)) { c = Math.max(0, c - 0.04); to = castTarget(player.pos, player.yaw, c, rod); }
  charge = 0;
  if (!validWater(to.x, to.z)) { ui.toast('Hướng này không có nước đủ sâu', 'info'); go('walk'); return; }
  rig.swing(); audio.play('cast'); fly = { t: 0, dur: flightTime(to.dist), from: rig.tip.clone(), to }; lureOut = true; lure.copy(rig.tip); go('flight'); learn('cast');
}
function reelIn() { if (coop.on) coop.send({ t: 'reel' }); ui.unshout(BITE); lureOut = false; dip = 0; dipHold = false; reelSoon = false; go('walk'); learn('reel'); }
function useUpBait() { const b = save.bait; spendBait(save); if (save.bait !== b) { rig.setBait(save.bait); ui.toast(`Hết ${BAITS[b].name.toLowerCase()}, đổi sang ${BAITS[save.bait].name.toLowerCase()}`, 'info'); } store(); }
function strike() {
  const busy = busyFish(false);
  ui.unshout(BITE);
  const f = school.strike(me.id); rig.jerk(f ? 1 : 0.5); audio.play('strike');
  if (coop.on) striking = 1; // chờ server báo 'hooked'
  else if (f) hook(f); else if (busy) early();
}
function early() { ui.toast('Giật sớm quá, cá giật mình!', 'bad'); dip = 0; learn('early'); }
/** giây đã giữ cuốn trong trận này, để hướng dẫn chuyển sang bước ghìm cá */
let reelHeld = 0;
function hook(f: FishAgent) {
  reelHeld = 0;
  fight = createFight(f, { x: player.pos.x, z: player.pos.z }, RODS[save.rod], Math.random, !coop.on && !!tutor.step);
  dip = 0; dipHold = false; want.hand = 'hold'; fovKick = 1; useUpBait(); world.splash(f.x, f.z, 0.7); audio.play('splash', { at: f }); slow(0.22, 0.25); bump(0.6); go('fight'); learn('hook');
  if (SPECIES[f.species].legend) { ui.shout(SPECIES[f.species].name.toLocaleUpperCase('vi')); audio.play('phase'); bump(1.4); }
}
/** Đổi phase của việc đang làm, kể cả khi menu tạm dừng đang đè lên. */
function setAct(p: Phase) { if (phase === 'pause') back = p; else go(p); }
function endFight(res: 'landed' | 'snapped' | 'escaped', net = 0) {
  if (phase === 'pause') { ui.showPause(false, save.settings); go(back); }
  if (coop.on) coop.school.how = { res, net };
  const f = fight!.fish; fight = null; lureOut = false; school.release(f.id, res !== 'landed');
  if (res === 'landed') {
    caught = makeCatch(f); const old = save.log[f.species], isNew = !old, isRecord = !!old && caught.cm > old.bestCm;
    const big = !!SPECIES[f.species].legend; slow(big ? 0.9 : 0.3, 0.3); bump(big ? 1.2 : 0.4); learn('land');
    // cá vọt khỏi nước trước, về tới tay rồi thẻ mới đóng dấu xuống
    world.burst(f.x, f.z, grandeur(caught)); audio.play('launch', { at: f, gain: 0.6 + 0.4 * grandeur(caught) });
    leap = { t: fishView.present(caught, gfx.camera, f), isNew, isRecord, done: onCatchQuests(save, caught, env, isle).map((i) => questText(save.quests[i])) }; go('caught');
    document.exitPointerLock?.();
  } else {
    ui.shout(res === 'snapped' ? 'ĐỨT DÂY!' : 'SỔNG MẤT!', 'bad'); audio.play(res === 'snapped' ? 'snap' : 'escape'); if (res === 'snapped') rig.snap(); world.splash(f.x, f.z, 0.5); rig.jerk(0.8); bump(0.7); learn('lose');
    ui.toast(res === 'snapped' ? { keys: 'Dây quá căng. Thả chuột sớm hơn khi cá vùng.', touch: 'Dây quá căng. Thả nút Cuốn sớm hơn khi cá vùng.' } : { keys: 'Dây chùng quá lâu. Giữ chuột trái để cuốn, chỉ thả khi được nhắc.', touch: 'Dây chùng quá lâu. Giữ nút Cuốn, chỉ thả khi được nhắc.' }, 'bad'); go('walk');
  }
}
/** con cá đáng ăn mừng tới đâu, 0..1: theo độ hiếm và chiều dài */
const grandeur = (c: Catch) => SPECIES[c.species].legend ? 1 : clamp((SPECIES[c.species].rarity - 1) * 0.16 + Math.log(Math.max(1, c.cm / 10)) * 0.13, 0.1, 0.85);
/** cá đang bay về tay / đang bay vào xô (giây còn lại) */
let leap: { t: number; isNew: boolean; isRecord: boolean; done: string[] } | null = null, stowing = 0, freed = false;
/** báo việc vừa xong; đợi cá về tay mới báo để không lộ kết quả sớm */
function tellDone(done: string[]) { for (const q of done) { ui.toast(`Xong việc: ${q}. Về sạp nhận thưởng!`, 'good'); audio.play('quest'); } }
function landInHand() {
  const a = leap!, big = !!SPECIES[caught!.species].legend; leap = null;
  ui.showCatch(caught, a); audio.play('land'); if (big) audio.play('legend'); else if (a.isNew) audio.play('newfish');
  tellDone(a.done);
  bump(0.25 + grandeur(caught!) * 0.6); if (big || a.isNew || a.isRecord) world.celebrate(lure.x, lure.z, big, gfx.camera);
}
function finishCatch(keep: boolean) {
  if (phase !== 'caught' || !caught) return;
  if (keep && save.bucket.length >= BUCKET_MAX) { ui.toast('Xô đầy rồi! Thả con này hoặc đem bán bớt.', 'bad'); return; }
  const had = save.bucket.length; addCatch(save, caught); // luôn ghi sổ; thả thì lấy lại khỏi xô
  if (!keep) { save.bucket.length = had; luck = Math.max(luck, LUCK_SEC * 0.35); ui.toast(`${SPECIES[caught.species].name} vẫy đuôi cảm ơn. May mắn +`, 'good'); }
  if (leap) tellDone(leap.done);
  leap = null; freed = !keep; stowing = fishView.stow(keep ? ui.bucketAt() : null);
  store(); caught = null; ui.showCatch(null, { isNew: false, isRecord: false }); go('walk'); learn('keep');
  endingDue ||= !save.ended && allLegends(save);
  if (endingDue) { endingDue = false; ending(); } else lock();
}
function ending() { aboard = false; ride = 0; if (boat) boat = mooring(); toSpawn(); save.ended = true; store(); isoTo = 1; go('ending'); ui.showEnding(save); world.celebrate(0, -34, true); }

// ─── tương tác ───
const near = (p: { x: number; z: number }, r: number) => Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < r;
/** Mọi việc phím E làm được ở chỗ đang đứng, việc phím E chọn đứng đầu. */
function deeds(): Deed[] {
  const l: Deed[] = []; if (phase !== 'walk') return l;
  if (coop.on) {
    if (helping) { l.push({ id: 'help', text: 'Thôi kéo cùng', run() { helping = 0; } }); return l; }
    const h = canHelp(); if (h) l.push({ id: 'help', text: `Kéo cùng ${h.name}`, run() { helping = h.id; audio.play('click'); } });
    if (ride) { const p = canLand(rideBoat); if (p) l.push({ id: 'land', text: 'Lên cầu', run() { ride = 0; player.place(p.x, 1, p.z); audio.play('board'); } }); return l; }
    if (digHere()) l.push({ id: 'dig', text: 'Giữ để đào', hold: true, run() { /* đào là giữ, xem step() */ } });
    if (nearPot()) {
      const p = coop.shared!.pot, wait = Math.ceil(p.cool - coop.now);
      if (p.cool && wait > 0) l.push({ id: 'pot', text: `Nồi canh đang nguội, còn ${wait >= 60 ? `${Math.ceil(wait / 60)} phút` : `${wait} giây`}`, info: true, run() { /* chỉ để đọc */ } });
      if (potFish() >= 0) l.push({ id: 'pot', text: 'Góp cá vào nồi canh', run: addToPot });
    }
    const r = !aboard && canRide(); if (r) l.push({ id: 'ride', text: `Đi nhờ thuyền ${r.name}`, run: () => rideWith(r) });
  }
  const b = inBoat();
  if (b) {
    if (canLand(b)) l.push({ id: 'land', text: 'Lên cầu', run: land });
    else if (atEdge(b)) l.push({ id: 'chart', text: 'Mở hải đồ', run() { b.speed = 0; audio.play('page'); go('chart'); document.exitPointerLock?.(); ui.showChart({ ...save, isle }); } });
    return l;
  }
  if (near(POI.shop, 4)) l.push({ id: 'shop', text: 'Mở sạp', run() { audio.play('open'); learn('shop'); go('shop'); document.exitPointerLock?.(); ui.showShop(save); } });
  if (near(POI.cat, 1.9)) l.push({ id: 'cat', text: save.bucket.length ? 'Cho mèo ăn cá' : 'Vuốt mèo', run: petCat });
  if (boat && near(boat, 3.2)) l.push({ id: 'board', text: 'Lên thuyền', run: board });
  return l;
}
function promptText(): string | null {
  if (coop.on && (phase === 'walk' || phase === 'wait')) {
    const o = canScoop();
    if (o) return scoopReady(o) ? `F · Vợt cá cho ${o.name}!` : `F · Vợt cá (đợi ${o.name} làm cá đuối)`;
  }
  if (phase === 'wait') return dipHold ? null : 'R · Thu dây';
  if (phase !== 'walk') return null;
  const d = deeds()[0]; if (d) return d.info ? d.text : d.hold ? 'Giữ E để đào' : `E · ${d.text}`;
  return coop.on && !ride && !aboard ? coopPrompt() : null;
}
function interact() { deeds().find((d) => !d.info)?.run(); }
function petCat() {
  world.feedCat();
  if (!save.bucket.length) { audio.play('purr'); return; }
  let i = 0; save.bucket.forEach((c, k) => { if (c.value < save.bucket[i].value) i = k; });
  const [f] = save.bucket.splice(i, 1); luck = LUCK_SEC; audio.play('meow'); audio.play('purr'); store();
  ui.toast(`Mèo xơi ${SPECIES[f.species].name.toLowerCase()}. Vận may theo bạn 2 phút!`, 'good');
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
const scoopReady = (o: Mate) => o.f!.dist <= SCOOP_DIST && o.f!.stamina < SCOOP_STAMINA && (o.f!.action === 'rest' || o.f!.action === 'tired');
/** đang thấy ánh nhẫn và chưa ai nhử được nó */
const seesRing = () => { const j = coop.shared?.job; return j?.k === 'ring' && j.spotter === coop.id && !j.by; };
const giftText = (to: Mate) => `Tặng ${SPECIES[save.bucket[save.bucket.length - 1].species].name.toLowerCase()} cho ${to.name}`;
const canChum = () => !!save.bucket.length && !coop.shared?.chum && coop.shared?.job?.k !== 'rush' && !!chumSpot();
/** Gợi ý các phím chơi chung khác, khi phím E không có việc gì. */
function coopPrompt(): string | null {
  const at = aimWater(), seen = validWater(at.x, at.z) && school.agents.some((a) => Math.hypot(a.x - at.x, a.z - at.z) < 3);
  if (seesRing()) return 'G · Chỉ chỗ chiếc nhẫn cho bạn';
  const to = giftTo(); if (to) return `T · ${giftText(to)}`;
  if (seen) return 'G · Đánh dấu chỗ có cá';
  if (canChum() && player.pitch < -0.25) return 'C · Thả mồi chung';
  return null;
}
/** Việc của các phím F, T, C, G: cảm ứng hiện mỗi việc một nút. */
function coopDeeds(): Deed[] {
  const l: Deed[] = []; if (!coop.on || helping || (phase !== 'walk' && phase !== 'wait')) return l;
  // đang chờ cá cắn cũng qua kéo cùng được: thu dây rồi qua (đang đi lại thì nút nằm trong deeds)
  const h = phase === 'wait' && canHelp(); if (h) l.push({ id: 'help', text: `Kéo cùng ${h.name}`, run() { reelIn(); helping = h.id; audio.play('click'); } });
  const o = canScoop(); if (o) l.push({ id: 'scoop', text: scoopReady(o) ? `Vợt cá cho ${o.name}!` : `Vợt cá (đợi ${o.name})`, hot: scoopReady(o), run: scoopKey });
  if (phase === 'walk') {
    const to = giftTo(); if (to) l.push({ id: 'gift', text: giftText(to), run: giftKey });
    if (canChum()) l.push({ id: 'chum', text: 'Thả mồi chung', run: chumKey });
  }
  const at = aimWater(), ring = seesRing(); if (ring || validWater(at.x, at.z)) l.push({ id: 'point', text: ring ? 'Chỉ chỗ nhẫn' : 'Đánh dấu', hot: ring, run: pointKey });
  return l;
}
function rideWith(r: Mate) { ride = r.id; Object.assign(rideBoat, { x: r.boat!.x, z: r.boat!.z, heading: r.boat!.h, speed: r.boat!.v }); player.yaw = -r.boat!.h; player.pitch = -0.1; audio.play('board'); }
function pointKey() { coop.send({ t: 'point', ...aimWater() }); }
const emote = (n: number) => coop.send({ t: 'emote', n });
function vote(on: boolean) { const v = coop.shared?.voyage; if (v && !v.yes.includes(coop.id)) coop.send({ t: 'vote', on }); }
function scoopKey() {
  const o = canScoop();
  if (o) { coop.send({ t: 'scoop', to: o.id }); audio.play('splash', { gain: 0.6 }); }
}
function chumKey() {
  if (coop.shared?.job?.k === 'rush') { ui.toast('Cá đang về rồi, khỏi thả mồi', 'info'); return; }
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
  else if (code === 'KeyG') pointKey();
  else if (/^Digit[6-9]$/.test(code)) emote(+code[5] - 6);
}

// ─── chơi chung: nhiệm vụ cả phòng ───
/** đang đứng đúng chỗ kho báu */
function digHere(): boolean {
  const j = coop.shared?.job;
  return coop.on && j?.k === 'chest' && !aboard && !ride && !helping && near(j, CHEST.r);
}
/** Sạp đứng gần nồi: chỗ hai vùng chồng nhau thì sát nồi mới tính là nồi, còn lại nhường sạp. */
const nearPot = () => !aboard && near(POT_AT, POT.r) && (!near(POI.shop, 4) || near(POT_AT, 1.2));
/** con sẽ góp: rẻ nhất trong các loài nồi chưa có, không có thì rẻ nhất; -1 = không góp được */
function potFish(): number {
  const p = coop.shared!.pot;
  if (p.cool || p.by.includes(coop.id) || !coop.mates.some((o) => !o.away)) return -1;
  const rank = (c: Catch) => (p.kinds.includes(c.species) ? 1e9 : 0) + c.value;
  let best = -1;
  save.bucket.forEach((c, i) => { if (best < 0 || rank(c) < rank(save.bucket[best])) best = i; });
  return best;
}
/** Cá chỉ rời xô khi server xác nhận, để rớt mạng không mất cá; `holding` chặn bấm đúp trong lúc chờ. */
let holding = 0;
function addToPot() {
  const i = potFish();
  if (i < 0) return;
  if (holding <= 0) { holding = 1.5; coop.send({ t: 'pot', species: save.bucket[i].species }); }
}
const giftTo = () => (save.bucket.length && !aboard && !ride ? coop.mates.find((o) => !o.away && near(o, GIFT_R)) : undefined);
function giftKey() {
  const o = giftTo();
  if (o && holding <= 0) { holding = 1.5; coop.send({ t: 'gift', to: o.id, c: save.bucket[save.bucket.length - 1] }); }
}
/** Lấy khỏi xô con đúng loài (và đúng cỡ nếu biết), ưu tiên con rẻ nhất. */
function takeFish(species: Catch['species'], cm?: number) {
  let best = -1;
  save.bucket.forEach((c, i) => { if (c.species === species && (cm === undefined || c.cm === cm) && (best < 0 || c.value < save.bucket[best].value)) best = i; });
  if (best >= 0) save.bucket.splice(best, 1);
  holding = 0; store();
  if (phase === 'shop') ui.showShop(save);
}
function onPot(e: Extract<CoopEvent, { e: 'pot' }>) {
  const fish = SPECIES[e.species].name.toLowerCase();
  if (e.k === 'add') {
    if (e.id === coop.id) { takeFish(e.species); audio.play('plop'); ui.toast(`Góp ${fish} vào nồi canh`, 'good'); }
    else coopUi.line(null, `${nameOf(e.id)} góp ${fish} vào nồi canh`, null);
    return;
  }
  luck = Math.max(luck, e.sec); crew.feast(); audio.play('newfish');
  ui.toast(`Nồi canh chín! May mắn ${e.sec} giây nhờ ${Math.round((e.sec - POT.base) / POT.each)} loài cá`, 'good');
}
function onGift(e: Extract<CoopEvent, { e: 'gift' }>) {
  const fish = SPECIES[e.c.species].name.toLowerCase();
  if (e.from === coop.id) { takeFish(e.c.species, e.c.cm); audio.play('plop'); ui.toast(`Đã tặng ${fish} cho ${nameOf(e.to)}`, 'good'); }
  else if (e.to === coop.id) {
    // cá được tặng không phải cá mình câu: không ghi sổ, không tính việc
    const full = save.bucket.length >= BUCKET_MAX;
    if (full) save.coins += e.c.value; else save.bucket.push(e.c);
    store(); audio.play(full ? 'coin' : 'plop');
    if (phase === 'shop') ui.showShop(save);
    ui.toast(full ? `${nameOf(e.from)} tặng ${fish}, xô đầy nên đổi thành ${e.c.value} xu` : `${nameOf(e.from)} tặng bạn một con ${fish}`, 'good');
  }
}
/** Thêm một việc chung đã xong; lên cấp thì hô tên cấp. */
function crewUp() {
  const was = rankOf(save.crew);
  const now = rankOf(++save.crew);
  if (now !== was) { ui.shout(now.toLocaleUpperCase('vi')); audio.play('quest'); coopUi.line(null, `Bạn lên cấp ${now}`, null); }
}
/** chỗ của việc ở snapshot gần nhất: lúc tin thắng tới thì việc đã hết */
const spot = { x: 0, z: -34 };
let myTurn = false;
function onOrder(e: Extract<CoopEvent, { e: 'order' }>) {
  if (e.k !== 'done' || !e.share.includes(coop.id)) return;
  save.coins += e.coins; audio.play('coins'); ui.pay(e.coins); audio.play('quest', { gain: 0.6 }); world.celebrate(0, -34, false, gfx.camera);
  ui.toast(`Xong đơn hàng chung! +${e.coins} xu${e.all ? ', cả nhóm cùng góp' : ''}`, 'good');
  crewUp(); store();
}
function onJob(e: Extract<CoopEvent, { e: 'job' }>) {
  const mine = e.id === coop.id, name = JOBS[e.job].name;
  if (e.k === 'start') { ui.shout(name.toLocaleUpperCase('vi')); audio.play('horn'); coopUi.line(null, `Việc chung: ${name}`, null); }
  else if (e.k === 'hook' && mine) hookShared();
  else if (e.k === 'snap' && mine) snapShared('Quăng lại vào thùng để mắc dây tiếp');
  else if (e.k === 'win' || e.k === 'lose') {
    if (e.job === 'crate') dropLine();
    if (e.k === 'lose') { ui.toast(`${name}: lỡ mất rồi, lần sau làm tiếp nhé`, 'info'); return; }
    if (!e.share.includes(coop.id)) return;
    save.coins += e.coins; save.baits.shrimp += e.bait; audio.play('coins'); ui.pay(e.coins); audio.play('quest', { gain: 0.6 });
    if (e.job === 'crate' || e.job === 'chest') { crew.loot(e.job, spot.x, spot.z); world.celebrate(spot.x, spot.z, false); } else world.celebrate(0, -34, false);
    ui.toast(`${name} thành công! +${e.coins} xu${e.bait ? `, +${e.bait} ${BAITS.shrimp.name.toLowerCase()}` : ''}`, 'good');
    crewUp(); store();
  }
}
/** Mắc dây vào vật chung (mực, thùng): chỉ nhận khi đang chờ cá, đang bận thì bảo server thu dây. */
function hookShared() {
  if (phase === 'pause' || phase === 'wait' || phase === 'flight') { setAct('giant'); lureOut = false; fly = null; reelSoon = false; giantT = 0; taps = 0; audio.play('phase'); bump(1); }
  else coop.send({ t: 'reel' });
}
/** Đang tạm dừng trong phòng thì chữ lớn và thông báo ngắn tan trước khi đóng bảng: để lại một dòng chat. */
function tellLater(text: string) { if (phase === 'pause') coopUi.line(null, text, null); }
function snapShared(tip: string) { ui.shout('ĐỨT DÂY!', 'bad'); tellLater('Bạn bị đứt dây'); audio.play('snap'); rig.snap(); rig.jerk(0.8); bump(0.7); dropAction(); ui.toast(tip, 'info'); }
/** vật kéo chung đã hết: ai đang giữ dây thì về đi lại */
function dropLine() { if ((phase === 'pause' ? back : phase) === 'giant') dropAction(); }

// ─── chơi chung: phòng và sự kiện ───
function setRoomUrl(code: string | null) {
  const q = new URLSearchParams(location.search);
  if (code) q.set('room', code); else q.delete('room');
  history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
}
function openLobby() { lobby = true; listT = 0; coop.refresh(); }
/** Bỏ việc đang làm dở, không đụng tới thẻ cá đã bắt. */
function dropAction() {
  fight = null; lureOut = false; fly = null; reelSoon = false; charge = 0; dip = 0; dipHold = false; helping = 0; striking = 0; mouseL = false; coop.school.own = 0; ui.unshout(BITE);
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
    player.place(mine.x, mine.y, mine.z); player.yaw = mine.yaw; player.pitch = mine.pitch;
    if (boat && mine.boat) Object.assign(boat, { x: mine.boat.x, z: mine.boat.z, heading: mine.boat.h, speed: 0 });
    if (boat && mine.aboard === coop.id) aboard = true; else if (mine.aboard) ride = mine.aboard;
  }
  if (phase === 'title') { isoTo = 0; ui.showTitle(false, false); go('walk'); }
  ui.hint({ keys: '6–9 biểu cảm · G đánh dấu chỗ cá · Enter để chat', touch: 'Góc phải trên có chat và biểu cảm. Nhìn ra nước rồi chạm Đánh dấu để chỉ chỗ cá.' }); hintT = 8;
  crewReady ??= crew.load().then(() => { gfx.scene.add(crew.group); });
  void crewReady.then(() => { if (coop.on) { crew.prime(GIANTS[isle].kind); warm(); } });
}
function left(why: string | null) {
  coopUi.showInvite(null, []);
  if (clock === solo) return; // chưa vào tới phòng (mã sai, phòng đầy)
  setRoomUrl(null); bossWarn = ''; dropAction(); closeScreens(); crew.clear(); ride = 0; holding = 0; myTurn = false;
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
/** Đòn lao chạm đúng chỗ người bị nhắm; ai trong phòng cũng thấy, người đó rung mạnh hơn. */
function lungeHit(id: number) {
  const mine = id === coop.id, at = mine ? player.pos : mateOf(id);
  if (!at) return;
  const floor = onDeck(at.x, at.z) ? groundAt(at.x, at.z) : undefined;
  world.splash(at.x, at.z, 1, floor); world.ripple(at.x, at.z, 2.5, floor); bump(mine ? 1.4 : 0.6);
}
/** Tiếng cho ba đòn riêng: lúc báo, lúc vỡ băng hoặc lật được. */
function bossCues(g: GiantState | null) {
  const now = g?.warn?.action ?? g?.action ?? '';
  if (lungeLands(bossWarn, g)) lungeHit(g!.target);
  bossWarn = g?.warn?.action ?? '';
  if (now === bossAct) return;
  if (g?.warn && (now === 'freeze' || now === 'heat' || now === 'turn')) audio.play('warn');
  else if (now === 'tired' && (bossAct === 'freeze' || bossAct === 'turn')) { audio.play('phase'); world.splash(g!.x, g!.z, 1); bump(1); }
  bossAct = now;
}
function onGiant(e: Extract<CoopEvent, { e: 'giant' }>) {
  const mine = e.id === coop.id;
  if (e.k === 'near') { ui.shout(`${GIANTS[isle].name.toLocaleUpperCase('vi')}!`); audio.play('omen'); coopUi.line(null, `${GIANTS[isle].name} nổi lên ngoài đầu cầu!`, null); }
  else if (e.k === 'hook' && mine) hookShared();
  else if (e.k === 'snap' && mine) snapShared('Quăng lại vào vòng để mắc dây tiếp');
  else if (e.k === 'phase') { ui.shout('NÓ NỔI GIẬN!'); audio.play('phase'); bump(1); }
  else if (e.k === 'win') {
    dropAction(); world.celebrate(GIANT.spot.x, GIANT.spot.z, true); audio.play('legend'); audio.play('firework');
    if (e.share.includes(coop.id)) { save.coins += GIANTS[isle].reward; save.giants++; store(); ui.toast(`Hạ được ${GIANTS[isle].name}! +${GIANTS[isle].reward} xu`, 'good'); }
  } else if (e.k === 'gone') { dropAction(); ui.toast(`${GIANTS[isle].name} lặn mất rồi`, 'bad'); }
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
    case 'order': onOrder(e); break;
    case 'job': onJob(e); break;
    case 'pot': onPot(e); break;
    case 'gift': onGift(e); break;
    case 'voyage':
      if (e.k === 'go') { dropAction(); closeScreens(); sailed = 3; if (phase !== 'caught' && phase !== 'ending') setSail(e.isle); }
      else if (e.k === 'cancel') coopUi.line(null, `Không đi ${ISLES[e.isle].name} nữa`, null);
      else audio.play('horn');
      break;
    case 'thunder': coop.clock.thunder(); break;
  }
}
const coopUi = createCoopUi(document.querySelector<HTMLElement>('#ui')!, {
  open: openLobby, close() { lobby = false; coopUi.showLobby(null); coop.cancel(); }, refresh: () => coop.refresh(),
  profile(name, skin) { saveProfile({ name, skin }); coop.setProfile(name, skin); },
  create: () => coop.create({ isle, day: env.day, hour: Math.round(env.hour * 100) / 100, weather: env.weather }), join: (code) => coop.join(code),
  leave() { coop.leave(); }, chat: (text) => coop.send({ t: 'chat', text }), vote,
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
  hud.order = w.order; hud.job = w.job; hud.pot = w.pot; hud.crew = save.crew;
  // làm tròn mét, nhưng không để số tròn nói ngược với tầm đào thật
  const d = w.job?.k === 'chest' ? Math.hypot(w.job.x - player.pos.x, w.job.z - player.pos.z) : null;
  hud.chest = d === null ? null : d <= CHEST.r ? Math.min(Math.floor(CHEST.r), Math.round(d)) : Math.max(Math.ceil(CHEST.r), Math.round(d));
  return hud;
}
const pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, v: 0, k: 'walk', rod: 'bamboo', reel: false, steer: 0, lower: false, lure: null, boat: null, aboard: 0, help: 0, f: null, crew: 0, taps: 0 };
/** Gửi tư thế của mình đều đặn để người khác vẽ. */
function sendPose(act: Phase) {
  const f = fight, lower = lowering();
  pose.x = player.pos.x; pose.y = player.pos.y; pose.z = player.pos.z; pose.yaw = player.yaw; pose.pitch = player.pitch; pose.v = player.speed; pose.rod = save.rod;
  pose.k = act === 'fight' ? 'fight' : act === 'giant' ? 'giant' : helping ? 'help' : act === 'charge' ? 'charge' : act === 'wait' || act === 'flight' ? 'wait' : act === 'walk' && phase !== 'pause' ? (digging ? 'dig' : 'walk') : 'busy';
  pose.crew = save.crew;
  pose.reel = mouseL && (act === 'fight' || act === 'giant' || !!helping); // trùm chỉ cần biết đang ghì phía nào: làm tròn để khỏi gửi số lẻ
  pose.steer = act === 'fight' ? rs.steer : act === 'giant' && Math.abs(rs.steer) > 0.4 ? Math.sign(rs.steer) : 0; pose.taps = taps; pose.lower = lower && (act === 'fight' || act === 'giant');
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
    if (!document.hidden && (listT += dt) > 5) { listT = 0; coop.refresh(); }
    const p = loadProfile();
    coopUi.showLobby({ up: coop.online, name: p.name, skin: p.skin, list: coop.list, error: coop.error, busy: coop.busy });
  }
  coop.frame(dt);
  if (!coop.on) return;
  bossCues(coop.shared!.giant);
  const j = coop.shared!.job;
  if (j && 'x' in j) { spot.x = j.x; spot.z = j.z; }
  const turn = j?.k === 'relay' && j.ids[j.i] === coop.id;
  if (turn && !myTurn) audio.play('quest');
  myTurn = turn;
  holding -= dt; chumWait -= dt; striking = Math.max(0, striking - dt); sailed -= dt;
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

// ─── hành động: chuột, phím và nút cảm ứng cùng gọi ───
/** Nhấn chuột trái hay nút lớn: lấy lực, giật, cuốn. */
function press() {
  mouseL = true; nudge.reset(); if (nagging === 'mouse') { nagging = null; nag(null); }
  if (phase === 'giant') taps++;
  if (helping) return;
  if (phase === 'walk' && iso < 0.02) { if ((aboard && Math.abs(boat!.speed) > 1) || (ride && Math.abs(rideBoat.speed) > 1)) { ui.toast('Dừng thuyền rồi hãy quăng', 'info'); return; } charge = 0; chargeUp = true; audio.play('charge'); go('charge'); }
  else if (phase === 'wait') { retrieveT = 0; strike(); }
}
function release() { mouseL = false; if (phase === 'charge') throwLine(); }
/** Nhả hết mà không quăng: bị ngắt giữa chừng, đổi giữa chuột và cảm ứng. */
function drop() { keys.clear(); mouseL = false; if (phase === 'charge') { charge = 0; go('walk'); } }
function twitch() { if (phase !== 'wait') return; rig.jerk(0.25); world.ripple(lure.x, lure.z, 0.8); schoolEvents(school.twitch(me.id)); dip = Math.max(dip, 0.25); }
/** Thu dây; dây còn bay thì đợi chạm nước, đang mắc vật chung thì bỏ dây. */
function letGo() { if (phase === 'wait') reelIn(); else if (phase === 'flight') reelSoon = true; else if (phase === 'giant') { coop.send({ t: 'reel' }); dropAction(); } }
const canJump = () => phase === 'walk' && !aboard && !ride && !helping && !digging && iso < 0.02;
const touch = createTouch(document.querySelector<HTMLElement>('#ui')!, {
  press() { audio.unlock(); press(); }, release: (cancelled) => { if (cancelled) drop(); else release(); },
  look: (dx, dy) => player.look(dx, dy, save.settings.sens * (phase === 'wait' ? 0.6 : 1)),
  jump() { if (canJump()) player.jump(); }, twitch, reelIn: letGo, book: toggleBook, map: toggleMap, pause, chat() { if (coopUi.openChat()) drop(); }, emote,
});
onInputMode(drop);
const stick = { x: 0, y: 0 }; let stickHeld = false;
const lowering = () => keys.has('KeyS') || keys.has('ArrowDown') || keys.has('Space') || fightStick(touch.stick).lower;

addEventListener('keydown', (e) => {
  if (e.repeat || lobby || coopUi.typing) return;
  if (coop.on) {
    if (e.code === 'Enter' && coopUi.openChat()) { e.preventDefault(); keys.clear(); mouseL = false; return; }
    if (e.code === 'KeyY' || e.code === 'KeyN') vote(e.code === 'KeyY');
  }
  keys.add(e.code);
  if (e.code === 'Escape') { if (phase === 'shop' || phase === 'chart') { ui.showShop(null); ui.showChart(null); go('walk'); lock(); } else if (phase === 'book') toggleBook(); else if (phase === 'pause') { if (performance.now() - pausedAt < 300) return; /* cùng một lần nhấn Esc vừa nhả chuột */ ui.showPause(false, save.settings); go(back); lock(); } else if (phase === 'map') toggleMap(); else pause(); }
  else if (e.code === 'KeyM') toggleMap();
  else if (e.code === 'KeyB') toggleBook();
  else if (e.code === 'KeyE') { if (phase === 'walk') interact(); else if (phase === 'caught') finishCatch(true); }
  else if (e.code === 'KeyF' && phase === 'caught') finishCatch(false);
  else if (e.code === 'KeyR' && (phase === 'wait' || phase === 'flight' || phase === 'giant')) letGo();
  else if (coop.on && e.code === 'KeyT' && phase === 'walk') giftKey();
  else if (coop.on && (e.code === 'KeyF' || e.code === 'KeyC' || e.code === 'KeyG' || /^Digit[6-9]$/.test(e.code))) coopKey(e.code);
  else if (/^Digit[1-5]$/.test(e.code) && phase === 'walk') pickBait(BAIT_KEYS[+e.code[5] - 1]);
  else if (e.code === 'Space' && canJump()) player.jump();
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouseL = false; pause(); });
onInterrupt(() => { keys.clear(); mouseL = false; });
const phone = setupPhone({ onCover: (on) => { if (on) pause(); } });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { if (!isTouch()) pause(); } else noLock = false; });
document.addEventListener('pointerlockerror', () => { noLock = true; });
addEventListener('mousemove', (e) => {
  // trong trận rê chuột không làm gì cả, chỉ để ý xem người chơi có đang tưởng là kéo được cá
  if (phase === 'fight' || phase === 'giant') {
    if (isTouch()) return;
    const h = handsNow(), what = nudge.move(e.movementX, h, mouseL, rs.steer);
    if (!what) return;
    nagging = what === 'mouse' ? what : h.side || 1; hintT = 4;
    nag(nagging !== 'mouse' ? (nagging < 0 ? 'left' : 'right') : h.hand === 'free' ? null : h.hand);
    return;
  }
  if (document.pointerLockElement !== canvas && !(e.buttons & 1 && e.target === canvas)) return;
  if (phase === 'walk' || phase === 'charge' || phase === 'wait' || phase === 'flight') player.look(e.movementX, e.movementY, save.settings.sens * (phase === 'wait' ? 0.6 : 1));
});
canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (MODAL.has(phase) && phase !== 'caught' && phase !== 'pause') return;
  if (document.pointerLockElement !== canvas && phase !== 'caught') { lock(); if (!noLock) return; } // cú bấm đầu chỉ để bắt lại chuột
  if (isTouch()) return; // chuột giả do trình duyệt sinh ra sau cú chạm
  if (e.button === 2 && phase === 'wait') return twitch();
  if (e.button === 0) press();
});
addEventListener('mouseup', (e) => { if (e.button === 0 && !isTouch()) release(); });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => gfx.resize());

/** lời hô lúc cá cắn: đã giật hay đã bỏ thì gỡ ngay, không thì nó còn bảo bấm trong lúc tấm nhắc bảo giữ */
const BITE = { keys: 'BẤM CHUỘT TRÁI!', touch: 'CHẠM NÚT GIẬT!' };
function schoolEvents(ev: ReturnType<typeof school.update>) {
  for (const { type, fish } of ev) {
    if (type === 'nibble') { learn('nibble'); dip = 0.45; audio.play('nibble', { at: lure }); world.ripple(lure.x, lure.z, 0.6); rig.jerk(0.12); }
    else if (type === 'bite') { dip = 1; dipHold = true; fovKick = 0.6; audio.play('bite', { at: lure }); ui.shout(BITE); world.splash(lure.x, lure.z, 0.75); world.ripple(lure.x, lure.z, 2.2); } // cột nước, khác hẳn vòng gợn lúc nhấm
    else if (type === 'missed') { dipHold = false; dip = 0; rig.pop(); audio.play('miss', { at: lure }); world.ripple(lure.x, lure.z, 0.9); ui.shout('HỤT RỒI!', 'soft'); const gone = `${SPECIES[fish.species].name} nhả mồi mất rồi`; ui.toast({ keys: `${gone}. Phao chìm thì bấm chuột trái ngay!`, touch: `${gone}. Phao chìm thì chạm nút Giật ngay!` }, 'bad'); tellLater(gone); useUpBait(); }
    else if (type === 'spook') dip = Math.min(dip, 0.2);
  }
}

// ─── camera ───
const ISO = { yaw: 2.456, pitch: -0.635, r: 172, x: 0, y: -6, z: -4 }, fwd = new THREE.Vector3();
const ramp = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function moveCamera(dt: number) {
  const cam = gfx.camera; iso += clamp(isoTo - iso, -dt / 2, dt / 2); isoSpin += dt * (phase === 'title' ? 0.05 : 0.015) * (iso > 0 ? 1 : 0);
  const k = iso * iso * iso * (iso * (iso * 6 - 15) + 10); world.setDiorama(k);
  let fov = 62 - (phase === 'fight' ? 5 : 0) - charge * 3 + fovKick * 4 * ATMOS.motion;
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
  if (shake > 0.002) { shake *= Math.exp(-5 * dt); const s = shake * ATMOS.motion; cam.rotation.x += Math.sin(time * 71) * s * 0.012; cam.rotation.y += Math.sin(time * 57 + 2) * s * 0.012; cam.rotation.z = Math.sin(time * 63 + 4) * s * 0.01; }
  if (digging) cam.position.y -= Math.abs(Math.sin(time * 5.7)) * 0.07; // nhún theo nhịp xẻng
  cam.updateMatrixWorld();
}
let titleShift = 0.2;
function aimAt(x: number, y: number, z: number, dt: number, speed: number, offYaw = 0) {
  const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz);
  player.yaw += wrap(Math.atan2(-dx, -dz) + offYaw - player.yaw) * damp(speed, dt);
  player.pitch += (Math.atan2(y - player.pos.y - 1.65, d) - player.pitch) * damp(speed, dt);
}

// ─── vòng lặp ───
const rs: RigState = { phase, charge: 0, lure: null, tension: 0, reeling: false, steer: 0, lower: false, dip: 0, walk: 0, aboard: false, helping: false, pulled: null };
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
/** đang giữ E đào kho báu; nhịp tiếng xúc cát */
let digging = false, digT = 0;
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
const NONE: Deed[] = [];
/** Cảm ứng: việc đã nằm trên nút, chỉ còn chữ của việc chưa làm được. */
const touchPrompt = () => deeds().find((d) => d.info)?.text ?? null;
const ov = { x: 0, z: 0, k: 0, color: 0 }, ear = { x: 0, z: 0, yaw: 0 };
function step(real: number) {
  const dt = slowT > 0 ? real * slowK : real; slowT = Math.max(0, slowT - real);
  coopStep(real);
  const clear = !MODAL.has(phase) && iso <= 0.03 && !lobby && !coopUi.typing && !phone.covered, tap = clear && isTouch();
  touch.update({ on: clear, phase, coop: coop.on, helping: !!helping, jump: canJump(), bite: dipHold, deeds: tap ? [...deeds(), ...coopDeeds()] : NONE });
  const playing = (phase !== 'pause' && !gfx.lost) || coop.on; // mất hình thì dừng như tạm dừng; chơi chung thì không dừng thế giới
  phone.playing(playing && phase !== 'title');
  const act: Phase = phase === 'pause' && coop.on ? back : phase;
  if (playing) {
    nudge.tick(real);
    // đã ghìm đúng bên, hoặc đòn đó đã qua: thôi chớp
    if (typeof nagging === 'number' && (Math.sign(rs.steer) === nagging || handsNow().side !== nagging)) { nagging = null; nag(null); }
    time += dt; luck = Math.max(0, luck - dt); fovKick *= Math.exp(-6 * dt); if (hintT > 0 && (hintT -= dt) <= 0) ui.hint(null);
    digging = phase === 'walk' && digHere() && (touch.digging || (keys.has('KeyE') && !canHelp()));
    if (!digging) digT = 0; else if ((digT -= real) <= 0) { digT = 0.55; audio.play('step', { gain: 1, rate: 0.75 }); }
    const free = (phase === 'walk' || phase === 'charge') && !coopUi.typing && !digging;
    move.x = free ? axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') : 0; move.y = free ? axis('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown') : 0;
    let run = keys.has('ShiftLeft');
    stickHeld = stillFighting(stickHeld, act === 'fight' || act === 'giant', touch.stick);
    if (free && !stickHeld) { if (aboard) boatStick(touch.stick, stick); else run = walkStick(touch.stick, stick) || run; move.x = clamp(move.x + stick.x, -1, 1); move.y = clamp(move.y + stick.y, -1, 1); }
    if (phase === 'charge') { move.x *= 0.4; move.y *= 0.4; charge += (chargeUp ? 1 : -1) * dt / 1.15; if (charge >= 1) { charge = 1; chargeUp = false; } if (charge <= 0.05 && !chargeUp) chargeUp = true; }
    if (phase === 'shop') aimAt(POI.shop.x, 1.9, POI.shop.z, dt, 5, -0.42);
    if (phase === 'giant') {
      const g = coop.shared?.giant, j = coop.shared?.job;
      if (g) aimAt(g.x, 1.5, g.z, dt, 3, 0); else if (j?.k === 'crate') aimAt(j.x, 0.6, j.z, dt, 3, 0);
    }
    // ghì cần khi đấu trùm (đòn turn); hết pha thì thẳng lại
    if (phase === 'giant' && coop.shared?.giant) { rs.steer = clamp(axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') + fightStick(touch.stick).steer, -1, 1); }
    else if (act !== 'fight') rs.steer = 0;
    if (phase === 'fight' && fight) aimAt(fight.fish.x, 0.1, fight.fish.z, dt, 3.2, 0);
    for (const e of clock.update(dt)) { if (e === 'thunder') audio.play('thunder'); }
    if (leap && (leap.t -= dt) <= 0) landInHand();
    if (stowing > 0 && (stowing -= dt) <= 0) { if (freed) { world.splash(lure.x, lure.z, 0.6); audio.play('splash', { gain: 0.7, at: lure }); } else { audio.play('stow'); ui.stowed(); } }
    if ((saveT += dt) > 20) { saveT = 0; store(); }
    const b = inBoat();
    if (b) {
      throttle = phase === 'walk' && iso < 0.4 ? move.y : 0; const h = b.heading;
      stepBoat(b, dt, throttle, throttle || Math.abs(b.speed) > 0.2 ? move.x : 0, env.wind);
      player.yaw -= wrap(b.heading - h);
      // chở bạn thì lùi về ghế lái và nhổm lên, không thì bạn ngồi trước che hết tầm nhìn
      carry += ((coop.mates.some((o) => o.aboard === coop.id) ? 1 : 0) - carry) * damp(5, dt); sitIn(b, 0, seatOf(0, 0)[1] * carry, 0.6 * carry);
    } else if (ride) sitIn(rideBoat, ...seatOf(orderOf(coop.id), orderOf(ride)));
    else {
      const air = player.air; player.update(dt, move, run, !free || iso > 0.4);
      if (air && !player.air) stepDist = Infinity; // chạm đất: kêu một tiếng ngay
    }
    sailing(dt);
    if (!b && !ride && !player.air) stepDist += player.speed * dt; if (stepDist > 1.9) { stepDist = 0; audio.play(onDeck(player.pos.x, player.pos.z) ? 'stepWood' : 'step', { gain: 0.5 }); }

    if (reelSoon && phase === 'wait') reelIn(); // đã qua một khung 'wait' nên cần có hình thu dây
    if (act === 'flight' && fly) {
      fly.t += dt; const k = Math.min(1, fly.t / fly.dur), p = flight(fly.from, fly.to, k); lure.set(p.x, p.y, p.z);
      if (k >= 1) { fly = null; world.splash(lure.x, lure.z, 0.55); world.ripple(lure.x, lure.z, 1.3); audio.play('plop', { at: lure }); school.splash(lure.x, lure.z); setAct('wait'); }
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
      const steer = clamp(axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') + fightStick(touch.stick).steer, -1, 1), lower = lowering();
      const f = fight; rs.steer = steer; rs.lower = lower;
      if (mouseL && reelHeld < 1.5 && (reelHeld += dt) >= 1.5) learn('reeled');
      for (const e of f.step(dt, { reel: mouseL, steer, lower }, coop.on ? crewHelp() : undefined)) {
        if (e === 'warn') { audio.play('warn'); const a = f.warn?.action; if (a && a in LESSONS && !(a === 'pull' && !coop.on && tutor.step)) teach(a); }
        else if (e === 'phase') { ui.shout('NÓ NỔI GIẬN!'); audio.play('phase'); world.splash(f.fish.x, f.fish.z, 1); bump(1.2); slow(0.35, 0.35); rig.jerk(0.6); }
        else if (e === 'jump') { fishView.jump(); world.splash(f.fish.x, f.fish.z, 0.9); audio.play('jump', { at: f.fish }); }
        else if (e === 'pull' || e === 'dive' || e === 'puff') { world.splash(f.fish.x, f.fish.z, 0.45); audio.play('splash', { gain: 0.6, at: f.fish }); rig.jerk(0.2); }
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
  rs.phase = mode === 'giant' ? 'fight' : mode; rs.charge = charge; rs.lure = lureOut ? lure : null; rs.tension = fight?.tension ?? line?.tension ?? 0; rs.reeling = (!!fight || mode === 'giant' || !!helping) && mouseL; rs.dip = dip; rs.walk = aboard || player.air ? 0 : player.speed; rs.aboard = aboard || !!ride; rs.helping = helping > 0; rs.pulled = coop.on ? crew.pulled : null; // crew.update chạy sau nên trễ một khung
  rig.update(playing ? dt : 0, time, rs);
  fishView.update(playing ? dt : 0, time, school.agents, fight, fight ? hooked : null);
  if (coop.on) crew.update(playing ? dt : 0, time, { mates: coop.mates, me: coop.id, order: orderOf(coop.id), boat: inBoat(), mine: rig.tip, helping, chum: coop.shared!.chum, giant: coop.shared!.giant, job: coop.shared!.job, pot: coop.shared!.pot, now: coop.now, camera: gfx.camera });
  gfx.setEnv(env); world.update(playing ? dt : 0, time, gfx.camera, env, school.agents); boatView.update(playing ? dt : 0, time, boat, aboard, throttle);
  const rod = RODS[save.rod];
  hs.phase = phase === 'walk' && iso > 0.03 ? 'title' : phase; hs.coins = save.coins; hs.bucket = save.bucket.length - (stowing > 0 && !freed ? 1 : 0); hs.rod = rod; hs.bait = BAITS[save.bait]; hs.baitLeft = save.bait === 'worm' ? Infinity : save.baits[save.bait];
  hs.charge = charge; hs.castDist = phase === 'charge' ? castTarget(player.pos, player.yaw, charge, rod).dist : 0; hs.fight = fight; hs.bite = phase === 'wait' && dipHold; hs.prompt = isTouch() ? touchPrompt() : promptText(); hs.luck = Math.min(1, luck / LUCK_SEC);
  hs.isle = isle; hs.quests = save.quests; hs.boatSpeed = aboard ? Math.abs(boat!.speed) : ride ? Math.abs(rideBoat.speed) : null;
  pointTutor(); ui.update(real, hs); coopUi.update(real, coopHud());
  ear.x = player.pos.x; ear.z = player.pos.z; ear.yaw = player.yaw;
  audio.update(dt, { ear, reel: (fight || mode === 'giant') && mouseL && playing ? rod.reel : 0, tension: playing ? rs.tension : 0, shore: 1 - clamp(Math.abs(heightAt(player.pos.x, player.pos.z)) / 3, 0, 0.7), map: iso > 0.5, env, isle, boat: aboard ? Math.min(1, Math.abs(boat!.speed) / 7) : 0, mood: phase === 'ending' ? 3 : fight ? (SPECIES[fight.fish.species].legend ? 2 : 1) : mode === 'giant' ? 2 : 0 });
}

let last = performance.now();
function frame(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!warming) step(dt); if (!warming) gfx.render(dt); requestAnimationFrame(frame); }

rig.setRod(save.rod); rig.setBait(save.bait); applySettings(); ui.showTitle(true, !!raw);
gfx.setEnv(env); prepare(); rehearse(); // đặt ảnh trời trước, kẻo mồi nhầm biến thể không có environment
visit('fishing');
const invite = new URLSearchParams(location.search).get('room')?.toUpperCase();
if (invite) { openLobby(); coop.join(invite); }
requestAnimationFrame((t) => { last = t; frame(t); loadEl.style.opacity = '0'; setTimeout(() => loadEl.remove(), 700); document.title = import.meta.env.DEV && location.search.includes('test') ? 'ready' : document.title; });
/** chỉ bản dev: dựng ngay khoảnh khắc hết trận để quay thử, khỏi chờ cá cắn */
const demo = (species: FishAgent['species'], cm: number, res: 'landed' | 'snapped' | 'escaped' = 'landed', x = player.pos.x, z = player.pos.z - 9, ms = 500) => {
  const f = { id: -1, species, cm, kg: (cm / 40) ** 3, by: 1, x, z, y: -0.4, heading: 0, speed: 0, state: 'hooked' } satisfies FishAgent;
  fight = createFight(f, { x: player.pos.x, z: player.pos.z }, RODS[save.rod], Math.random, false); lure.set(x, -0.3, z); lureOut = true; go('fight'); setTimeout(() => { if (fight?.fish === f) endFight(res); }, ms);
};
if (import.meta.env.DEV) Object.assign(window, { game: { demo, ui, obstacles: OBSTACLES, player, get school() { return school; }, coop, crew, gfx, lure, get env() { return env; }, get clock() { return clock; }, tutor, world, get legend() { return legend; }, get boat() { return boat; }, get aboard() { return aboard; }, get iso() { return iso; }, get phase() { return phase; }, get save() { return save; }, get fight() { return fight; }, get caught() { return caught; } } });
