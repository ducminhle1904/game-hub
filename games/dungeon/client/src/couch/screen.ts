// Lớp giao diện của màn hình lớn khi chơi chung: QR và sảnh, chọn phép, HUD bốn người, tạm dừng.
import './couch.css';
import { renderSVG } from 'uqr';
import { button, el, text } from '@hub/core/ui/dom.ts';
import { CLASSES, LEVEL } from '../../../shared/config.ts';
import { PF } from '../../../shared/types.ts';
import type { EnemyKind, RoomSettings, SnapPlayer } from '../../../shared/types.ts';
import { LEVEL_NAME, mendNote } from '../ui/text.ts';
import { createFate, type FateView } from '../ui/fate.ts';
import { createSigns, type Sign } from '../ui/signs.ts';
import { chapterPick } from '../ui/chapter-pick.ts';
import { BOSS_UI } from '../ui/bosses.ts';
import { pic, setPic } from '../ui/pics.ts';
import { TRICK_TEXT } from '../ui/tricks.ts';
import type { CouchNet } from './net.ts';
import { SEAT_COLORS } from './pads.ts';

/** người ở ngoài khung: mũi tên ở mép màn, góc theo chiều kim đồng hồ từ hướng sang phải */
export interface Arrow { x: number; y: number; angle: number; color: string; name: string }
export interface CouchHud { arrows: readonly Arrow[]; /** giờ phòng */ now: number; floor: string; souls: number; /** lửa hồn lúc đầu lượt */ soulsMax: number; goal: string | null; fate: FateView | null; signs: readonly Sign[]; boss: { kind: EnemyKind; name: string; hp: number } | null; players: readonly SnapPlayer[] }

