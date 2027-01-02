// Trong trận: HUD, nhãn bám theo người và quái, số bay. Cập nhật mỗi khung nên chỉ ghi DOM khi giá trị đổi.
import { cooldown, el, text } from '@hub/core/ui/dom.ts';
import { BOONS, CLASSES, DOWN, SMOKE, SOULS } from '../../../shared/config.ts';
import { EF, PF, type ClassId } from '../../../shared/types.ts';
import type { HudState, Tag, UIApi } from '../contracts.ts';
import { icon, svg, type IconName } from './icons.ts';
import { pic, setPic, skillPic, type Mood } from './pics.ts';
import { ELEM_NAME, SLOTS, SLOT_KEY } from './text.ts';
import { BOSS_UI } from './bosses.ts';
import { createFate } from './fate.ts';
import { createSigns } from './signs.ts';
import type { EnemyKind } from '../../../shared/types.ts';
import { NO_HELP } from '../fallen.ts';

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

const CARRY: Record<string, string> = { crate: 'thùng gỗ', oil: 'bình dầu', barrel: 'thùng nổ', lantern: 'đèn rước' };
const STATUS: [number, IconName, string][] = [[EF.WET, 'spring', 'wet'], [EF.OILED, 'oil', 'oiled'], [EF.BURN, 'fire', 'burn'], [EF.FROZEN, 'ice', 'frozen'], [EF.MARKED, 'mark', 'marked'], [EF.STUN | EF.GROGGY, 'stun', 'stun'], [EF.IMMUNE, 'shield', 'immune']];
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const LOST: [number, IconName, string][] = [[PF.BLIND, 'eyeOff', 'Mù'], [PF.MUTE, 'mouthOff', 'Câm: không nhắn tin, không biểu cảm được'], [PF.DEAF, 'earOff', 'Điếc']];

const MOOD_NAME: Record<Mood, string> = { idle: 'khoẻ mạnh', hurt: 'vừa trúng đòn', weak: 'nguy kịch', down: 'đã gục', ghost: 'hồn ma' };
/** chân dung đổi theo tình trạng: tự so máu với khung trước để biết vừa trúng đòn hay được hồi */
function portrait(cls: string) {
  const img = pic('face_warrior_idle') as Cached, box = el('span', `port ${cls}`, img, el('b', 'flash')) as Cached;
  box.setAttribute('role', 'img');
  let who = -1, last = 0, hitAt = -1e9, healAt = -1e9;
  return {
    box,
    set(id: number, c: ClassId, st: number, hp: number, mhp: number, fallen: boolean, now: number) {
      if (id !== who) { who = id; hitAt = healAt = -1e9; } else if (hp < last) hitAt = now; else if (hp > last) healAt = now;
      last = hp;
      const mood: Mood = st & PF.GHOST ? 'ghost' : fallen || st & PF.DOWN ? 'down' : now - hitAt < 450 ? 'hurt' : hp < mhp * 0.3 ? 'weak' : 'idle';
      if (changed(img, 'pic', `${c}_${mood}`)) { setPic(img, `face_${c}_${mood}`); box.setAttribute('aria-label', `${CLASSES[c].name}: ${MOOD_NAME[mood]}`); }
      if (changed(box, 'c', c)) box.style.setProperty('--c', hex(CLASSES[c].color));
      flag(box, 'hurt', mood === 'hurt');
      flag(box, 'weak', mood === 'weak');
      flag(box, 'healed', now - healAt < 450 && (mood === 'idle' || mood === 'weak'));
    },
  };
}

