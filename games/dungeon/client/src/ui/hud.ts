// Trong trận: HUD, nhãn bám theo người và quái, số bay. Cập nhật mỗi khung nên chỉ ghi DOM khi giá trị đổi.
import { el, text } from '@hub/core/ui/dom.ts';
import { BOONS, CLASSES, DOWN, SOULS, BOSS } from '../../../shared/config.ts';
import { EF, PF, type ClassId, type Slot } from '../../../shared/types.ts';
import type { HudState, Tag, UIApi } from '../contracts.ts';
import { icon, svg, type IconName } from './icons.ts';
import { ELEM_NAME, SKILL_ICON, SLOTS, SLOT_KEY } from './text.ts';

/** nhớ giá trị đã ghi để khung sau khỏi đụng DOM */
type Cached = HTMLElement & { _v?: Record<string, unknown> };
function changed(e: Cached, key: string, v: unknown) {
  const c = (e._v ??= {});
  if (c[key] === v) return false;
  c[key] = v;
  return true;
}
const show = (e: Cached, on: boolean) => { if (changed(e, 'show', on)) e.hidden = !on; };
const flag = (e: Cached, cls: string, on: boolean) => { if (changed(e, cls, on)) e.classList.toggle(cls, on); };
const frac = (v: number) => (v > 0 ? Math.min(1, v) : 0);
/** thanh co theo chiều ngang, làm tròn để khỏi ghi vì sai số nhỏ */
const fill = (e: Cached, v: number) => { const k = Math.round(frac(v) * 200) / 200; if (changed(e, 'fill', k)) e.style.transform = `scaleX(${k})`; };
const turn = (e: Cached, v: number) => { const k = Math.round(frac(v) * 100); if (changed(e, 'turn', k)) e.style.setProperty('--p', `${k}%`); };
const num = (e: Cached, v: number) => { const n = Math.ceil(v); if (changed(e, 'num', n)) e.textContent = String(n); };

const CARRY: Record<string, string> = { crate: 'thùng gỗ', oil: 'bình dầu', barrel: 'thùng nổ' };
const STATUS: [number, IconName, string][] = [[EF.WET, 'spring', 'wet'], [EF.OILED, 'oil', 'oiled'], [EF.BURN, 'fire', 'burn'], [EF.FROZEN, 'ice', 'frozen'], [EF.MARKED, 'mark', 'marked'], [EF.STUN | EF.GROGGY, 'stun', 'stun'], [EF.IMMUNE, 'shield', 'immune']];
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const LOST: [number, IconName, string][] = [[PF.BLIND, 'eyeOff', 'Mù'], [PF.MUTE, 'mouthOff', 'Câm: khoá nhắn tin và biểu cảm'], [PF.DEAF, 'earOff', 'Điếc']];