export function createCouchScreen(net: CouchNet, on: { leave(): void; settings(s: Partial<RoomSettings>): void; resume(): void; stop(): void }) {
  const qr = el('div', 'cq'), code = el('strong', 'ccode'), url = el('small'), list = el('div', 'clist'), hint = el('p', '', 'Quét mã bằng điện thoại để vào chơi (tối đa 4 người).'), weak = el('small');
  const levels = LEVEL.hp.map((_, i) => button('small', () => on.settings({ level: i as RoomSettings['level'] }), LEVEL_NAME[i]));
  const chapters = chapterPick((cls, fn, ...kids) => button(cls, fn, ...kids), (chapter) => on.settings({ chapter }));
  const lobby = el('div', 'clobby card', qr, el('div', 'cinfo', el('h2', '', 'Chơi chung một màn hình'), hint, code, url, chapters.box, el('div', 'crow', ...levels, button('small back', on.leave, 'Thoát')), weak), list);
  const draft = el('div', 'cbanner card');
  const where = el('strong'), souls = el('span', 'csouls'), goal = el('div', 'cgoal card'), bossName = el('strong'), bossBar = el('i'), bossMeter = el('span', 'cmeter', bossBar), boss = el('div', 'cboss card', bossName, bossMeter);
  /** vạch chuyển đoạn đang vẽ là của loài này */ let milesOf: EnemyKind | null = null;
  const cards = SEAT_COLORS.map((color) => {
    const face = pic('face_warrior_idle', 'cface'), ult = el('i', 'cult'), name = el('strong'), cls = el('small'), bar = el('i'), box = el('div', 'cmate card', face, el('div', 'crow', name, ult), cls, el('span', 'cmeter', bar));
    box.style.setProperty('--c', color);
    return { box, face, ult, name, cls, bar };
  });
  const boxed = el('div', 'cboxed card'), arrows = Array.from({ length: 4 }, () => { const tip = el('b', '', '➤'), who = el('span'), a = el('div', 'carrow', tip, who); return { a, tip, who }; });
  const fate = createFate(false), top = el('div', 'ctop', el('div', 'cwhere card', where, souls), boss, goal, fate.root);
  const signs = createSigns(), hud = el('div', 'chud', signs.root, boxed, ...arrows.map((x) => x.a), top, el('div', 'cmates', ...cards.map((c) => c.box)));
  const pause = el('div', 'cpause card', el('h2', '', 'Tạm dừng'), button('primary', on.resume, 'Chơi tiếp'), button('back', on.stop, 'Về sảnh'));
  const root = el('div', 'couch-ui', lobby, draft, hud, pause);
  root.hidden = true;
  document.getElementById('ui')!.append(root);
  let shown = '';

  return {
    show(v: boolean) { root.hidden = !v; document.body.classList.toggle('couch', v); },
    /** gọi mỗi khung khi đang chơi chung; h = null ngoài tầng */
    frame(h: CouchHud | null) {
      const info = net.info, phase = info?.phase ?? 'lobby', link = net.host?.url ?? '';
      lobby.hidden = phase !== 'lobby'; draft.hidden = phase !== 'draft'; hud.hidden = phase !== 'floor' || !h; pause.hidden = !net.paused;
      if (phase === 'lobby') {
        if (link !== shown) { shown = link; qr.innerHTML = link ? renderSVG(link) : ''; text(url, link); text(code, net.host?.code ?? '····'); }
        const rows = info?.players.map((p) => [net.colorOf(p.id) ?? '', p.name, CLASSES[p.cls].name, p.id === info.host ? 'chủ phòng' : p.ready ? 'sẵn sàng' : p.away ? 'vắng' : '']) ?? [];
        const host = info?.players.find((p) => p.id === info.host)?.name;
        text(hint, host ? `${host} (chủ phòng) bấm “Xuống hầm” trên điện thoại.` : 'Quét mã bằng điện thoại để vào chơi (tối đa 4 người).');
        while (rows.length < 4) rows.push(['', 'Còn chỗ', 'Quét mã để vào', '']);
        const key = JSON.stringify(rows);
        if (list.dataset.key !== key) {
          list.dataset.key = key;
          list.replaceChildren(...rows.map(([color, name, cls, note]) => { const row = el('div', 'cwho', el('b'), el('strong', '', name), el('span', '', cls), el('small', '', note)); row.style.setProperty('--c', color); return row; }));
        }
        levels.forEach((b, i) => b.classList.toggle('on', net.settings.level === i));
        text(weak, mendNote(net.settings.level, info?.players ?? [])); weak.hidden = !weak.textContent;
        chapters.set(net.settings.chapter);
      }
      if (phase === 'draft') {
        // chỉ ai xong, ai đang chọn: không lộ ai được thì thầm
        const left = Math.max(0, Math.ceil(net.draftEnds - net.time)), who = info!.players.map((p) => [net.colorOf(p.id) ?? '', p.name, net.picked(p.id) ? 'đã chọn' : 'đang chọn']);
        const key = JSON.stringify([left, who]);
        if (draft.dataset.key !== key) {
          draft.dataset.key = key;
          draft.replaceChildren(el('span', '', `Chọn phép trên điện thoại · còn ${left} giây`), el('div', 'crow', ...who.map(([color, name, note]) => { const c = el('span', 'cwho', el('b'), el('strong', '', name), el('small', '', note)); c.style.setProperty('--c', color); return c; })));
        }
      }
      if (!h || !info) return;
      const inside = h.players.find((p) => p.ho === 'coffin');
      boxed.hidden = !inside;
      // không nói quan tài nào
      if (inside) text(boxed, `${TRICK_TEXT.coffin.title}: ${TRICK_TEXT.coffin.ally(info.players.find((p) => p.id === inside.id)?.name ?? 'Đồng đội')}`);
      arrows.forEach((v, i) => {
        const a = h.arrows[i];
        v.a.hidden = !a;
        if (!a) return;
        v.a.style.translate = `${Math.round(a.x)}px ${Math.round(a.y)}px`;
        v.a.style.setProperty('--c', a.color);
        v.tip.style.rotate = `${a.angle.toFixed(2)}rad`;
        text(v.who, a.name);
      });
      text(where, h.floor); text(souls, `Lửa hồn ${h.souls}/${h.soulsMax}`);
      goal.hidden = !h.goal; if (h.goal) text(goal, h.goal);
      fate.set(h.fate); signs.set(h.signs);
      top.classList.toggle('aside', h.boss?.kind === 'treant');
      boss.hidden = !h.boss; if (h.boss) { if (milesOf !== h.boss.kind) { milesOf = h.boss.kind; bossMeter.replaceChildren(bossBar, ...(BOSS_UI[milesOf]?.marks ?? []).map((at) => { const m = el('b', 'mile'); m.style.left = `${at * 100}%`; return m; })); } text(bossName, h.boss.name); bossBar.style.width = `${Math.round(h.boss.hp * 100)}%`; }
      cards.forEach((c, seat) => {
        const s = [...net.seats.values()].find((x) => x.seat === seat), p = s && h.players.find((q) => q.id === s.id);
        c.box.hidden = !p;
        if (!s || !p) return;
        text(c.name, s.name);
        text(c.cls, p.st & PF.AWAY ? 'Mất kết nối' : p.st & PF.GHOST ? 'Hồn ma' : p.st & PF.DOWN ? (p.up ? 'Đang được cứu' : `Gục ${Math.ceil(p.down ?? 0)}s`) : p.st & PF.HEN ? 'Đang hoá gà' : `${CLASSES[p.cls].name} ${Math.ceil(p.hp)}`);
        c.bar.style.width = `${Math.round((p.hp / p.mhp) * 100)}%`;
        setPic(c.face, `face_${p.cls}_${p.st & PF.GHOST ? 'ghost' : p.st & PF.DOWN ? 'down' : p.hp < p.mhp * 0.3 ? 'weak' : 'idle'}`);
        // chấm tuyệt chiêu: sáng khi đã hồi xong
        c.ult.classList.toggle('on', !!s.self && s.self.cd.r <= h.now);
        c.box.classList.toggle('down', !!(p.st & (PF.DOWN | PF.GHOST)));
      });
    },
  };
}
