// Máy quay tự tìm chuyện. Chỉ quyết định quay gì và bao lâu; bay tới đâu là việc của trang và eye.ts. Sáu luật ở world/viewer.md:
// 1 điểm của lõi, ưu tiên người đang theo rồi chuyện nối với cảnh vừa xem; 2 mỗi cảnh ít nhất 12 giây, chuyện lớn ở tới khi ngã ngũ; 3 không lặp một kiểu trong 4 cảnh;
// 4 cứ 3 cảnh gần thì 1 cảnh cả thành phố; 5 không tự tới chuyện buồn, án mạng, trẻ em bị hại; 6 giảm chuyển động thì mờ dần (trang lo).
// Luật thứ bảy: hình phải khớp lời. Trang chỉ đưa vào đây cảnh đang có thật, và mỗi khung trả lời cảnh đang quay còn đúng không (`fit`); hết đúng thì đi cảnh khác ngay.

/** một cảnh gần có thể quay. `story`: vụ đang mở hay chuyện vừa xong, có trong sổ của lõi (`ev`); `life`: cảnh đời thường đang có thật; `person`: theo một người */
export interface Cand { key: string; type: 'story' | 'life' | 'person'; ev: number; kind: string; w: number; who: number[]; by: number[]; open: boolean; /** nơi quay, '' là ngoài đường: cùng một nơi không quá một lần trong 8 cảnh */ spot: string; /** vụ đang mở: tình hình lúc này. Đã quay rồi mà tình hình chưa đổi thì chưa quay lại */ state?: string; /** người trong khung đang mang chuyện nặng nhất, và chuyện ấy */ star?: { id: number; ev: number } }
export type Shot = { k: 'city' } | { k: 'near'; cand: Cand };
/** cảnh đang quay: còn diễn ra, đã ngã ngũ, hay không còn đúng nữa */ export type Fit = 'live' | 'done' | 'gone';
export const MIN = 12, /** chuyện lớn kéo dài mãi thì cũng phải đi */ MAX = 60, /** quay lâu thì đổi góc cho đỡ tĩnh */ TURN = 16, CITY = 8, /** không lặp kiểu trong chừng này cảnh */ RECENT = 4, /** không về lại một nơi trong chừng này cảnh */ SPOTS = 8, CLOSE = 3, /** ở gần lâu chừng này giây thì cũng lùi ra */ LONG = 50;
/** kiểu chuyện gộp lại theo mắt người xem: hai đám cháy, hay lời cầu hôn rồi đám cưới, là cùng một kiểu */
const GROUP: Record<string, string> = { spread: 'fire', out: 'fire', ruin: 'fire', wed: 'love', propose: 'love', date: 'love', crush: 'love', together: 'love', makeup: 'love', 'phai-long': 'love', hẹn: 'love', split: 'breakup', divorce: 'breakup', refuse: 'breakup', exposed: 'breakup', affair: 'breakup', hire: 'job', quit: 'job', fired: 'job', laid: 'job', promo: 'job', làm: 'làm', born: 'baby', preg: 'baby', adopt: 'baby', quarrel: 'fight', brawl: 'fight', foe: 'fight', ill: 'sick', admit: 'sick', heal: 'sick', collapse: 'sick', arrest: 'law', jailed: 'law', theft: 'law', freed: 'law', feast: 'hội', party: 'hội', gather: 'hội', 'com-ca-ngo': 'hội', strike: 'đình công', grad: 'học', teach: 'học' };
export const groupOf = (k: string): string => GROUP[k] ?? k;

