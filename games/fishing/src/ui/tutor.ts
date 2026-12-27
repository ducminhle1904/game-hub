// Thẻ hướng dẫn kiểu bưu thiếp của Thuyền trưởng Râu Cam và mũi tên chỉ đích.
import type { HudState, TutorStep, UiEvents } from '../contracts.ts';
import { el, kbd, put, onTap } from './util.ts';

const o = 'stroke="#17393F" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
export const CAPTAIN = `<svg class="captain" viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="30" fill="#1F7A7D" ${o}/>
  <circle cx="32" cy="30" r="14" fill="#F2B98C" ${o}/>
  <path d="M15 33q1 22 17 27 16-5 17-27-7 8-12 6-5-5-10 0-5 2-12-6z" fill="#EE7A2E" ${o}/>
  <path d="M26 39q6-6 12 0-6 4-12 0z" fill="#C85A1C" ${o}/>
  <path d="M10 22Q14 6 32 5q18 1 22 17-22-8-44 0z" fill="#17393F" ${o}/>
  <path d="M13 21q19-7 38 0" fill="none" stroke="#EE5B3A" stroke-width="3"/>
  <circle cx="32" cy="12" r="3.5" fill="#FFF4DC"/>
  <path d="M19 25l26 7" ${o}/><ellipse cx="39" cy="31" rx="5" ry="4" fill="#17393F"/><circle cx="25" cy="31" r="2" fill="#17393F"/></svg>`;

export function createTutorView(ui: HTMLElement, ev: UiEvents) {
  const card = el(ui, 'div', 'tutor off', `${CAPTAIN}<div class="t-body" role="status" aria-live="polite"><h2></h2><p></p>
    <div class="t-foot"><span class="dots"></span><button type="button">Bỏ qua ${kbd('T')}</button></div></div><span class="stamped" aria-hidden="true">ĐẠT</span>`);
  const mark = el(ui, 'div', 'marker off', `<i><svg viewBox="0 0 40 48"><path d="M13 3h14v22h10L20 45 3 25h10z" fill="#FFB938" stroke="#17393F" stroke-width="3" stroke-linejoin="round"/></svg></i>`);
  const h = card.querySelector('h2')!, p = card.querySelector('p')!, dots = card.querySelector<HTMLElement>('.dots')!;
  onTap(card.querySelector('button')!, () => ev.skipTutor());
  let on = false, step: TutorStep | null = null, mx = -1, my = -1, moff = false, marked = false;
  addEventListener('keydown', (e) => { if (e.code === 'KeyT' && on && !e.repeat) ev.skipTutor(); });

  return {
    /** allowed = không có màn nào che */
    update(t: HudState['tutor'], allowed: boolean) {
      const show = !!t && allowed;
      if (show !== on) { on = show; card.classList.toggle('off', !on); }
      // cùng một bước vẫn có thể đổi lời, ví dụ vừa giật sớm
      if (t && t.step !== step) {
        const passed = !!step && t.step.n > step.n;
        step = t.step; card.dataset.step = step.id; h.textContent = t.step.title; put(p, t.step.touch ? { keys: t.step.text, touch: t.step.touch } : t.step.text);
        dots.innerHTML = Array.from({ length: t.step.of }, (_, i) => `<i class="${i < t.step.n - 1 ? 'done' : i === t.step.n - 1 ? 'now' : ''}"></i>`).join('');
        dots.setAttribute('aria-label', `Bước ${t.step.n} trên ${t.step.of}`);
        card.classList.remove('stamp-in'); void card.offsetWidth; card.classList.add('stamp-in');
        card.classList.toggle('first', !passed); // chỉ sang bước sau mới đóng dấu ĐẠT
      }
      const m = show && t.show;
      if (m !== marked) { marked = m; mark.classList.toggle('off', !m); }
      if (!m) return;
      const x = Math.round(t.x * 1000) / 10, y = Math.round(t.y * 1000) / 10;
      if (x === mx && y === my && t.off === moff) return;
      mx = x; my = y; moff = t.off;
      mark.style.left = `calc(${x}vw - var(--safe-l))`; mark.style.top = `calc(${y}vh - var(--safe-t))`;
      // trong khung: chỉ xuống đích; ngoài khung: xoay theo hướng tính từ tâm
      mark.style.setProperty('--a', t.off ? `${Math.round((Math.atan2((t.y - 0.5) * innerHeight, (t.x - 0.5) * innerWidth) * 180) / Math.PI - 90)}deg` : '0deg');
      mark.classList.toggle('edge', t.off);
    },
  };
}
