// Lớp phủ của các trò tách người: thẻ trò, phụ đề tiếng dẫn đường, nhãn cổng, màn tối quan tài.
import { el, text } from '@hub/core/ui/dom.ts';
import { BOONS } from '../../../shared/config.ts';
import { BLIND, CUES } from '../../../shared/tricks.ts';
import { PF, type Mind, type TrickId } from '../../../shared/types.ts';
import type { HudState, TrickView, UIApi } from '../contracts.ts';
import { svg, type IconName } from './icons.ts';

const CUE_ICON: Record<(typeof CUES)[number]['id'], IconName> = { drip: 'spring', chain: 'chain', fire: 'fire', wind: 'wind', rat: 'rat', choir: 'note' };
const SENSE = PF.BLIND | PF.MUTE | PF.DEAF;
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export const TRICK_TEXT: Record<TrickId, { title: string; victim: string; ally: (name: string) => string }> = {
  blind: { title: 'Bịt Mắt', victim: 'Hạ hết quái để mở cửa mê lộ, rồi tìm đường về.', ally: (n) => `${n} bị dắt đi. Bấm G chỉ cổng đúng cho bạn ấy.` },
  crypt: { title: 'Hầm Nến', victim: 'Dập tắt ba cây nến tim: đánh hoặc giữ E.', ally: (n) => `${n} bị kéo xuống hầm. Cầm cự cho tới khi khiên của vua vỡ.` },
  coffin: { title: 'Quan Tài Sống', victim: 'Bấm chuột trái gõ nắp để gọi đồng đội.', ally: (n) => `Tìm cỗ quan tài có tiếng gõ, đập vỡ để cứu ${n}.` },
  // đồng đội chỉ đọc được câu này sau khi kẻ giả lộ mặt
  mimic: { title: 'Kẻ Giả Dạng', victim: 'Bạn bị nhốt sau gương. Giữ T để ra hiệu: đồng đội đang đi cùng kẻ giả!', ally: (n) => `Đó là kẻ giả! ${n} thật đã thoát khỏi gương.` },
  illusion: { title: 'Ảo Giác', victim: 'Có con chỉ là ảo ảnh, đánh trúng là tan. Nhờ đồng đội bấm G chỉ ra con thật.', ally: (n) => `${n} đang thấy ảo ảnh. Bấm G chỉ con thật cho bạn ấy.` },
  senses: { title: 'Mất Giác Quan', victim: 'Chạm vào đồng đội để đổi cho nhau. Đi một mình thì lát sau tự đổi.', ally: () => 'Đồng đội đang mất giác quan. Chạm vào để đổi giúp.' },
};

export interface CardIn { what: TrickId | null; /** mình là người bị nhắm */ mine: boolean; name: string; hold: Mind['hold']; left: number; st: number }
export interface Card { title: string; line: string }
/** Thẻ đang cần hiện. Kẻ giả: đồng đội không được thấy gì. */
export function trickCard(c: CardIn): Card | null {
  const of = (k: TrickId, line = TRICK_TEXT[k].victim): Card => ({ title: TRICK_TEXT[k].title, line });
  if (c.hold === 'glass') return of('mimic');
  if (c.hold === 'coffin') return of('coffin');
  if (c.hold === 'led') return of('blind', 'Lắng nghe và nhớ thứ tự ba tiếng động.');
  if (c.left > 0) return of('blind', 'Đi ngược thứ tự đã nghe.');
  if (c.st & PF.DREAM) return of('illusion');
  if (c.what && c.what !== 'senses' && c.mine) return of(c.what);
  if (c.st & SENSE) return of('senses');
  if (!c.what || c.what === 'mimic') return null;
  return of(c.what, TRICK_TEXT[c.what].ally(c.name));
}

