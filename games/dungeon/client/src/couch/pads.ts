// Tay cầm của từng ghế hiện gì theo giai đoạn, và rung khi nào. Thuần: chỉ dựng dữ liệu.
import type { PadButton, PadGrid, PadPic, PadTheme, PadUi } from '@hub/core/pad/ui.ts';
import { BOONS, CLASSES, CLASS_IDS, MOVE, SMOKE } from '../../../shared/config.ts';
import { PF } from '../../../shared/types.ts';
import type { ClassId, GameEvent, Phase, SelfState, SnapPlayer } from '../../../shared/types.ts';
import { COLS, PICS, ROWS, skillPic, type Mood } from '../ui/pics.ts';
import { FATE_TEXT } from '../ui/fate.ts';
import { PAD } from './drive.ts';

/** bốn màu ghế: phân biệt được cả với người mù màu đỏ-lục (xanh dương, hổ phách, trắng, hồng đậm) */
/** không dùng trắng: lẫn vào bộ xương */
export const SEAT_COLORS = ['#648fff', '#ffb000', '#2ee6a8', '#dc267f'] as const;
const theme = (seat: number): PadTheme => ({ bg: '#1b1230', zone: '#2a1d47', well: '#3b2a61', me: SEAT_COLORS[seat] ?? '#9a6cf0' });
const pic = (name: string): PadPic | undefined => { const i = PICS.indexOf(name); return i < 0 ? undefined : { src: '/icons/dungeon.webp', cols: COLS, rows: ROWS, i }; };

/** tên chiêu trên nút tròn của tay cầm: tối đa khoảng 9 chữ */
const SHORT: Record<ClassId, Record<'a' | 'b' | 'q' | 'r', string>> = {
  warrior: { a: 'Giáo', b: 'Khiên', q: 'Húc', r: 'Thét' },
  mage: { a: 'Tia đuốc', b: 'Hecate', q: 'Bùa', r: 'Xe rồng' },
  healer: { a: 'Tia sáng', b: 'Dây rắn', q: 'Suối', r: 'Zeus' },
  archer: { a: 'Bắn', b: 'Táo', q: 'Máu đầu', r: 'Mưa tên' },
  heracles: { a: 'Chùy', b: 'Quật', q: 'Chẻ núi', r: 'Gánh trời' },
  orpheus: { a: 'Nốt', b: 'Nhịp', q: 'Sông quên', r: 'Gọi hồn' },
  medusa: { a: 'Rắn cắn', b: 'Hé mắt', q: 'Ổ rắn', r: 'Tháo khăn' },
  perseus: { a: 'Liềm', b: 'Mũ Hades', q: 'Gương', r: 'Giáng trời' },
  odysseus: { a: 'Bắn', b: 'Dầu', q: 'Bẫy', r: 'Ngựa gỗ' },
  circe: { a: 'Tia phép', b: 'Rượu', q: 'Hoá lợn', r: 'Bầy thú' },
};