export function createDirector(follows: () => readonly number[]) {
  /** kiểu của mấy cảnh gần nhất; cảnh cả thành phố là '' */ const recent: string[] = [], spots: string[] = [], /** quay cảnh này lần cuối là cảnh thứ mấy */ told = new Map<string, number>(), /** tình hình của vụ lúc máy quay rời đi */ left = new Map<string, string>(); let shot: Shot | null = null, age = 0, near = 0, spent = 0, turn = 0, last: Cand | null = null, count = 0, stay = 0;
  /** vụ đang mở, chưa quay hoặc có diễn biến mới từ lần quay trước */ const fresh = (c: Cand): boolean => c.type === 'story' && c.open && left.get(c.key) !== c.state;
  const score = (c: Cand): number => {
    let s = c.w + (c.type === 'story' ? (fresh(c) ? 60 : 35) : 0); if (c.who.some((i) => follows().includes(i))) s += c.type === 'story' ? 60 : 14;
    if (last && ((c.ev >= 0 && (c.by.includes(last.ev) || last.by.includes(c.ev))) || c.who.slice(0, 4).some((i) => last!.who.slice(0, 4).includes(i)))) s += c.type === 'story' ? 18 : 6; const g = recent.lastIndexOf(groupOf(c.kind)); if (g >= 0 && c.type !== 'story') s -= Math.max(0, 27 - (recent.length - g) * 2.5); /* kiểu này vừa xem chưa lâu: nhường kiểu khác */ const t = told.get(c.key); if (t !== undefined) s -= fresh(c) ? 30 : Math.max(0, 90 - (count - t) * 5); return s;
  };
  const choose = (cands: Cand[], /** đã ngắm thành phố thêm một lượt mà vẫn chưa có gì mới: cảnh xem rồi cũng nhận */ any: boolean): Shot => {
    if (near >= CLOSE || spent > LONG) return { k: 'city' }; let best: Cand | null = null, top = any ? -1e9 : 0; const seen = recent.slice(-(RECENT - 1)); const been = spots.slice(-(SPOTS - 1)); for (const c of cands) { if (seen.includes(groupOf(c.kind)) || (c.spot && !fresh(c) && been.includes(c.spot))) continue; const s = score(c); if (s > top) { top = s; best = c; } } return best ? { k: 'near', cand: best } : { k: 'city' };
  };
  return {
    get shot() { return shot; }, get age() { return age; }, recent,
    /** bắt đầu quay lại từ đầu, `wide`: cảnh mở màn lấy cả thành phố trước */ start(wide: boolean): void { shot = null; age = spent = 0; near = wide ? CLOSE : 0; },
    stop(): void { shot = null; },
    /** mỗi khung. Trả về cảnh mới khi tới lúc đổi, `'turn'` khi nên đổi góc, hoặc null */
    step(dt: number, cands: () => Cand[], arrived: boolean, fit: (c: Cand) => Fit): Shot | 'turn' | null {
      if (shot && arrived) { age += dt; turn += dt; }
      if (shot?.k === 'city') { if (age < CITY) return null; } else if (shot) {
        const c = shot.cand, f = fit(c); if (f !== 'gone') { if (age < MIN) return null; if (c.open && age < MAX) { if (f === 'live') { if (turn > TURN) { turn = 0; return 'turn'; } return null; } /* vừa ngã ngũ: nán lại vài giây cho thấy kết cục */ shot = { k: 'near', cand: { ...c, open: false } }; age = MIN - 4; return null; } }
      }
      const list = cands(); if (shot?.k === 'near') { spent += age; const key = shot.cand.key, me = list.find((c) => c.key === key); if (me?.state !== undefined) left.set(key, me.state); } const next = choose(list, stay > 0); if (shot?.k === 'city' && next.k === 'city') { age = near = spent = 0; stay++; recent.push(''); spots.push(''); return null; } // chưa có gì hay thì ở lại nhìn thành phố, tính như thêm một cảnh
      stay = 0;
      shot = next; age = turn = 0; count++; if (next.k === 'city') { near = spent = 0; recent.push(''); spots.push(''); } else { near++; recent.push(groupOf(next.cand.kind)); spots.push(next.cand.spot); told.set(next.cand.key, count); last = next.cand; } if (recent.length > 12) recent.shift(); if (spots.length > 12) spots.shift(); return next;
    },
  };
}
export type Director = ReturnType<typeof createDirector>;