export function createTricks(gone: Map<number, string>, ui: Pick<UIApi, 'announce'>) {
  const title = el('strong'), line = el('span'), extra = el('b'), timeFill = el('i'), time = el('div', 'meter trick-time', timeFill);
  const card = el('div', 'trick card', title, line, extra, time);
  const darkText = el('strong'), dark = el('div', 'trick-dark', darkText);
  const caption = el('span', 'cue-text'), dots = el('div', 'cue-dots');
  const slots = Array.from({ length: BLIND.cues }, () => el('span', 'cue-slot'));
  const dotList = Array.from({ length: BLIND.cues }, () => el('i'));
  dots.append(...dotList);
  const cueBox = el('div', 'cues', caption, el('div', 'cue-slots', ...slots), dots);
  const gates = Array.from({ length: 3 }, () => el('span', 'gate-label'));
  const root = el('div', 'tricks', dark, ...gates, cueBox, card);

  const on = new Map<TrickId, { id: number; name: string }>();
  const crossed = new Set<number>(), wearers = new Map<number, string>();
  let me = 0, heard: number[] = [], last = { n: 0, at: -1e9 }, candles = 3, nearCloth = false;
  const playing = new Map<number, number>();
  /** hạn đang đếm và độ dài của nó */ let until = 0, span = 1;
  /** nhớ giá trị đã ghi để khung sau khỏi đụng DOM */
  const memo = new Map<object, unknown>();
  const changed = (k: object, v: unknown) => (memo.get(k) === v ? false : (memo.set(k, v), true));
  const show = (e: HTMLElement, v: boolean) => { if (changed(e, v)) e.hidden = !v; };
  const cls = (e: HTMLElement, v: string) => { if (e.className !== v) e.className = v; };

  function reset(): void {
    on.clear(); crossed.clear(); wearers.clear(); playing.clear(); gone.clear(); memo.clear();
    heard = []; last = { n: 0, at: -1e9 }; candles = 3; nearCloth = false; until = 0;
    for (const e of [card, dark, cueBox, ...gates]) show(e, false);
  }
  reset();

  const event: UIApi['event'] = (e, c) => {
    me = c.me;
    switch (e.k) {
      case 'trick':
        if (!e.on) { on.delete(e.what); break; }
        on.set(e.what, { id: e.id, name: e.id ? c.nameOf(e.id) : '' });
        if (e.what === 'blind') { heard = []; playing.clear(); }
        if (e.what === 'crypt') candles = 3;
        break;
      case 'cue':
        last = { n: e.n, at: performance.now() };
        if (e.led) heard.push(e.n); else playing.set(e.obj, performance.now() + 1100);
        break;
      case 'snuff': candles = e.left; break;
      case 'cloth': if (e.on && e.id !== me) wearers.set(e.id, c.nameOf(e.id)); else wearers.delete(e.id); break;
      case 'cross': if (e.realm) crossed.add(e.id); else crossed.delete(e.id); break;
      case 'unmask':
        if (e.pid !== me) ui.announce('Kẻ giả lộ mặt', TRICK_TEXT.mimic.ally(c.nameOf(e.pid)), 'bad');
        break;
      case 'whisper': ui.announce('Lời thì thầm', `${e.id === me ? 'Bạn' : c.nameOf(e.id)} đã nhận ${BOONS[e.boon]?.name ?? e.boon}`, 'boss'); break;
      case 'wipe': reset(); break;
    }
  };

  function update(v: TrickView): void {
    const m = v.mind, now = performance.now();
    gone.clear();
    for (const g of v.gone) {
      // người sau gương không có nhãn: đồng đội chưa được biết
      const label = g.ho === 'coffin' ? 'Trong quan tài' : g.ho === 'led' || (g.re && on.get('blind')?.id === g.id) ? 'Bị dắt đi' : g.re && on.get('crypt')?.id === g.id ? 'Dưới Hầm Nến' : g.ho !== 'glass' && g.re ? 'Cõi âm' : '';
      if (label) gone.set(g.id, label);
    }

    // trò mình bị nhắm được ưu tiên, không thì trò mới nhất
    let what: TrickId | null = v.what, name = '';
    for (const [k, t] of on) { what = k; name = t.name; if (t.id === me) break; }
    const t = what ? on.get(what) : undefined;
    const mine = m.until > 0 || t?.id === me;
    let c = trickCard({ what, mine, name: name || v.gone[0]?.name || 'Bạn ấy', hold: m.hold, left: m.left, st: v.st });
    if (!c) {
      const wearer = wearers.values().next().value;
      if (v.st & PF.VEIL) c = { title: 'Khăn Bịt Mắt', line: 'Bạn thấy cầu và Bóng Ẩn nhưng không thấy quái thường. Bấm E để cởi.' };
      else if (nearCloth) c = { title: 'Khăn Bịt Mắt', line: 'Bấm E để đeo, sẽ thấy cầu tàng hình và Bóng Ẩn.' };
      else if (wearer) c = { title: 'Khăn Bịt Mắt', line: `${wearer} đang đeo khăn. Hãy che chắn cho bạn ấy.` };
      else if (crossed.has(me)) c = { title: 'Hai Cõi', line: 'Bạn đang ở cõi âm. Đè phiến đá để mở song sắt bên kia.' };
      else if (crossed.size) c = { title: 'Hai Cõi', line: 'Đè phiến đá để mở song sắt cho đồng đội ở cõi âm.' };
    }
    show(card, !!c);
    if (c) {
      text(title, c.title); text(line, c.line);
      const note = what === 'crypt' && mine ? `Còn ${candles} nến` : '';
      show(extra, !!note); if (note) text(extra, note);
    }
    if (m.until !== until) { until = m.until; span = Math.max(0.1, until - v.now); }
    const left = until ? Math.min(1, Math.max(0, (until - v.now) / span)) : 0;
    show(time, left > 0);
    const k = Math.round(left * 200) / 200;
    if (left > 0 && changed(timeFill, k)) timeFill.style.transform = `scaleX(${k})`;

    const boxed = m.hold === 'coffin';
    show(dark, boxed);
    if (boxed) text(darkText, TRICK_TEXT.coffin.victim);

    const led = m.hold === 'led', blind = led || m.left > 0 || (what === 'blind' && mine);
    show(cueBox, blind);
    if (blind) {
      const said = now - last.at < 1800 && led;
      text(caption, said ? `${CUES[last.n].text}…` : m.left > 0 ? 'Đi ngược thứ tự đã nghe' : led ? 'Lắng nghe…' : 'Nhớ lại ba tiếng đã nghe');
      // tới nơi thì ô mờ đi, chỉ còn số lượng: người chơi phải tự nhớ
      for (let i = 0; i < slots.length; i++) {
        const n = led ? heard[i] : undefined;
        cls(slots[i], led ? 'cue-slot' : 'cue-slot faded');
        if (!changed(slots[i], n ?? -1)) continue;
        slots[i].innerHTML = n === undefined ? '' : svg(CUE_ICON[CUES[n].id]);
        slots[i].style.color = n === undefined ? '' : hex(CUES[n].color);
      }
      show(dots, m.left > 0);
      for (let i = 0; i < dotList.length; i++) cls(dotList[i], i < m.left ? 'on' : '');
    }
    for (let i = 0; i < gates.length; i++) {
      const g = v.gates[i], e = gates[i], lit = g?.st === 2, sounding = !!g && (playing.get(g.obj) ?? 0) > now;
      show(e, lit || sounding);
      if (!g || !(lit || sounding)) continue;
      text(e, lit ? `${CUES[g.cue].text} · cổng đúng` : CUES[g.cue].text);
      cls(e, lit ? 'gate-label lit' : 'gate-label');
      const at = `translate(${Math.round(g.x)}px, ${Math.round(g.y)}px) translate(-50%, -100%)`;
      if (changed(gates[i].style, at)) e.style.transform = at;
    }
  }

  /** gần khăn thì gợi ý E của HUD nói "Đeo Khăn Bịt Mắt" */
  const hud = (h: HudState) => { nearCloth = h.prompt?.text === 'Đeo Khăn Bịt Mắt'; };

  return { root, event, update, hud, reset };
}