export interface PadCtx {
  seat: number; /** mức camera đang chọn */ zoom?: number; /** ô an toàn chỉ người này thấy */ grid?: PadGrid; /** danh hiệu lúc kết thúc */ title?: string; name: string; phase: Phase; host: boolean; paused: boolean;
  /** sảnh: đã chọn class chưa, class đang cầm, đã sẵn sàng */ chosen: boolean; cls: ClassId; ready: boolean;
  /** trong tầng */ s?: SnapPlayer | null; self?: SelfState | null; now: number; hurt: boolean;
  /** đang gục mà không còn ai đứng để cứu */ lone?: boolean; /** chữ của việc làm được ở gần */ use?: string | null; /** việc đó đang chờ hồi, giây */ wait?: { left: number }; /** đánh lúc này là đốn cây */ chop?: boolean; /** đang chọn số phận con cọp */ vote?: boolean;
  draft?: { list: string[]; whisper?: { boon: string; cost: number }; done: boolean } | null;
  /** lời kết riêng của chương */ end?: { text: string; pic: string }; win?: boolean; /** thắng và còn chương sau để đi tiếp */ next?: boolean;
}
export function padUi(c: PadCtx): PadUi {
  const t = theme(c.seat), note = (title: string, text?: string, p?: PadPic): PadUi => ({ v: 'note', theme: t, title, text, pic: p });
  const play = (buttons: PadButton[], extra: Partial<Extract<PadUi, { v: 'play' }>> = {}): PadUi => ({ v: 'play', theme: t, who: { name: c.name, pic: pic(`face_${c.cls}_idle`) }, buttons, ...extra });
  if (c.phase === 'lobby') {
    if (!c.chosen) return { v: 'choose', theme: t, title: 'Chọn nhân vật', picked: c.cls, list: CLASS_IDS.map((id) => ({ id, label: CLASSES[id].name, desc: CLASSES[id].role, pic: pic(`face_${id}_idle`) })) };
    return play([{ i: PAD.go, slot: 'main', label: c.host ? 'Xuống hầm' : c.ready ? 'Đã sẵn sàng' : 'Sẵn sàng' }, { i: PAD.alt, slot: 'a', label: 'Đổi tướng' }]);
  }
  if (c.phase === 'over') {
    const title = c.win ? 'Thắng rồi' : 'Thua rồi';
    const keys: PadButton[] = c.next ? [{ i: PAD.go, slot: 'main', label: 'Đi tiếp' }, { i: PAD.alt, slot: 'a', label: 'Chơi lại' }] : [{ i: PAD.go, slot: 'main', label: 'Chơi lại' }];
    const end = c.end && { text: c.end.text, pic: pic(c.end.pic) }, wait = `Chờ chủ phòng ${c.next ? 'bấm đi tiếp' : 'bấm chơi lại'}`;
    // hai nút thì để cỡ thường: nút chính cỡ lớn đè lên nút kia
    return c.host ? play(keys, { ...(!c.next && { big: true as const }), who: { name: c.title ? `${c.name}: ${c.title}` : c.name, pic: pic(`face_${c.cls}_idle`) }, ...(end && { aside: end }) }) : end ? note(c.title ?? title, `${end.text}\n${wait}`, end.pic) : note(c.title ?? title, `${title}. ${wait}`, pic(`face_${c.cls}_idle`));
  }
  // tạm dừng giữ nguyên chỗ đứng của các nút như trong trận
  if (c.paused) {
    // mức camera đang chọn thì sáng, hai mức kia mờ
    const zooms = (['Gần', 'Vừa', 'Xa'] as const).map((label, z): PadButton => ({ i: [PAD.b, PAD.q, PAD.r][z], slot: (['b', 'c', 'd'] as const)[z], label, off: z !== (c.zoom ?? 1) }));
    return play([{ i: PAD.go, slot: 'main', label: 'Chơi tiếp' }, { i: PAD.alt, slot: 'a', label: 'Về sảnh' }, ...zooms], { stick: 'all' });
  }
  if (c.phase === 'draft') {
    const d = c.draft;
    if (!d || d.done) return note('Chờ mọi người');
    const card = (id: string, boon: string, desc?: string) => ({ id, label: BOONS[boon]?.name ?? boon, desc: desc ?? BOONS[boon]?.desc, pic: pic(`boon_${boon}`) });
    const list = d.list.map((id, i) => card(String(i), id));
    if (d.whisper) list.push(card('3', d.whisper.boon, `Lời thì thầm: cả nhóm mất ${d.whisper.cost} lửa hồn`));
    return list.length ? { v: 'choose', theme: t, title: 'Chọn phép', list } : note('Chờ mọi người');
  }
  const s = c.s, self = c.self;
  if (!s || !self) return note('Nhìn lên màn hình lớn');
  // trong tầng bố cục đứng yên: luôn đủ main a b c d, nút không dùng được thì mờ, chỉ đổi nhãn và hình
  const down = !!(s.st & PF.DOWN), ghost = !!(s.st & PF.GHOST), boxed = s.ho === 'coffin', hen = !down && !ghost && !!(s.st & PF.HEN);
  const mood: Mood = down ? 'down' : ghost ? 'ghost' : c.hurt ? 'hurt' : s.hp < s.mhp * 0.3 ? 'weak' : 'idle';
  // chạm chân dung: nhân vật tự chỉ chỗ mình trên màn hình lớn
  const who = { name: c.name, pic: pic(`face_${s.cls}_${mood}`), bar: s.hp / s.mhp, i: PAD.where };
  const def = CLASSES[s.cls].skills, haste = self.boons.includes('haste') ? 0.8 : 1;
  const skill = (i: number, slot: PadButton['slot'], k: 'a' | 'b' | 'q' | 'r'): PadButton => {
    const d = def[k], total = d.cd * (k === 'q' || k === 'r' ? haste : 1), left = self.cd[k] - c.now;
    return { i, slot, label: SHORT[s.cls][k], pic: pic(skillPic(s.cls, k, s.el)), aim: k === 'a' || ((k === 'q' || k === 'r') && d.range !== undefined), cd: total >= 1 ? { left: Math.max(0, left) * 1000, total: total * 1000 } : undefined };
  };
  const dashCd = MOVE.dashCd * (self.boons.includes('swift') ? 0.65 : 1);
  let keys: PadButton[] = [skill(PAD.main, 'main', 'a'), { i: PAD.dash, slot: 'a', label: 'Lướt', pic: pic('dash'), cd: { left: self.m.dashCd * 1000, total: dashCd * 1000 } }, skill(PAD.b, 'b', 'b'), skill(PAD.q, 'c', 'q'), skill(PAD.r, 'd', 'r')];
  const only = down ? null : boxed ? { label: 'Gõ nắp', pic: undefined } : ghost ? { label: 'Thổi', pic: pic(`face_${s.cls}_ghost`) } : s.carry ? { label: 'Ném', pic: pic(s.carry === 'lantern' ? 'soul_on' : `carry_${s.carry}`) } : undefined;
  // gà không có tay: chỉ còn nút lướt
  if (hen) keys = keys.map((b) => (b.i === PAD.dash ? b : { ...b, cd: undefined, off: true }));
  else if (only !== undefined || down) keys = keys.map((b) => (only && b.slot === 'main' ? { i: b.i, slot: b.slot, aim: b.aim, ...only } : { ...b, cd: undefined, off: true }));
  if (c.chop && !c.vote && !down && !hen && only === undefined) keys[0] = { ...keys[0], label: 'Đốn' };
  if (c.vote && only === undefined && !down && !hen) keys = keys.map((b) => (b.i === PAD.b ? { i: b.i, slot: b.slot, label: 'Cứu', note: FATE_TEXT.saved.short } : b.i === PAD.q ? { i: b.i, slot: b.slot, label: 'Giết', note: FATE_TEXT.slain.short } : b.i === PAD.dash ? b : { ...b, cd: undefined, off: true }));
  const act = down ? (s.up ? 'Đang được cứu' : c.lone ? 'Không còn ai cứu' : 'Chờ đồng đội cứu') : ghost || boxed ? null : hen ? self.m.hen! > SMOKE.hero.dur + 1 ? 'Đang hoá gà: chạy đi!' : `Đang hoá gà: còn ${Math.ceil(self.m.hen ?? 0)} giây` : s.carry ? 'Đặt xuống' : c.use;
  // số đếm ghi trong nhãn: vòng hồi chiêu của nút này sẽ đè lên chữ
  const wait = act === c.use ? c.wait : undefined;
  if (act) keys.push({ i: PAD.act, slot: 'act', label: wait ? `${act}: ${Math.max(1, Math.ceil(wait.left))}` : act, off: down || hen || !!wait });
  return play(keys, { who, stick: 'all', menu: PAD.menu, grid: c.grid });
}

/** ai rung kiểu gì sau một sự kiện. Chiêu hồi xong thì điện thoại tự rung. */
export function buzzOf(e: GameEvent): { id: number; kind: 'hit' | 'heavy' | 'ready' } | null {
  if (e.k === 'hurt' && e.dmg > 0) return { id: e.id, kind: e.dmg >= 25 ? 'heavy' : 'hit' };
  if (e.k === 'down') return { id: e.id, kind: 'heavy' };
  if (e.k === 'up' && e.by !== e.id) return { id: e.id, kind: 'ready' };
  return null;
}
