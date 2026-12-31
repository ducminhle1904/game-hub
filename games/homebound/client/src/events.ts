// Mọi GameEvent: có hình, có tiếng, có phản hồi trên giao diện.
import type { Juice } from '@hub/core/juice.ts';
import { damp } from '@hub/core/math.ts';
import { BOOM, BOSS, FLY } from '../../shared/config.ts';
import { ITEMS, LOADS, SITES, UPGRADES } from '../../shared/data.ts';
import type { MapData } from '../../shared/map.ts';
import type { GameEvent, MoveState, SelfState, SnapFoe, SnapLoad, SnapPlayer, V3 } from '../../shared/types.ts';
import type { AudioApi, UIApi } from './contracts.ts';
import { bent, type MomentName } from './feel.ts';
import { FOE_HUES } from './render/fx.ts';
import { bearing, digging } from './play.ts';
import type { Views } from './views.ts';

export interface EventCtx {
  views: Views; ui: UIApi; audio: AudioApi;
  readonly me: number; readonly map: MapData; readonly yaw: number;
  who(id: number): V3 | null; foe(id: number): V3 | null; name(id: number): string;
  /** chỗ đồ nặng đang vẽ */ load(k: number): V3 | null;
  juice: Juice<MomentName>;
  cine(k: 'crash' | 'liftoff'): void;
}