export function createHud() {
  const bar = (cls: string) => { const i = el('i'); return { box: el('div', `meter ${cls}`, i), i: i as Cached }; };

  // ── đầu màn: tầng, lửa hồn, việc cần làm, boss ──
  const floorText = el('strong'), roomText = el('small'), soulBox = el('div', 'souls');
  soulBox.title = 'Lửa hồn còn lại';
  const flames = Array.from({ length: SOULS.start }, () => icon('soul') as Cached);
  soulBox.append(...flames);
  const where = el('div', 'where card', el('span', 'where-text', floorText, roomText), soulBox);
  const goalText = el('span'), goal = el('div', 'goal', icon('mark'), goalText) as Cached;

  const bossName = el('strong'), bossNote = el('small'), bossHp = bar('boss-hp'), bossSt = bar('boss-st');
  for (const at of BOSS.phases) { const m = el('b', 'mile'); m.style.left = `${at * 100}%`; bossHp.box.append(m); }
  const boss = el('div', 'boss', el('div', 'boss-head', icon('skull'), bossName, bossNote), bossHp.box, bossSt.box) as Cached;
  const top = el('div', 'hud-top', boss, goal);

  // ── đồng đội ──
  const mates = Array.from({ length: 3 }, () => {
    const ic = el('span', 'mate-ic') as Cached, name = el('strong'), hp = bar('hp'), sh = bar('sh'), state = el('small') as Cached;
    hp.box.append(sh.box);
    const card = el('div', 'mate', ic, el('div', 'mate-body', name, hp.box), state) as Cached;
    const arrow = el('div', 'offscreen', el('i'), el('span')) as Cached;
    card.hidden = arrow.hidden = true;
    return { card, ic, name, hp: hp.i, sh: sh.i, state, arrow };
  });

  // ── của mình ──
  const hpBar = bar('hp'), shBar = bar('sh'), hpText = el('b') as Cached, shText = el('span', 'sh-num') as Cached;
  hpBar.box.append(shBar.box);
  const guardBar = bar('guard'), guard = el('div', 'res', icon('shield'), guardBar.box) as Cached;
  const elemIc = el('span', 'elem-ic') as Cached, elemText = el('strong'), elem = el('div', 'res elem', elemIc, elemText) as Cached;
  const dash = el('div', 'dash', icon('dash'), el('kbd', '', 'Shift')) as Cached;
  const senseIc = el('span', 'sense-ic') as Cached, senseName = el('strong'), senseNote = el('small');
  const sense = el('div', 'sense', senseIc, el('span', 'sense-text', senseName, senseNote)) as Cached;
  const carryText = el('span'), carry = el('div', 'chip carry', el('kbd', '', 'E'), carryText) as Cached;
  const boons = el('div', 'boons') as Cached;
  const vitals = el('div', 'vitals', boons, carry,
    el('div', 'row', el('div', 'hp-card card', icon('heart'), hpBar.box, el('span', 'hp-num', hpText, shText)), dash, sense),
    el('div', 'row res-row', guard, elem));
  const skills = SLOTS.map((s) => {
    const face = el('span', 'face') as Cached, cd = el('b', 'cd') as Cached, name = el('small');
    const box = el('div', 'skill', el('div', 'token', face, cd), el('kbd', '', SLOT_KEY[s]), name) as Cached;
    return { box, face, cd, name, left: 0 };
  });
  const skillRow = el('div', 'skills', ...skills.map((s) => s.box));

  const downTitle = el('strong'), downNote = el('span'), downBar = bar('revive');
  const down = el('div', 'downed card', downTitle, downNote, downBar.box) as Cached;
  const promptRing = el('span', 'ring') as Cached, promptKey = el('kbd'), promptText = el('span');
  const prompt = el('div', 'prompt', el('span', 'prompt-key', promptRing, promptKey), promptText) as Cached;
  const pingText = el('span') as Cached, fpsText = el('span', 'fps') as Cached;
  const perf = el('div', 'perf', icon('wifi'), pingText, fpsText);

  const root = el('div', 'hud', where, top, el('div', 'mates', ...mates.map((m) => m.card)), ...mates.map((m) => m.arrow), vitals, skillRow, down, prompt, perf);
  down.hidden = prompt.hidden = boss.hidden = goal.hidden = sense.hidden = true;

  let boonKey = 0, boonLast = '';
  /** nhãn của đồng đội bị giữ hoặc ở cõi khác, thẻ trò điền vào */
  const gone = new Map<number, string>();
  function hud(h: HudState) {
    const me = h.me, def = CLASSES[me.cls];
    if (changed(where as Cached, 'floor', h.floor * 100 + h.floors)) text(floorText, `Tầng ${h.floor}/${h.floors}`);
    text(roomText, h.room);
    for (let i = 0; i < flames.length; i++) flag(flames[i], 'out', i >= h.souls);

    show(boss, !!h.boss);
    if (h.boss) {
      text(bossName, h.boss.name);
      text(bossNote, h.boss.immune ? 'Khiên bóng tối: thắp chậu than' : h.boss.stagger >= 1 ? 'Đang choáng, dồn sức!' : h.boss.phase > 1 ? `Đoạn ${h.boss.phase}` : '');
      fill(bossHp.i, h.boss.hp); fill(bossSt.i, h.boss.stagger);
      flag(boss, 'immune', h.boss.immune);
    }
    show(goal, !!h.goal);
    if (h.goal) text(goalText, h.goal);

    for (let i = 0; i < mates.length; i++) {
      const v = mates[i], m = h.mates[i];
      show(v.card, !!m);
      show(v.arrow, !!m?.off);
      if (!m) continue;
      if (changed(v.ic, 'cls', m.cls)) { v.ic.innerHTML = svg(m.cls); v.ic.style.background = v.arrow.style.color = hex(CLASSES[m.cls].color); }
      text(v.name, m.name);
      fill(v.hp, m.hp / m.mhp); fill(v.sh, m.sh / m.mhp);
      const ghost = !!(m.st & PF.GHOST), isDown = !ghost && !!(m.st & PF.DOWN);
      flag(v.card, 'down', isDown); flag(v.card, 'ghost', ghost); flag(v.card, 'away', !!(m.st & PF.AWAY));
      // mã trạng thái để chỉ dựng chuỗi khi đổi
      const code = ghost ? -2 : m.st & PF.AWAY ? -3 : isDown ? (m.up > 0 ? -4 : Math.ceil(m.down)) : -1;
      const away = ghost ? undefined : gone.get(m.id);
      if (changed(v.state, 'code', away ?? code)) v.state.textContent = away ?? (ghost ? 'Hồn ma' : code === -3 ? 'Vắng' : code === -4 ? 'Đang cứu' : code === -1 ? '' : `Gục ${code}s`);
      if (m.off) {
        const x = Math.round(m.off.x), y = Math.round(m.off.y), a = Math.round(m.off.a * 100) / 100;
        const moved = changed(v.arrow, 'x', x), movedY = changed(v.arrow, 'y', y), turned = changed(v.arrow, 'a', a);
        if (moved || movedY) v.arrow.style.transform = `translate(${x}px, ${y}px)`;
        if (turned) (v.arrow.firstChild as HTMLElement).style.transform = `rotate(${a}rad)`;
        text(v.arrow.lastChild as Element, m.name);
      }
    }

    const lost = LOST.find(([bit]) => me.st & bit);
    show(sense, !!lost);
    if (lost) {
      if (changed(senseIc, 'ic', lost[1])) senseIc.innerHTML = svg(lost[1]);
      text(senseName, lost[2]);
      text(senseNote, h.mates.length ? 'Chạm vào đồng đội để đổi' : 'Chờ một lúc sẽ tự đổi');
    }
    fill(hpBar.i, me.hp / me.mhp); fill(shBar.i, me.sh / me.mhp);
    num(hpText, me.hp);
    if (changed(shText, 'sh', Math.ceil(me.sh))) shText.textContent = me.sh > 0 ? `+${Math.ceil(me.sh)}` : '';
    flag(vitals as Cached, 'low', me.hp > 0 && me.hp < me.mhp * 0.3);
    show(guard, me.cls === 'warrior');
    if (me.cls === 'warrior') { fill(guardBar.i, me.guard); flag(guard, 'empty', me.guard <= 0); }
    show(elem, me.cls === 'mage' && !!me.el);
    if (me.el && changed(elemIc, 'el', me.el)) { elemIc.innerHTML = svg(me.el); elem.dataset.el = me.el; text(elemText, ELEM_NAME[me.el]); }
    // dash: 0..1, 1 = lướt được
    turn(dash, me.dash);
    flag(dash, 'ready', me.dash >= 1);
    show(carry, !!me.carry);
    if (me.carry) text(carryText, `Đang khiêng ${CARRY[me.carry] ?? 'đồ'}`);
    const last = me.boons[me.boons.length - 1] ?? '';
    if (me.boons.length !== boonKey || last !== boonLast) {
      boonKey = me.boons.length; boonLast = last;
      boons.replaceChildren(...me.boons.map((id) => { const c = el('span', 'chip', BOONS[id]?.name ?? id); c.title = BOONS[id]?.desc ?? ''; return c; }));
    }

    for (let i = 0; i < h.skills.length; i++) {
      const s = h.skills[i], v = skills[SLOTS.indexOf(s.slot)];
      if (changed(v.face, 'skill', me.cls + s.slot)) v.face.innerHTML = svg(SKILL_ICON[me.cls as ClassId][s.slot as Slot]);
      text(v.name, s.name);
      if (changed(v.box, 'color', def.color)) v.box.style.setProperty('--c', hex(def.color));
      turn(v.box, s.total > 0 ? s.left / s.total : 0);
      // chỉ hiện số cho chiêu hồi lâu: đánh thường nhấp nháy số rất rối
      const sec = s.left > 0 && s.total >= 1 ? Math.ceil(s.left) : 0;
      if (changed(v.cd, 'sec', sec)) v.cd.textContent = sec ? String(sec) : '';
      flag(v.box, 'held', s.held);
      flag(v.box, 'cooling', sec > 0);
      if (s.left <= 0 && v.left > 0 && s.total >= 1) { v.box.classList.remove('flash'); v.box.getBoundingClientRect(); v.box.classList.add('flash'); }
      v.left = s.left;
    }

    const isDown = me.down > 0;
    show(down, isDown);
    if (isDown) {
      text(downTitle, me.up > 0 ? 'Đang được cứu' : 'Bạn đã gục');
      const sec = Math.ceil(me.down);
      if (changed(downNote as Cached, 'sec', me.up > 0 ? -1 : sec)) downNote.textContent = me.up > 0 ? 'Nằm yên nhé' : `Còn ${sec} giây trước khi thành hồn ma`;
      fill(downBar.i, me.up > 0 ? me.up : me.down / DOWN.bleed);
      flag(down, 'saving', me.up > 0);
    }
    flag(root as Cached, 'ghostly', !!(me.st & PF.GHOST));
    if (me.cls === 'warrior') flag(guard, 'blocking', !!(me.st & PF.BLOCK) && me.guard > 0);
    show(prompt, !!h.prompt);
    if (h.prompt) { text(promptKey, h.prompt.key); text(promptText, h.prompt.text); turn(promptRing, h.prompt.hold); }
    const ping = Math.round(h.ping), fps = Math.round(h.fps);
    if (changed(pingText, 'ping', ping)) pingText.textContent = `${ping} ms`;
    if (changed(fpsText, 'fps', fps)) fpsText.textContent = `${fps} fps`;
  }

  // ───── nhãn: bể phần tử theo chỉ số, không tạo mới mỗi khung ─────
  const tagLayer = el('div', 'tags');
  const pool: ReturnType<typeof makeTag>[] = [];
  function makeTag() {
    const name = el('strong') as Cached, hp = bar('hp'), sh = bar('sh');
    hp.box.append(sh.box);
    const marks = STATUS.map(([, ic, cls]) => icon(ic, `st-${cls}`) as Cached);
    for (const m of marks) m.hidden = true;
    const box = el('div', 'tagx', name, el('span', 'marks', ...marks), hp.box) as Cached;
    tagLayer.append(box);
    return { box, name, meter: hp.box as Cached, hp: hp.i, sh: sh.i, marks };
  }
  let used = 0;
  function tags(list: Tag[]) {
    while (pool.length < list.length) pool.push(makeTag());
    for (let i = 0; i < list.length; i++) {
      const t = list[i], v = pool[i];
      show(v.box, true);
      const x = Math.round(t.x), y = Math.round(t.y), a = changed(v.box, 'x', x), b = changed(v.box, 'y', y);
      if (a || b) v.box.style.transform = `translate(${x}px, ${y}px)`;
      flag(v.box, 'foe', t.foe); flag(v.box, 'elite', t.elite);
      show(v.name, !!t.name);
      if (t.name) text(v.name, t.name);
      if (changed(v.name, 'color', t.color ?? -1)) v.name.style.color = t.color === undefined ? '' : hex(t.color);
      // máu quái chỉ hiện khi đã mất, đỡ che cảnh
      show(v.meter, !t.foe || t.elite || t.hp < 1);
      fill(v.hp, t.hp); fill(v.sh, t.sh ?? 0);
      for (let k = 0; k < STATUS.length; k++) show(v.marks[k], t.foe && !!(t.st & STATUS[k][0]));
    }
    for (let i = list.length; i < used; i++) show(pool[i].box, false);
    used = list.length;
  }

  // ───── số bay ─────
  const numLayer = el('div', 'numbers');
  const nums = Array.from({ length: 40 }, () => { const e = el('b'); numLayer.append(e); return { e, x: 0, y: 0, at: -1e9, kind: '', sum: NaN, anim: null as Animation | null }; });
  let next = 0;
  const number: UIApi['number'] = (x, y, str, kind) => {
    const now = performance.now(), v = +str;
    let n = Number.isFinite(v) && kind !== 'react' ? nums.find((m) => m.kind === kind && now - m.at < 220 && Math.abs(m.x - x) < 44 && Math.abs(m.y - y) < 44 && Number.isFinite(m.sum)) : undefined;
    if (n) { n.sum += v; n.e.textContent = `${str.startsWith('+') ? '+' : ''}${Math.round(n.sum)}`; }
    else {
      n = nums[next]; next = (next + 1) % nums.length;
      n.kind = kind; n.sum = v; n.x = x; n.y = y;
      n.e.textContent = str; n.e.className = `n-${kind}`;
    }
    n.at = now;
    n.anim?.cancel();
    const jx = kind === 'react' ? 0 : ((next % 5) - 2) * 9, at = (dy: number, s: number) => `translate(${x + jx}px, ${y + dy}px) translate(-50%, -50%) scale(${s})`;
    const calm = root.closest('.calm') !== null;
    n.anim = n.e.animate([{ transform: at(0, calm ? 1 : 1.5), opacity: 1 }, { transform: at(calm ? -10 : -22, 1), opacity: 1, offset: 0.25 }, { transform: at(calm ? -16 : -56, 0.9), opacity: 0 }], { duration: kind === 'react' ? 1100 : 750, easing: 'ease-out', fill: 'forwards' });
  };

  return { root, tagLayer, numLayer, hud, tags, number, gone };
}