export function createHud() {
  const bar = (cls: string) => { const i = el('i'); return { box: el('div', `meter ${cls}`, i), i: i as Cached }; };
  /** thanh máu có lớp phần vừa mất tụt chậm phía sau */
  const hpMeter = () => { const b = bar('hp'), lag = el('i', 'lag') as Cached, sh = bar('sh'); b.box.replaceChildren(lag, b.i, sh.box); return { box: b.box, i: b.i, lag, sh: sh.i }; };

  // ── đầu màn: tầng, lửa hồn, việc cần làm, boss ──
  const floorText = el('strong'), roomText = el('small'), soulBox = el('div', 'souls');
  soulBox.title = 'Lửa hồn còn lại';
  const flames = Array.from({ length: SOULS.start }, () => el('span', 'soul', pic('soul_on'), el('b', 'smoke')) as Cached);
  soulBox.append(...flames);
  let soulsSeen = -1, bossSeen = 0;
  const where = el('div', 'where card', el('span', 'where-text', floorText, roomText), soulBox);
  const goalText = el('span'), goal = el('div', 'goal', icon('mark'), goalText) as Cached;

  const bossName = el('strong'), bossNote = el('small'), bossHp = bar('boss-hp'), bossSt = bar('boss-st');
  /** vạch chuyển đoạn, mặt và ghi chú theo loại trùm đang hiện */
  let bossUi = BOSS_UI.king!, bossKind: EnemyKind = 'king', miles: HTMLElement[] = [];
  const mileAt = () => bossUi.marks.map((at) => { const m = el('b', 'mile'); m.style.left = `${at * 100}%`; bossHp.box.append(m); return m; });
  miles = mileAt();
  const bossFace = pic('king', 'boss-face');
  const boss = el('div', 'boss', bossFace, el('div', 'boss-body', el('div', 'boss-head', bossName, bossNote), bossHp.box, bossSt.box)) as Cached;
  const fate = createFate(true), top = el('div', 'hud-top', boss, goal, fate.root);

  // ── đồng đội ──
  const mates = Array.from({ length: 3 }, () => {
    const face = portrait('small'), name = el('strong'), hp = hpMeter(), state = el('small') as Cached;
    const card = el('div', 'mate', face.box, el('div', 'mate-body', name, hp.box), state) as Cached;
    const arrow = el('div', 'offscreen', el('i'), el('span')) as Cached;
    card.hidden = arrow.hidden = true;
    return { card, face, name, hp, state, arrow };
  });

  // ── của mình ──
  const self = portrait('big'), hpBar = hpMeter(), hpText = el('b') as Cached, shText = el('span', 'sh-num') as Cached;
  const guardBar = bar('guard'), guard = el('div', 'res', icon('shield'), guardBar.box) as Cached;
  const elemIc = pic('elem_fire', 'elem-ic') as Cached, elemText = el('strong'), elem = el('div', 'res elem', elemIc, elemText) as Cached;
  const dash = el('div', 'dash', pic('dash'), el('kbd', '', 'Shift')) as Cached;
  const senseIc = el('span', 'sense-ic') as Cached, senseName = el('strong'), senseNote = el('small');
  const sense = el('div', 'sense', senseIc, el('span', 'sense-text', senseName, senseNote)) as Cached;
  const carryPic = pic('carry_crate') as Cached, carryText = el('span'), carry = el('div', 'chip carry', carryPic, el('kbd', '', 'E'), carryText) as Cached;
  const boons = el('div', 'boons') as Cached;
  const vitals = el('div', 'vitals', boons, carry,
    el('div', 'row me-row', self.box, el('div', 'me-body',
      el('div', 'row res-row', guard, elem, sense),
      el('div', 'hp-card card', pic('heart'), hpBar.box, el('span', 'hp-num', hpText, shText)))));
  const skills = SLOTS.map((s) => {
    const face = pic(`skill_warrior_${s}`, 'face') as Cached, cd = el('b', 'cd') as Cached, name = el('small'), token = el('div', 'token', face, cd);
    const box = el('div', 'skill', token, el('kbd', '', SLOT_KEY[s]), name) as Cached;
    return { box, token, face, cd, name, left: 0 };
  });
  const skillRow = el('div', 'skills', dash, ...skills.map((s) => s.box));

  const downTitle = el('strong'), downNote = el('span'), downBar = bar('revive');
  const down = el('div', 'downed card', downTitle, downNote, downBar.box) as Cached;
  const promptRing = el('span', 'ring') as Cached, promptKey = el('kbd'), promptText = el('span');
  const prompt = el('div', 'prompt', el('span', 'prompt-key', promptRing, promptKey), promptText) as Cached;
  const pingText = el('span') as Cached, fpsText = el('span', 'fps') as Cached;
  const perf = el('div', 'perf', icon('wifi'), pingText, fpsText);

  const signs = createSigns(), root = el('div', 'hud', signs.root, where, top, el('div', 'mates', ...mates.map((m) => m.card)), ...mates.map((m) => m.arrow), vitals, skillRow, down, prompt, perf);
  down.hidden = prompt.hidden = boss.hidden = goal.hidden = sense.hidden = true;

  let boonKey = 0, boonLast = '';
  const moving = (e: HTMLElement) => !e.closest('.calm') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const play = (e: HTMLElement, frames: Keyframe[], ms: number) => { if (moving(e)) e.animate(frames, { duration: ms, easing: 'ease-out' }); };
  const boonIcon = (id: string, fresh: boolean) => {
    const b = BOONS[id] ?? { name: id, desc: '' };
    const c = el('span', `boon-mini${fresh ? ' new' : ''}`, pic(`boon_${id}`), el('span', 'boon-tip', el('b', '', b.name), b.desc));
    c.tabIndex = 0;
    c.setAttribute('aria-label', `${b.name}: ${b.desc}`);
    return c;
  };
  /** nhãn của đồng đội bị giữ hoặc ở cõi khác, thẻ trò điền vào */
  const gone = new Map<number, string>();
  function hud(h: HudState) {
    const me = h.me, def = CLASSES[me.cls], now = performance.now();
    if (changed(where as Cached, 'floor', h.floor * 100 + h.floors)) text(floorText, `Tầng ${h.floor}/${h.floors}`);
    text(roomText, h.room);
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i], out = i >= h.souls;
      show(f, i < h.soulsMax);
      if (!changed(f, 'out', out)) continue;
      setPic(f.firstChild as HTMLElement, out ? 'soul_off' : 'soul_on');
      f.classList.toggle('out', out);
      // chỉ rung khói khi vừa mất trong lúc đang nhìn, không diễn lại lúc mới vào
      f.classList.toggle('lost', out && i < soulsSeen);
    }
    soulsSeen = h.souls;

    show(boss, !!h.boss);
    if (h.boss) {
      if (h.boss.kind !== bossKind) {
        bossKind = h.boss.kind; bossUi = BOSS_UI[bossKind]!; bossSeen = 0;
        for (const m of miles) m.remove();
        miles = mileAt(); setPic(bossFace, bossUi.face);
      }
      text(bossName, h.boss.name);
      text(bossNote, h.boss.immune ? bossUi.immune : h.boss.stagger >= 1 ? 'Đang choáng — dồn sát thương!' : h.boss.phase > 1 ? `Giai đoạn ${h.boss.phase}` : '');
      fill(bossHp.i, h.boss.hp); fill(bossSt.i, h.boss.stagger);
      flag(boss, 'immune', h.boss.immune);
      flag(boss, 'groggy', h.boss.stagger >= 1);
      if (h.boss.hp > bossSeen) bossSeen = h.boss.hp;
      else if (bossSeen - h.boss.hp >= 0.04) { bossSeen = h.boss.hp; play(bossFace, [{ transform: 'translateX(-.5em) rotate(-9deg)' }, { transform: 'translateX(.4em) rotate(7deg)' }, { transform: 'translateX(-.25em)' }, { transform: 'none' }], 360); }
    }
    show(goal, !!h.goal);
    if (h.goal) text(goalText, h.goal);
    fate.set(h.fate); signs.set(h.signs);

    for (let i = 0; i < mates.length; i++) {
      const v = mates[i], m = h.mates[i];
      show(v.card, !!m);
      show(v.arrow, !!m?.off);
      if (!m) continue;
      if (changed(v.arrow, 'cls', m.cls)) v.arrow.style.color = hex(CLASSES[m.cls].color);
      v.face.set(m.id, m.cls, m.st, m.hp, m.mhp, false, now);
      text(v.name, m.name);
      fill(v.hp.i, m.hp / m.mhp); fill(v.hp.lag, m.hp / m.mhp); fill(v.hp.sh, m.sh / m.mhp);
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
      text(senseNote, h.mates.length ? 'Chạm vào đồng đội để đổi' : 'Chờ một lúc rồi sẽ tự đổi');
    }
    self.set(0, me.cls, me.st, me.hp, me.mhp, me.down > 0, now);
    fill(hpBar.i, me.hp / me.mhp); fill(hpBar.lag, me.hp / me.mhp); fill(hpBar.sh, me.sh / me.mhp);
    num(hpText, me.hp);
    if (changed(shText, 'sh', Math.ceil(me.sh))) shText.textContent = me.sh > 0 ? `+${Math.ceil(me.sh)}` : '';
    flag(vitals as Cached, 'low', me.hp > 0 && me.hp < me.mhp * 0.3);
    show(guard, !!def.guard);
    if (def.guard) { fill(guardBar.i, me.guard); flag(guard, 'empty', me.guard <= 0); }
    show(elem, !!def.elem && !!me.el);
    if (me.el && changed(elemIc, 'el', me.el)) { setPic(elemIc, `elem_${me.el}`); elem.dataset.el = me.el; text(elemText, ELEM_NAME[me.el]); }
    // dash: 0..1, 1 = lướt được
    turn(dash, me.dash);
    flag(dash, 'ready', me.dash >= 1);
    // đang là gà thì tay không: dùng chung ô với món đang khiêng
    const hen = (me.hen ?? 0) > 0;
    show(carry, hen || !!me.carry); flag(carry, 'hen', hen); flag(root as Cached, 'hen', hen);
    if (hen) {
      text(carryText, me.hen! > SMOKE.hero.dur + 1 ? 'Đang hoá gà: chạy đi!' : `Đang hoá gà: còn ${Math.ceil(me.hen!)} giây`);
    } else if (me.carry) {
      text(carryText, `Đang khiêng ${CARRY[me.carry] ?? 'đồ'}`);
      if (changed(carryPic, 'carry', me.carry)) setPic(carryPic, me.carry === 'lantern' ? 'soul_on' : `carry_${me.carry}`);
    }
    const last = me.boons[me.boons.length - 1] ?? '';
    if (me.boons.length !== boonKey || last !== boonLast) {
      const had = boonKey;
      boonKey = me.boons.length; boonLast = last;
      boons.replaceChildren(...me.boons.map((id, i) => boonIcon(id, i >= had)));
    }

    for (let i = 0; i < h.skills.length; i++) {
      const s = h.skills[i], v = skills[SLOTS.indexOf(s.slot)];
      const art = skillPic(me.cls, s.slot, me.el);
      const before = v.face._v?.skill;
      if (changed(v.face, 'skill', art)) {
        setPic(v.face, art);
        // Medea đổi nguyên tố thì ô lật nhanh
        if (before) play(v.face, [{ transform: 'rotateY(90deg)' }, { transform: 'none' }], 200);
      }
      text(v.name, s.name);
      if (changed(v.box, 'color', def.color)) v.box.style.setProperty('--c', hex(def.color));
      turn(v.box, s.total > 0 ? s.left / s.total : 0);
      // chỉ hiện số cho chiêu hồi lâu: đánh thường nhấp nháy số rất rối
      const sec = s.total >= 1 ? cooldown(s.left) : '';
      text(v.cd, sec);
      flag(v.box, 'held', s.held);
      flag(v.box, 'cooling', sec !== '');
      if (s.total >= 1 && s.left <= 0 && v.left > 0) play(v.token, [{ transform: 'scale(1.22)', filter: 'brightness(1.8)' }, { transform: 'scale(.95)' }, { transform: 'none' }], 450);
      else if (s.total >= 1 && s.left > 0 && v.left <= 0) play(v.token, [{ transform: 'translateY(.3em) scale(.92)' }, { transform: 'none' }], 220);
      v.left = s.left;
    }

    const isDown = me.down > 0;
    show(down, isDown);
    if (isDown) {
      text(downTitle, me.up > 0 ? 'Đang được cứu' : 'Bạn đã gục');
      const sec = Math.ceil(me.down);
      text(downNote, me.up > 0 ? 'Nằm yên nhé, sắp dậy được rồi' : me.help ? `Còn ${sec} giây nữa là thành hồn ma` : `Không còn ai cứu, ${NO_HELP(h.souls)}`);
      fill(downBar.i, me.up > 0 ? me.up : me.down / DOWN.bleed);
      flag(down, 'saving', me.up > 0);
    }
    flag(root as Cached, 'ghostly', !!(me.st & PF.GHOST));
    if (def.guard) { flag(guard, 'blocking', !!(me.st & PF.BLOCK) && me.guard > 0); flag(guard, 'charged', !!(me.st & PF.CHARGED)); }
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
    const act = el('span', 'act') as Cached;
    const box = el('div', 'tagx', name, act, el('span', 'marks', ...marks), hp.box) as Cached;
    tagLayer.append(box);
    return { box, name, act, meter: hp.box as Cached, hp: hp.i, sh: sh.i, marks };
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
      if (changed(v.name, 'color', t.color ?? -1)) { v.name.style.color = t.color === undefined ? '' : hex(t.color); v.name.style.setProperty('--c', t.color === undefined ? '' : hex(t.color)); }
      // máu quái chỉ hiện khi đã mất, đỡ che cảnh
      show(v.act, !!t.act);
      if (t.act) { text(v.act, t.act); flag(v.act, 'busy', t.prog !== undefined); v.act.style.setProperty('--p', `${Math.round((t.prog ?? 0) * 100)}%`); }
      show(v.meter, !t.bare && (!t.foe || t.elite || t.hp < 1));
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
    // chơi chung: gộp rộng tay hơn theo mục tiêu cho đỡ rối
    const wide = document.body.classList.contains('couch'), span = wide ? 600 : 220, near = wide ? 80 : 44;
    let n = Number.isFinite(v) && kind !== 'react' ? nums.find((m) => m.kind === kind && now - m.at < span && Math.abs(m.x - x) < near && Math.abs(m.y - y) < near && Number.isFinite(m.sum)) : undefined;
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