export function createEvents(c: EventCtx) {
  const { ui, audio } = c, { actors, fx, camp, gfx } = c.views;
  const seen = (p: V3) => bent(p, gfx.camera.position);
  let myHit = 0, rockAt = -Infinity;
  /** việc hẹn giờ theo giờ trong game: tạm dừng thì đứng */ const later: { t: number; run: () => void }[] = [];
  const color = (k: number) => ITEMS[k].color;
  const ground = (x: number, z: number, up = 0): V3 => ({ x, y: c.map.height(x, z) + up, z });
  /** điểm đạn chạm của phát bắn ngay trước `foeHit`; hạt nổ thì không có */
  let struck: V3 | null = null;
  /** tia trúng đạn; Mẹ Gai to nên toé đúng chỗ đạn chạm, không thì chìm trong bụng */
  const hitSpark = (f: V3 & { k?: number }) => {
    const hue = FOE_HUES[f.k ?? 0];
    if (f.k === 3 && struck) fx.splat(struck, 1.6, hue); else fx.splat({ x: f.x, y: f.y + (f.k === 3 ? BOSS.h : 0.6), z: f.z }, 1, hue);
    struck = null;
  };
  const on = (e: GameEvent) => {
    const mine = 'id' in e && e.id === c.me;
    switch (e.e) {
      case 'shot':
        struck = e.hit === 'foe' ? e.to : null;
        if (mine) { if (e.hit === 'foe') { myHit = performance.now(); ui.hitmarker(false); } break; }
        fx.bolt(e.from, e.to, e.hit, actors.hueAt(e.to)); actors.shoot(e.id); audio.play('shot', e.from); c.juice.fire('shotFar', { at: seen(e.from) });
        break;
      case 'foeHit': { const f = c.foe(e.id); actors.foeHit(e.id); if (f) { hitSpark(f); audio.play('hitFoe', f); } break; }
      case 'foeDie': audio.play('foeDie', c.foe(e.id)); if (performance.now() - myHit < 150) ui.hitmarker(true); break;
      case 'foeTele': audio.play('foeTele', c.foe(e.id)); break;
      case 'spit': fx.lob('spit', e.from, e.to, e.for, FLY.splash); audio.play('spit', e.from); break;
      case 'slam': {
        actors.slam(e.id, e.for);
        const f = c.foe(e.id);
        if (!f) break;
        const p = { x: f.x, y: f.y, z: f.z };
        fx.ring(p, e.r, e.for); audio.play('roar', p);
        // chạm đất mới giậm, tung bụi và rung
        later.push({ t: e.for, run: () => { audio.play('slam', p); fx.quake(p, e.r); c.juice.fire('slam', { at: seen(p) }); } });
        break;
      }
      case 'hurt': {
        actors.hurt(e.id); audio.play('hurt', c.who(e.id));
        const f = c.foe(e.foe), hurt = c.who(e.id);
        if (hurt) fx.hit(hurt, f);
        if (!mine) break;
        const m = c.who(c.me);
        if (f && m) ui.hurt(bearing(m, f, c.yaw));
        const far = f && m ? Math.hypot(m.x - f.x, m.z - f.z) : 0;
        c.juice.fire('hurt', { dir: far > 0.01 ? { x: (m!.x - f!.x) / far, z: (m!.z - f!.z) / far } : null });
        break;
      }
      case 'down': audio.play('down', c.who(e.id)); if (!mine) ui.toast(`${c.name(e.id)} đã gục${e.why === 'o2' ? ' vì hết oxy' : ''}`, 'bad'); break;
      case 'up': audio.play('up', c.who(e.id)); if (e.by === c.me && !mine) ui.toast(`Đã kéo ${c.name(e.id)} dậy`, 'good'); break;
      case 'wake': if (mine) ui.toast('Bạn tỉnh lại'); break;
      case 'grab': audio.play('grab', c.load(e.k)); if (e.duo && !mine) ui.toast(`${c.name(e.id)} đỡ đầu kia`, 'good'); break;
      case 'drop':
        audio.play('drop', c.load(e.k));
        if (e.why === 'strain') { ui.toast('Tuột tay! Hai người đi cùng nhịp nhé', 'bad'); c.juice.fire('strain'); }
        break;
      case 'dock': {
        const to = e.k ? c.map.pad : c.map.dock;
        audio.play('dock'); fx.dock(ground(to.x, to.z)); c.juice.fire('dock', { at: seen(ground(to.x, to.z)) });
        if (e.k) ui.banner(`Đã lắp ${LOADS[e.k].name}`, 'Tàu Nhảy thêm một phần');
        else { camp.power(true, false); ui.banner('Trại đã có điện', 'Lõi lò đã về nhà'); }
        break;
      }
      case 'got': {
        const at = ground(e.at.x, e.at.z, 0.5);
        audio.play('got', at); fx.chips(at, color(e.k));
        if (mine) ui.got(e.k, e.n);
        break;
      }
      case 'full': if (mine) { audio.play('full'); ui.toast('Ba lô đầy, về kho cất bớt', 'bad'); } break;
      case 'store': audio.play('store', c.who(e.id)); if (mine) ui.toast(`Đã cất ${e.n} món vào kho`, 'good'); break;
      case 'put': { const p = c.map.sites[SITES[e.site].id]; const from = c.who(e.id); if (from) camp.put(e.site, e.k, from); audio.play('put', ground(p.x, p.z)); break; }
      case 'built': {
        const d = SITES[e.site], p = c.map.sites[d.id];
        audio.play('built', ground(p.x, p.z)); fx.sparkle(ground(p.x, p.z, 2), '#ffd257');
        ui.banner(`Đã dựng xong ${d.name}`, d.id === 'frame' ? 'Đem ba phần nặng về bệ' : d.id === 'fuel' ? 'Ra bệ tàu gạt cần hâm máy' : 'Trại thêm một công trình');
        break;
      }
      case 'made': audio.play('made'); ui.toast(`${UPGRADES[e.up].name}: cả đội cùng dùng`, 'good'); break;
      case 'plant': { const p = c.map.plots[e.plot]; audio.play('plant', ground(p.x, p.z)); fx.dust(ground(p.x, p.z), 4); break; }
      case 'pick': { const p = c.map.plots[e.plot]; audio.play('pick', ground(p.x, p.z)); fx.sparkle(ground(p.x, p.z, 0.6), '#7cc46a'); break; }
      case 'lay': { const at = ground(e.x, e.z); audio.play('lay', at); fx.dust(at, 6); break; }
      case 'eat': { const p = c.who(e.id); audio.play('eat', p); if (p) fx.sparkle({ x: p.x, y: p.y + 1.2, z: p.z }, '#ff4f6d'); break; }
      case 'toss': actors.toss(e.id); fx.lob('boom', e.from, e.to, e.for, BOOM.r); audio.play('toss', e.from); break;
      case 'boom': fx.boom(e.at, BOOM.r); audio.play('boom', e.at); c.juice.fire('boom', { at: seen(e.at) }); break;
      case 'rock': { const r = c.map.rocks[e.i]; fx.chips(ground(r.x, r.z, 1.5), '#9a8f86', 16); 
        // một hạt nổ phá mấy tảng: một banner, một tiếng
        if (performance.now() - rockAt > 1500) { audio.play('rock', ground(r.x, r.z)); ui.banner('Đá đã vỡ', 'Đường vào đã thông'); }
        rockAt = performance.now();
        break;
      }
      case 'bounce': { const p = c.who(e.id); if (p) { camp.bounce(p); audio.play('hop', p); fx.dust(p, 6); } break; }
      case 'steal': audio.play('steal'); ui.toast(`Nấm Con lấy mất ${e.n} ${ITEMS[e.k].name.toLowerCase()}`, 'bad'); break;
      case 'cache': { const p = c.map.caches[e.i]; audio.play('got', ground(p.x, p.z)); fx.sparkle(ground(p.x, p.z, 0.8), '#7fe3ff'); ui.toast('Mở được một kho giấu', 'good'); break; }
      case 'day': audio.play('day'); ui.banner(`Ngày ${e.day}`, 'Đã lưu hành trình'); break;
      case 'storm':
        if (e.k === 'warn') { audio.play('horn'); ui.banner('Bão bào tử sắp tới', 'Về trại hoặc đứng sát nhau'); }
        else if (e.k === 'start') audio.play('thunder');
        else ui.toast('Bão tan', 'good');
        break;
      case 'raid':
        if (e.k === 'warn') { audio.play('horn'); ui.banner(e.boss ? 'Mẹ Gai đang tới' : 'Quái đang kéo tới', 'Về giữ trại'); }
        else if (e.k === 'start') { audio.play('roar'); ui.banner(e.boss ? 'Giữ bệ tàu' : 'Bị tấn công', e.boss ? 'Đợt quái cuối' : 'Đừng để chúng vào trại'); }
        else ui.toast('Đã đẩy lui đợt tấn công', 'good');
        break;
      case 'shield':
        audio.play(e.k === 'up' ? 'shieldUp' : 'shieldDown');
        ui.toast(e.k === 'up' ? 'Khiên đã bật' : 'Khiên đã vỡ', e.k === 'up' ? 'good' : 'bad');
        break;
      case 'fireOut': case 'patched': case 'flare': {
        const m = c.map as MapData & { fires?: { x: number; z: number }[]; leaks?: { x: number; z: number }[] };
        const p = (e.e === 'patched' ? m.leaks : m.fires)?.[e.i];
        const at = p ? ground(p.x, p.z, 0.8) : null;
        audio.play(e.e === 'fireOut' ? 'douse' : e.e === 'patched' ? 'patch' : 'flare', at);
        if (at && e.e !== 'flare') fx.steam(at);
        if (at && e.e === 'patched') fx.weld(at);
        break;
      }
      case 'stowed': audio.play('stow'); ui.toast(`${mine ? 'Bạn' : c.name(e.id)} đã cất một thùng`, 'good'); break;
      case 'burnt': audio.play('flare'); ui.toast('Một thùng đồ đã cháy', 'bad'); break;
      case 'cine': c.cine(e.k); break;
    }
  };
  on.tick = (dt: number) => {
    // thân Mẹ Gai vỡ theo hình (trễ sau sự kiện foeDie) nên hỏi phần vẽ
    const w = actors.popped();
    if (w) { fx.wreck(w); audio.play('boom', w, { vol: 1.3, rate: 0.7 }); c.juice.fire('wreck', { at: seen(w) }); }
    for (let k = later.length - 1; k >= 0; k--) if ((later[k].t -= dt) <= 0) later.splice(k, 1)[0].run();
  };
  on.clear = () => { later.length = 0; };
  return on;
}

