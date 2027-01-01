// Dòng thời gian: một dãy phố ở đáy màn hình, mỗi ngôi nhà một mốc, cao thấp theo số dân, biểu tượng trên nóc là chuyện lớn. Kéo hoặc chạm là tới đúng lúc đó.
// Nhà là ảnh chụp model thật của đúng thời (assets/thoi/day-<thời>-<0..3>.webp). Đầu mút chưa tới vẽ sọc: chạm vào là lướt tới.
import { el } from '@hub/core/ui/dom.ts';
import { DAY, YEAR, YEAR_DAYS } from '../../../sim/core/types.ts';
import { icon } from './icon.ts';
import type { IconName } from './icons.ts';
import type { Peak, Skim, Strip } from './types.ts';

const SEASON = ['xuân', 'hạ', 'thu', 'đông'], MARK: Record<string, IconName> = { outbreak: 'first-aid', boom: 'trend-up', slump: 'trend-down', mayor: 'crown', unit: 'siren', strike: 'hand-fist', won: 'handshake', broken: 'smiley-sad', 'pop-up': 'users', 'pop-down': 'users' };
const seasonOf = (t: number): string => SEASON[Math.floor(((Math.floor(t / DAY) % YEAR_DAYS) * 4) / YEAR_DAYS)];
export interface StripHooks { /** tới một lúc đã qua */ seek(t: number, peak: Peak | null): void; now(): void; skim(on: boolean): void; why(ev: number): void; ages(): void; close(): void }

