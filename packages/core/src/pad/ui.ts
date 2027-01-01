// Màn hình mô tả tay cầm bằng dữ liệu; điện thoại vẽ theo. Thuần: không DOM.

/** một ô trong tấm ảnh lưới ô vuông; src là đường dẫn cùng site, bắt đầu bằng '/' */
export interface PadPic { src: string; cols: number; rows: number; i: number }
export interface PadTheme { bg: string; zone: string; well: string; /** màu riêng của người chơi, trùng màu trên màn hình lớn */ me: string }
export interface PadButton {
  /** số nút trong gói, 0..11 */ i: number;
  /** main: nút lớn · a b c d: bốn nút quanh ngón cái, a gần nhất · act: nút dài phía trên, chỉ khai khi có việc để làm */ slot: 'main' | 'a' | 'b' | 'c' | 'd' | 'act';
  label: string; pic?: PadPic;
  /** dòng nhỏ ở mép dưới nút, nói bấm thì được gì (tối đa 20 chữ) */ note?: string;
  /** kéo trên nút để ngắm */ aim?: boolean;
  /** đang hồi: ms còn lại và tổng; điện thoại tự đếm */ cd?: { left: number; total: number };
  /** không dùng được lúc này: mờ, vẫn bấm được */ off?: boolean;
  /** vòng đo quanh nút main, 0..1; từ `warn` trở lên là vùng nguy hiểm */ gauge?: { v: number; warn: number };
}
export interface PadCard { id: string; label: string; desc?: string; pic?: PadPic; off?: boolean }
export interface PadGrid { cols: number; rows: number; on: number[]; turn: number }
export type PadUi =
  | { v: 'play'; theme: PadTheme; who?: { name: string; pic?: PadPic; /** thanh máu 0..1 */ bar?: number; /** chạm được: số nút */ i?: number }; /** all: mọi hướng · side: chỉ trái, phải, xuống (hiện mũi tên) · thiếu: không có cần */ stick?: 'all' | 'side'; buttons: PadButton[]; /** số nút của nút tạm dừng ở góc */ menu?: number; /** cả trang chỉ có một nút lớn: phóng to, đưa ra giữa nửa phải (vẫn hiện nút khác nếu khai) */ big?: true;
      /** lời đọc thêm ở nửa trái khi không có cần */ aside?: { text: string; pic?: PadPic };
      /** lưới nhỏ chỉ người này thấy, vẽ giữa hai vùng tay. on: ô sáng (hàng * cols + cột); turn: độ xoay theo chiều kim đồng hồ cho cùng hướng với màn hình lớn */ grid?: PadGrid }
  | { v: 'choose'; theme: PadTheme; title: string; /** 1..12 thẻ */ list: PadCard[]; /** id đang chọn */ picked?: string }
  | { v: 'note'; theme: PadTheme; title: string; text?: string; pic?: PadPic };

const SLOTS = ['main', 'a', 'b', 'c', 'd', 'act'];
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, a: number, b: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? [...v].slice(0, max).join('') : '');
const slot = (v: unknown): number | null => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 12 ? (v as number) : null);

function pic(v: unknown): PadPic | undefined {
  // chỉ đường dẫn cùng site: '//' và '\' là địa chỉ máy khác
  if (!isObj(v) || typeof v.src !== 'string' || v.src.length > 200 || v.src[0] !== '/' || v.src[1] === '/' || /[\\\s]/.test(v.src)) return;
  const cols = Math.round(num(v.cols, 1, 64) ?? 1), rows = Math.round(num(v.rows, 1, 64) ?? 1);
  return { src: v.src, cols, rows, i: Math.round(num(v.i, 0, cols * rows - 1) ?? 0) };
}
function theme(v: unknown): PadTheme | null {
  if (!isObj(v)) return null;
  const c = [v.bg, v.zone, v.well, v.me];
  if (!c.every((x) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x))) return null;
  const [bg, zone, well, me] = c as string[];
  return { bg, zone, well, me };
}
function button(v: unknown): PadButton | null {
  if (!isObj(v)) return null;
  const i = slot(v.i), label = str(v.label, 24);
  if (i === null || !SLOTS.includes(v.slot as string) || !label) return null;
  const b: PadButton = { i, slot: v.slot as PadButton['slot'], label };
  const p = pic(v.pic); if (p) b.pic = p;
  const note = str(v.note, 20); if (note) b.note = note;
  if (v.aim === true) b.aim = true;
  if (v.off === true) b.off = true;
  if (isObj(v.cd)) {
    const total = num(v.cd.total, 0, 600_000), left = num(v.cd.left, 0, total ?? 0);
    if (total && left !== null) b.cd = { left, total };
  }
  if (isObj(v.gauge)) {
    const g = num(v.gauge.v, 0, 1), warn = num(v.gauge.warn, 0, 1);
    if (g !== null && warn !== null) b.gauge = { v: g, warn };
  }
  return b;
}

