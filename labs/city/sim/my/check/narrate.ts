// Câu kể: mọi sự kiện trong sổ đều kể được, không chỗ trống, không mã lọt ra ngoài; chuyện có mùa thì đúng mùa; chuyện có trẻ dưới 16 bị đánh hay qua đời không bao giờ lên bảng; chuyện yêu, cưới, có con chỉ của người đủ 18; câu đã nói nghề thì không gắn nghề vào tên nữa.
// node check/narrate.ts [seed] [năm] [thời kỳ]. In 30 câu lấy ngẫu nhiên: thêm `ba-muoi`.
import BOOK from '../core/cau-ke.json' with { type: 'json' };
import { hidden, Board } from '../core/board.ts';
import { CATALOG } from '../core/catalog.ts';
import { KINDS } from '../core/kinds.ts';
import { Narrator } from '../core/narrate.ts';
import { run } from '../core/sim.ts';
import { Teller } from '../core/tell.ts';
import { DAY, YEAR } from '../core/types.ts';
import { COURT, eraOf, season } from '../core/world.ts';
import { roleFor } from '../era/era.ts';
import { town } from './setup.ts';
/** chuyện yêu, cưới, có con: vai nào phải đủ tuổi */
const LOVE: Record<string, number[]> = { 'phai-long': [0, 1], 'lam-mai': [1, 2], date: [0, 1], refuse: [0, 1], split: [0, 1], propose: [0, 1], wed: [0, 1], affair: [0, 1], preg: [0, 1], 'hai-nha-gap': [0, 1] };
const [seed = '1', years = '8', era = 'modern'] = process.argv.slice(2), w = town(+seed, 600, era), B = new Board(), bad: string[] = [], say = (s: string) => { if (bad.length < 12) bad.push(s); }, row = new Map(CATALOG.map((r) => [r.id, r])); let shown = 0, young = 0;
for (let q = 0; q < +years * 4; q++) { const t = q * 3 * DAY; run(w, t + 3 * DAY); for (const x of B.best(w, t, t + 3 * DAY, 10)) { shown++; if (hidden(w, x.id)) say(`lên bảng dù phải chặn: ${x.id}`); } }
/** Câu có lý do là trạng thái của một người (say, mệt, túng) thì chủ ngữ phải là người. Bỏ mốc giờ và chính cụm lý do rồi nhìn chữ đầu câu */
const STATE = Object.values(BOOK.vi).flatMap((r) => (r.c === 'n' ? r.v : [])), SOUL = /^(?:sau khi [^,]+, )?(?:cũng vì chuyện ấy, )?(?:anh|chị|ông|bà|bé|cô|cậu|em|cháu|bố|mẹ|con|vợ|chồng|một (?:người|đứa)|người|nhà (?:anh|chị|ông|bà|bé|cô|cậu)|cả nhà)(?=\s)/i;
const thing = (s: string): boolean => { let x = s.replace(/^(?:Mùa \S+ năm \d+|[^,]+ trước ngày mở sổ), /, ''); const had = STATE.find((v) => new RegExp(`(?:^|\\s)${v}(?=[\\s,.]|$)`, 'i').test(x)); if (!had) return false; x = x.replace(new RegExp(`^${had}, `, 'i'), ''); return !SOUL.test(x); };
for (const p of w.people) for (const k of p.kids) if (w.people[k].born - p.born < COURT * YEAR) say(`${p.id} có con ${k} khi chưa đủ ${COURT} tuổi`);
for (const e of w.log) if (e.k === 'met' && e.t < 0 && e.who.some((i) => e.t - w.people[i].born < COURT * YEAR - DAY)) say(`lịch sử tóm tắt: gặp nhau khi chưa đủ tuổi ${e.id}`);
/** Thời 1700 chưa có những thứ này; "đội" viết hai lần là lỗi ở mọi thời */
const TWICE = /đội (?:\S+ )?đội |một đội (?:tốp|tổ|xe|người|cáng)/i, LATER = /bệnh viện|nghỉ hưu|về hưu|lương hưu|viện phí|hoá đơn|cứu hộ|cấp cứu|xe cứu|cứu thương|xe hơi|điện thoại|gọi điện/i, off = (s: string): string => (TWICE.test(s) ? 'đội lặp' : era === 'medieval' && LATER.test(s) ? 'chữ sai thời' : '');
const SHORT = (BOOK as unknown as { ngan: Record<string, { v: Record<string, string[]> }[]> }).ngan, units = Object.values(eraOf(w).rescue).map((r) => r.unit);
const N = new Narrator(w), T = new Teller(w), used = new Set<string>();
for (const e of w.log) { used.add(e.k); const one = N.story(e.id, 1).text, all = N.story(e.id).text, why = T.line(e); for (const s of [one, all, why]) if (off(s)) say(`${off(s)}, ${e.k}: ${s}`); for (const s of [one, all, why]) if (/[{}]|undefined|NaN|\bnull\b|\[object|(?:^|\s)[a-z]+-[a-z]+(?:-[a-z]+)*(?=[\s,.])/.test(s) || !s || s.length < 6) say(`${e.k}: ${s}`); if (/rồi (?:và|với) /.test(all)) say(`ghép vế hỏng: ${all}`);
  if (thing(one)) say(`trạng thái của người gán cho vật: ${one}`); if (/^(?:căn |nếp |nhà số|lửa|xưởng|quán|hãng)[^(]*\((?:đang say|thiếu ngủ|đầu óc rối bời|căng thẳng|nghiện)/.test(why)) say(`bảng Vì sao gán trạng thái của người cho vật: ${why}`);
  if (e.k === 'hire') for (const x of `${one} ${all}`.split(/[.]\s/)) { const j = roleFor(eraOf(w), e.n, w.people[e.who[0]].sex), y = x.replace(w.places[e.at].name, ''); if (y.includes(`làm ${j} `) && y.split(j).length > 2) say(`nói nghề hai lần: ${x}`); if (!w.people[e.who[0]].sex && /làm bà /.test(y)) say(`đàn ông làm nghề của bà: ${x}`); }
  const r = row.get(e.k); if (r?.mua && !r.mua.includes(season(e.t))) say(`${e.k} trái mùa`); if (e.k === 'die' && e.x < 16) { young++; if (!hidden(w, e.id)) say(`trẻ qua đời mà không chặn: ${e.id}`); }
  const pair = LOVE[e.k]; if (pair && pair.some((i) => e.who[i] >= 0 && e.t - w.people[e.who[i]].born < COURT * YEAR)) say(`${e.k} có người chưa đủ ${COURT} tuổi: ${e.id}`); }
for (const k of used) for (const b of SHORT[k] ?? []) for (const s of Object.values(b.v).flat()) for (const u of s.includes('{u}') ? units : ['']) { const x = s.replace('{u}', u); if (off(x)) say(`câu ngắn ${off(x)}, ${k}: ${x}`); }
console.log(`${bad.length ? 'HỎNG' : 'ĐẠT'}: seed ${seed} ${era}, ${w.log.length} sự kiện, ${used.size}/${Object.keys(KINDS).length} loại đã gặp, ${shown} chuyện lên bảng, ${young} lần trẻ qua đời đều bị chặn`); for (const b of bad) console.log('  ' + b); process.exit(bad.length ? 1 : 0);