export function createStrip(root: HTMLElement, age: string, /** năm của mốc 0, đọc từ lõi */ year: () => number, on: StripHooks) {
  const yearOf = (t: number): number => year() + Math.floor(t / YEAR), when = (t: number, unit: number): string => (unit >= YEAR ? `Năm ${yearOf(t)}` : unit > DAY ? `Mùa ${seasonOf(t)}, năm ${yearOf(t)}` : `Ngày ${(Math.floor(t / DAY) % (YEAR_DAYS / 4)) + 1} mùa ${seasonOf(t)}, năm ${yearOf(t)}`);
  const btn = (cls: string, label: string, go: () => void, ...kids: (Node | string)[]) => { const b = el('button', cls, ...kids); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', go); return b; };
  const title = el('b', ''), sub = el('span', 'mut'), story = el('span', 'chuyen'), ask = btn('ask', '', () => { if (shownPeak && shownPeak.ev >= 0) on.why(shownPeak.ev); }, 'Vì sao'), line = el('p', 'tin', story, ask), street = el('div', 'nhaday'), bar = el('i', 'tien');
  const playText = el('span', '', 'Lướt tới'), playIcon = el('span', ''), play = btn('btn luot', '', () => { on.skim(!gliding); }, playIcon, playText), back = btn('btn ve', '', () => { on.now(); }, 'Về hiện tại'), other = btn('btn doi', '', () => { on.ages(); }, 'Đổi thời kỳ'), x = btn('rnd', 'Đóng dòng thời gian', () => { on.close(); }, icon('x'));
  const box = el('section', 'dong panel', el('header', '', el('div', 'luc', title, sub), line, other, x), street, play, back, bar); box.setAttribute('aria-label', 'Dòng thời gian'); title.setAttribute('aria-live', 'polite'); street.setAttribute('role', 'group'); street.setAttribute('aria-label', 'Các mốc, trái là xa nhất. Mũi tên trái phải để đi từng mốc'); root.append(box); box.hidden = true;

  let data: Strip | null = null, /** đang xem lúc nào; null là hiện tại */ at: number | null = null, gliding = false, shownPeak: Peak | null = null, key = '', wait = 0, drag = false;
  /** mọi nấc theo thứ tự thời gian: nhà và chuyện lớn */ const stops = (): { t: number; peak: Peak | null }[] => (data ? [...data.list.map((m) => ({ t: m.t, peak: null })), ...data.peaks.map((p) => ({ t: p.t, peak: p }))].sort((a, b) => a.t - b.t) : []);
  const houseAt = (t: number): number => { const L = data!.list; let i = L.length - 1; while (i > 0 && L[i].t > t + 1) i--; return i; };
  /** dòng chữ trên cùng: lúc nào, bao nhiêu người, có chuyện gì */
  function say(t: number | null, peak: Peak | null): void {
    if (!data) return; const i = houseAt(t ?? data.now), pop = t === null ? data.list.at(-1)!.pop : data.list[i].pop; title.textContent = gliding ? `Năm ${yearOf(data.now)}` : t === null ? 'Hiện tại' : when(t, data.unit); sub.textContent = gliding ? `Mùa ${seasonOf(data.now)}, ${pop} người` : `${t === null ? `${when(data.now, data.unit)}, ` : ''}${pop} người`;
    shownPeak = peak; line.hidden = !peak; if (peak) { story.replaceChildren(icon(MARK[peak.kind] ?? 'newspaper'), peak.text); ask.hidden = peak.ev < 0; } back.hidden = at === null || gliding;
  }
  /** nhãn dưới chân nhà: đầu mỗi mùa, mỗi năm, mỗi năm năm */ const label = (i: number): string => { const { unit, list } = data!, t = list[i].t, y = yearOf(t), fresh = i === 0 || (unit === DAY ? seasonOf(list[i - 1].t) !== seasonOf(t) : yearOf(list[i - 1].t) !== y); if (unit === DAY) return fresh ? `${seasonOf(t).replace(/^./, (c) => c.toUpperCase())}${i === 0 || seasonOf(t) === SEASON[0] ? ` ${y}` : ''}` : ''; if (unit < YEAR) return fresh ? `${y}` : ''; const step = unit === YEAR ? 5 : unit === 5 * YEAR ? 4 : 5; return i % step === 0 ? `${y}` : ''; };
  const go = (s: { t: number; peak: Peak | null }, late = 0) => { at = s.t; mark(); say(s.t, s.peak); clearTimeout(wait); wait = window.setTimeout(() => { on.seek(s.peak ? s.t + 60 : s.t, s.peak); }, late); };
  function mark(): void { if (!data) return; const i = at === null ? -1 : houseAt(at); [...street.querySelectorAll<HTMLElement>('.o')].forEach((o, k) => { o.classList.toggle('on', k === i); o.querySelector('.nhanho')?.setAttribute('aria-pressed', String(k === i)); }); street.querySelector('.nay')?.classList.toggle('on', i < 0); }
  function build(): void {
    if (!data) return; const top = Math.max(...data.list.map((m) => m.pop)), low = Math.min(...data.list.map((m) => m.pop)), k2 = `${data.unit}|${data.list.map((m) => `${m.pop}${m.ready ? '' : '?'}`).join()}|${data.peaks.map((p) => `${p.ev}${p.t}`).join()}|${gliding}`; if (k2 === key) return; key = k2; const focus = document.activeElement instanceof HTMLElement && street.contains(document.activeElement) ? document.activeElement.dataset.t : undefined, left = street.scrollLeft, atEnd = left + street.clientWidth > street.scrollWidth - 30;
    street.replaceChildren(...data.list.map((m, i) => {
      const img = el('img', ''); img.src = `/games/city/assets/thoi/day-${age}-${(i * 7 + (i >> 2)) % 4}.webp`; img.alt = ''; img.draggable = false; /* nhà cao thấp theo số dân, so với lúc đông nhất; chênh nhau ít thì vẫn nhìn ra */ img.style.setProperty('--cao', (0.66 + 0.34 * (top > low ? (m.pop - Math.min(low, top * 0.8)) / (top - Math.min(low, top * 0.8)) : 1)).toFixed(3));
      const p = data!.peaks.find((q) => houseAt(q.t) === i), house = btn('nhanho', `${when(m.t, data!.unit)}, ${m.pop} người`, () => { if (!drag) go({ t: m.t, peak: null }); }, img), o = el('div', `o${m.ready ? '' : ' cho'}`, p ? btn('noc', `${when(p.t, data!.unit)}: ${p.text}`, () => { go({ t: p.t, peak: p }); }, icon(MARK[p.kind] ?? 'newspaper')) : el('span', 'noc'), house, el('span', 'nhan', label(i))); house.dataset.t = `${m.t}`; return o;
    }), btn('nay', 'Hiện tại', () => { if (at !== null) on.now(); }, el('span', '', 'Nay')), btn('chua', 'Chưa tới. Chạm để lướt tới', () => { on.skim(!gliding); }, el('span', 'nhan', 'Chưa tới')));
    mark(); if (focus) street.querySelector<HTMLElement>(`[data-t="${focus}"]`)?.focus({ preventScroll: true }); /* đang xem một mốc cũ thì giữ nguyên chỗ cuộn */ street.scrollLeft = atEnd && at === null ? street.scrollWidth : left;
  }
  // chuột: rê để xem chữ, kéo để lướt qua các mốc, thả ra là tới. Chạm: kéo ngang là cuộn dãy phố, chạm vào nhà là tới
  const under = (e: PointerEvent): { t: number; peak: null } | null => { const o = document.elementFromPoint(e.clientX, e.clientY)?.closest('.o'), i = o ? [...street.children].indexOf(o) : -1; return i >= 0 && data ? { t: data.list[i].t, peak: null } : null; };
  let held: { t: number; peak: null } | null = null, down = false; street.addEventListener('pointerdown', (e) => { drag = false; down = e.pointerType === 'mouse'; held = null; });
  street.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || gliding) return; const s = under(e); if (!s) return; if (!down || !e.buttons) { if (!(e.target as Element).closest('.noc:is(button)')) say(s.t, null); return; } if (held?.t === s.t) return; if (held) drag = true; held = s; at = s.t; mark(); say(s.t, null); });
  addEventListener('pointerup', () => { if (down && drag && held) go(held); down = false; held = null; setTimeout(() => { drag = false; }, 0); }); street.addEventListener('pointerleave', () => { if (!down && !gliding) say(at, shownPeak); });
  const glyph = () => { playIcon.replaceChildren(icon(gliding ? 'pause' : 'fast-forward')); playText.textContent = gliding ? 'Dừng' : 'Lướt tới'; box.classList.toggle('luotdi', gliding); }; glyph();
  return {
    box, get open() { return !box.hidden; }, get gliding() { return gliding; }, get at() { return at; }, get data() { return data; },
    show(v: boolean): void { if (v === !box.hidden) return; box.hidden = !v; root.classList.toggle('dongmo', v); if (v) { key = ''; build(); say(at, shownPeak); street.scrollLeft = street.scrollWidth; if (at !== null) street.children[houseAt(at)]?.scrollIntoView({ block: 'nearest', inline: 'center' }); } },
    /** số liệu mới từ lõi */ feed(s: Strip): void { data = s; if (box.hidden) return; build(); if (!down) say(at, gliding ? shownPeak : shownPeak && at !== null ? shownPeak : null); },
    /** một khung lúc đang lướt */ step(m: Skim): void { if (!data) return; data.now = m.now; const L = data.list.at(-1)!; if (m.now - L.t < data.unit) L.pop = m.pop; if (m.peak) shownPeak = m.peak; say(null, shownPeak); },
    glide(v: boolean): void { gliding = v; if (v) { at = null; shownPeak = null; } glyph(); key = ''; build(); if (v) street.scrollLeft = street.scrollWidth; say(at, v ? null : shownPeak); },
    /** đã về hiện tại, hoặc đã tới mốc */ arrive(t: number | null): void { at = t; if (t === null) { shownPeak = null; street.scrollLeft = street.scrollWidth; } bar.style.transform = 'scaleX(0)'; mark(); say(at, shownPeak); },
    /** đang chạy nốt tới mốc: 0 tới 1 */ busy(k: number): void { bar.style.transform = `scaleX(${k < 1 ? k.toFixed(3) : 0})`; },
    /** đi một nấc về trước hoặc sau */ walk(d: 1 | -1): void { const S = stops(); if (!S.length || gliding) return; let i = at === null ? S.length : S.findIndex((s) => s.t >= at! - 1 && (!shownPeak || s.peak === shownPeak)); if (i < 0) i = S.length; i += d; if (i >= S.length) { if (at !== null) { clearTimeout(wait); on.now(); } return; } go(S[Math.max(0, i)], 220); street.children[houseAt(S[Math.max(0, i)].t)]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); },
  };
}
export type StripUi = ReturnType<typeof createStrip>;