/** kiểm dữ liệu nhận được; hỏng thì null */
export function parseUi(v: unknown): PadUi | null {
  if (!isObj(v)) return null;
  const t = theme(v.theme);
  if (!t) return null;
  const title = str(v.title, 40);
  if (v.v === 'note') {
    if (!title) return null;
    const out: PadUi = { v: 'note', theme: t, title }, text = str(v.text, 120), p = pic(v.pic);
    if (text) out.text = text;
    if (p) out.pic = p;
    return out;
  }
  if (v.v === 'choose') {
    const list: PadCard[] = [];
    for (const c of Array.isArray(v.list) ? v.list : []) {
      if (!isObj(c) || list.length >= 12) continue;
      const id = str(c.id, 32), label = str(c.label, 24);
      if (!id || !label || list.some((x) => x.id === id)) continue;
      const card: PadCard = { id, label }, desc = str(c.desc, 60), p = pic(c.pic);
      if (desc) card.desc = desc;
      if (p) card.pic = p;
      if (c.off === true) card.off = true;
      list.push(card);
    }
    if (!title || !list.length) return null;
    const picked = str(v.picked, 32);
    return { v: 'choose', theme: t, title, list, ...(picked && { picked }) };
  }
  if (v.v !== 'play' || !Array.isArray(v.buttons)) return null;
  const buttons: PadButton[] = [];
  for (const x of v.buttons) {
    const b = button(x);
    if (b && !buttons.some((o) => o.i === b.i || o.slot === b.slot)) buttons.push(b);
  }
  const out: PadUi = { v: 'play', theme: t, buttons };
  if (isObj(v.who)) {
    const who: NonNullable<typeof out.who> = { name: str(v.who.name, 32) }, p = pic(v.who.pic), bar = num(v.who.bar, 0, 1);
    if (p) who.pic = p;
    if (bar !== null) who.bar = bar;
    const i = slot(v.who.i);
    if (i !== null && !buttons.some((b) => b.i === i) && v.menu !== i) who.i = i;
    out.who = who;
  }
  if (v.stick === 'all' || v.stick === 'side') out.stick = v.stick;
  if (v.big === true) out.big = true;
  if (isObj(v.aside)) {
    const text = str(v.aside.text, 120), p = pic(v.aside.pic);
    if (text) out.aside = { text, ...(p && { pic: p }) };
  }
  if (isObj(v.grid) && Array.isArray(v.grid.on)) {
    const cols = Math.round(num(v.grid.cols, 0, 16) ?? 0), rows = Math.round(num(v.grid.rows, 0, 16) ?? 0), turn = Math.round(num(v.grid.turn, -360, 360) ?? 0);
    if (cols && rows) out.grid = { cols, rows, turn, on: v.grid.on.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < cols * rows) };
  }
  const menu = slot(v.menu);
  if (menu !== null && !buttons.some((b) => b.i === menu)) out.menu = menu;
  return out;
}

/** ms: nhịp tối đa đường thẳng và dự phòng; lệch mốc hết hồi dưới mức này coi như cũ */
const DIRECT = 1000 / 15, RELAY = 250, DRIFT = 150;
const cent = (v: number) => Math.round(v * 100) / 100;

/** Quyết định khi nào màn hình gửi mô tả xuống một điện thoại. Giờ tính bằng ms. */
export class UiGate {
  private next: PadUi | null = null; private at = 0;
  /** bản đã gửi: phần so bằng chữ và mốc hết hồi từng nút */ private sent: { key: string; ends: number[] } | null = null;
  private last = -Infinity;

  /** bản mới nhất game muốn hiện; game sửa object của nó sau đó cũng không sao */
  set(ui: PadUi, now: number): void {
    const v = parseUi(ui);
    if (!v) return;
    if (v.v === 'play') {
      if (v.who?.bar !== undefined) v.who.bar = cent(v.who.bar);
      for (const b of v.buttons) if (b.gauge) b.gauge.v = cent(b.gauge.v);
    }
    this.next = v; this.at = now;
  }
  /** điện thoại vừa nối, tải lại hay đổi đường: gửi lại bản đầy đủ ngay */
  resend(): void { this.sent = null; this.last = -Infinity; }
  /** bản cần gửi lúc này, không thì null (chưa đổi hoặc chưa tới nhịp: gọi lại sau) */
  take(now: number, direct: boolean): PadUi | null {
    const ui = this.next;
    if (!ui || now - this.last < (direct ? DIRECT : RELAY)) return null;
    const cds = ui.v === 'play' ? ui.buttons.map((b) => (b.cd ? Math.max(0, b.cd.left - (now - this.at)) : 0)) : [];
    const key = JSON.stringify(ui, (k, v: unknown) => (k === 'left' ? undefined : v));
    if (this.sent?.key === key && cds.every((left, i) => Math.abs(Math.max(0, this.sent!.ends[i] - now) - left) < DRIFT)) return null;
    this.sent = { key, ends: cds.map((left) => now + left) };
    this.last = now;
    return ui.v === 'play' ? { ...ui, buttons: ui.buttons.map((b, i) => (b.cd ? { ...b, cd: { left: Math.round(cds[i]), total: b.cd.total } } : b)) } : ui;
  }
}
