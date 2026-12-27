// Menu trong buồng lái: cảnh do ShipStage vẽ, ở đây là bảng ốp bên trái và nhãn trên bốn vật bấm được.
import { clamp } from '@hub/core/math.ts';
import { loadProfile } from '@hub/core/profile.ts';
import { el, text } from '@hub/core/ui/dom.ts';
import { siteIndex, type SiteId } from '../../../shared/data.ts';
import type { SaveData } from '../../../shared/types.ts';
import { CREW, HUMANS, type MenuSpot, type Prefs, type UICallbacks } from '../contracts.ts';
import { dot, type Btn } from './dom.ts';

const SPOTS = ['helm', 'radio', 'locker', 'panel'] as const;
const LABEL: Record<MenuSpot, string> = { deck: 'Đường Về', helm: 'Lên đường', radio: 'Vào phòng', locker: 'Nhân vật', panel: 'Cài đặt' };
/** sáu công trình chính của một hành trình, theo vạch */
const MARKS: readonly SiteId[] = ['bench', 'dome', 'garden', 'shield', 'radar', 'frame'];
/** mũi nhãn đặt cách điểm `hot` bao nhiêu (px ở cao 900): âm là nhãn nằm trên vật, dương là nằm dưới */
const PIN: Record<(typeof SPOTS)[number], number> = { helm: -20, radio: 76, locker: -108, panel: -78 };