export interface AmbientIn {
  dt: number; speed: number; me: number; map: MapData; m: MoveState; view: V3; yaw: number; self: SelfState;
  players: readonly SnapPlayer[]; loads: readonly SnapLoad[]; foes: readonly SnapFoe[];
}
/** Theo từng khung: bước chân, thở, đồ nặng rên, nhát đào, mức căng khi bị đuổi. */
export function createAmbient(views: Views, audio: AudioApi) {
  let step = 0, breath = 0, creak = 0;
  const swing = new Map<number, number>();
  const run = (i: AmbientIn): void => {
    const { dt, speed, map, m } = i;
    audio.listener(i.view, i.yaw);
    const pond = map.water, wet = !!pond && Math.hypot(m.x - pond.x, m.z - pond.z) < pond.r && map.height(m.x, m.z) < pond.y;
    if (!m.air && speed > 0.8 && (step += speed * dt) > (speed > 4.5 ? 1.7 : 1.2)) {
      step = 0; audio.play(wet ? 'splashStep' : 'step');
      if (speed > 4.5 && map.place === 'reu') views.fx.dust(i.view, 2);
    }
    const mine = i.players.find((p) => p.id === i.me);
    if (mine && mine.o2 < 30 && !i.self.wake && (breath -= dt) <= 0) { breath = mine.o2 < 15 ? 1.4 : 2.6; audio.play('breath'); if (mine.o2 < 20) audio.play('lowO2'); }
    const heavy = i.loads.find((c) => c.b && c.strain > 0.35);
    if (heavy && (creak -= dt) <= 0) { creak = 0.6; audio.play('creak', heavy, { vol: heavy.strain }); }
    for (const p of i.players) {
      if (!digging(p.f)) { swing.delete(p.id); continue; }
      const t = (swing.get(p.id) ?? 0.2) - dt;
      swing.set(p.id, t > 0 ? t : 0.45);
      if (t > 0) continue;
      const hit = { x: p.x + Math.sin(p.yaw) * 0.8, z: p.z + Math.cos(p.yaw) * 0.8 };
      views.props.dig(hit); audio.play('dig', { ...hit, y: p.y });
    }
    const chased = i.foes.some((f) => (f.st === 1 || f.st === 2 || f.st === 3) && Math.hypot(m.x - f.x, m.z - f.z) < 11);
    run.danger += ((chased ? 1 : 0) - run.danger) * damp(chased ? 2 : 0.4, dt);
  };
  run.danger = 0;
  return run;
}