export function createMenu(prefs: Prefs, cb: UICallbacks, btn: Btn, save: () => void, settings: HTMLElement) {
  let spot: MenuSpot = 'deck', chosen: SaveData | null = null, saves: readonly SaveData[] = [], poll = 0, visible = false;
  const card = el('div', 'hb-card'), title = el('h1');
  const hot = el('div', 'hb-hot'), labels = new Map(SPOTS.map((s) => [s, btn('hb-plain hb-pin', LABEL[s], () => go(s))] as const));
  labels.forEach((b, s) => b.classList.add(PIN[s] < 0 ? 'up' : 'under'));
  // việc chính của menu
  labels.get('helm')!.classList.add('hb-go');
  // tên dưới chân phi hành gia đang chọn: chỉ hiện khi cảnh đưa chỗ đứng qua hot() với spot 'deck'
  const mine = el('span', 'hb-mine'), mineDot = dot(''), mineName = el('b');
  mine.append(mineDot, mineName); mine.hidden = true;
  hot.append(...labels.values(), mine);
  const root = el('section', 'hb-menu', card, hot);

  // helm
  const list = el('div', 'hb-saves');
  const solo = btn('hb-main', 'Chơi một mình', () => cb.solo(chosen)), create = btn('hb-alt', 'Mở phòng', () => cb.create(chosen));
  function drawSaves() {
    const row = (s: SaveData | null) => {
      const b = btn('hb-save', '', () => { chosen = s; drawSaves(); (list.querySelector('[aria-pressed=true]') as HTMLElement).focus(); });
      b.setAttribute('aria-pressed', String((chosen?.id ?? null) === (s?.id ?? null)));
      if (!s) b.append(el('b', '', 'Hành trình mới'));
      else {
        const marks = el('span', 'hb-marks', ...MARKS.map((id) => el('i', s.sites[siteIndex(id)]?.done ? 'on' : '')));
        marks.setAttribute('aria-label', `${MARKS.filter((id) => s.sites[siteIndex(id)]?.done).length} trên 6 công trình`);
        b.append(el('b', '', `Ngày ${s.day}${s.won ? ', đã bay' : ''}`), el('span', 'hb-names', s.names.join(', ')), marks);
      }
      return b;
    };
    list.replaceChildren(row(null), ...saves.map(row));
  }

  // radio
  const code = el('input', 'hb-input hb-code');
  code.maxLength = 4; code.placeholder = 'Mã phòng'; code.setAttribute('aria-label', 'Mã phòng 4 chữ');
  const enter = () => { if (code.value.length === 4) cb.join(code.value); else code.focus(); };
  const join = btn('hb-main', 'Vào phòng', enter);
  code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') enter(); });
  const rooms = el('div', 'hb-saves');
  let shown = '';
  async function refresh() {
    let l: { game: string; code: string; host: string; players: number; max: number }[] = [];
    try { l = (await (await fetch('/api/rooms', { cache: 'no-store', signal: AbortSignal.timeout(4000) })).json()).rooms.filter((r: { game: string }) => r.game === 'homebound'); } catch { /* mất mạng: coi như không có phòng */ }
    const key = JSON.stringify(l);
    if (key === shown) return;
    shown = key;
    rooms.replaceChildren(...(l.length ? l.map((r) => { const b = btn('hb-save', '', () => cb.join(r.code)); b.append(el('b', '', r.code), el('span', 'hb-names', r.host), el('span', '', `${r.players}/${r.max}`)); return b; }) : [el('p', '', 'Chưa có phòng nào đang mở')]));
  }

  // locker
  const name = el('input', 'hb-input');
  name.maxLength = 16; name.placeholder = 'Tên của bạn'; name.value = prefs.name; name.setAttribute('aria-label', 'Tên người chơi');
  name.addEventListener('change', () => { prefs.name = name.value.trim() || loadProfile().name; save(); });
  const who = el('b'), whoDot = dot('');
  const showCrew = () => { const c = CREW[prefs.crew]; text(who, c.name); text(mineName, c.name); whoDot.style.background = mineDot.style.background = c.color; };
  const pick = (i: number) => { prefs.crew = ((Math.floor(i) % HUMANS) + HUMANS) % HUMANS; showCrew(); save(); };
  const arrow = (label: string, glyph: string, step: number) => { const b = btn('hb-plain hb-arrow', glyph, () => pick(prefs.crew + step)); b.setAttribute('aria-label', label); return b; };
  const crew = el('div', 'hb-crewrow', arrow('Nhân vật trước', '‹', -1), el('div', '', whoDot, who), arrow('Nhân vật sau', '›', 1));
  showCrew();

  const back = btn('hb-plain', 'Quay lại', () => go('deck'), 'uiBack');
  const body: Record<MenuSpot, HTMLElement[]> = {
    // ở toàn cảnh chỉ có tấm tên: bốn nút là nhãn trên đồ vật
    deck: [],
    helm: [list, solo, create, back], radio: [el('div', 'hb-row', code, join), rooms, back], locker: [name, crew, back], panel: [settings, back],
  };
  function render() {
    text(title, LABEL[spot]);
    card.replaceChildren(title, ...body[spot]);
    hot.hidden = spot !== 'deck'; card.classList.toggle('hb-plate', spot === 'deck');
    clearInterval(poll);
    if (spot === 'helm') drawSaves();
    if (spot === 'radio' && visible) { shown = '-'; void refresh(); poll = window.setInterval(() => void refresh(), 4000); }
  }
  /** `tell` = false khi cảnh đã tự ở đó */
  function go(s: MenuSpot, tell = true) {
    if (s === spot) return;
    spot = s; render(); if (tell) cb.spot(s);
    (s === 'deck' ? labels.get('helm') : card.querySelector<HTMLElement>('button, input'))?.focus({ preventScroll: true });
  }
  addEventListener('keydown', (e) => {
    // ô đang có chữ thì mũi tên để di con trỏ; Esc thì luôn lùi ra được
    if (!visible || (e.code !== 'Escape' && e.target instanceof HTMLInputElement && (e.target.type !== 'text' || e.target.value))) return;
    if (e.code === 'Escape') { if (spot !== 'deck') { cb.sound('uiBack'); go('deck'); } return; }
    if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
    const step = e.code === 'ArrowRight' ? 1 : -1;
    if (spot === 'deck') {
      // ở toàn cảnh mũi tên chuyển viền chọn giữa bốn nhãn, Enter mới đi
      const i = SPOTS.findIndex((s) => labels.get(s) === document.activeElement);
      labels.get(SPOTS[i < 0 ? (step > 0 ? 0 : 3) : (i + step + 4) % 4])!.focus();
    } else go(SPOTS[(SPOTS.indexOf(spot) + step + 4) % 4]);
  });
  render();
  // chỗ tạm tới khi cảnh đưa toạ độ thật
  SPOTS.forEach((s, i) => { labels.get(s)!.style.transform = `translate(${Math.round(innerWidth * 0.72)}px, ${Math.round(innerHeight * (0.3 + i * 0.13))}px) translate(-50%, -50%)`; });
  return {
    root, pick,
    at: (s: MenuSpot) => go(s, false),
    show(on: boolean) { if (on === visible) return; visible = on; root.hidden = !on; if (on) render(); else clearInterval(poll); },
    saves(l: readonly SaveData[]) { saves = l; chosen = l.find((s) => s.id === chosen?.id) ?? l[0] ?? null; if (spot === 'helm') drawSaves(); },
    hot(l: readonly { spot: MenuSpot; x: number; y: number }[]) {
      // cùng tỉ lệ với máy góc deck: màn hẹp hơn 16:9 thì máy lùi ra, vật nhỏ lại
      const u = Math.min(innerHeight, innerWidth / 1.62) / 900;
      for (const h of l) {
        const at = (e: HTMLElement, dy: number, top: number, bottom: number, anchor: string) => {
          // vật ngoài màn hình thì nhãn kẹp ở mép
          e.style.transform = `translate(${Math.round(clamp(h.x, 90, innerWidth - 90))}px, ${Math.round(clamp(h.y + dy, top, innerHeight - bottom))}px) translate(-50%, ${anchor})`;
        };
        if (h.spot === 'deck') { mine.hidden = h.x < 0; at(mine, 8 * u, 0, 40, '0'); continue; }
        const b = labels.get(h.spot), dy = PIN[h.spot as (typeof SPOTS)[number]] * u;
        if (b) at(b, dy, dy < 0 ? 60 : 12, dy < 0 ? 12 : 60, dy < 0 ? 'calc(-100% - 11px)' : '11px');
      }
    },
    joining(k: 'create' | 'join' | null) {
      for (const b of [solo, create, join]) b.disabled = k !== null;
      text(create, k === 'create' ? 'Đang mở phòng' : 'Mở phòng'); text(join, k === 'join' ? 'Đang vào' : 'Vào phòng');
    },
  };
}
