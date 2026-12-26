// Quyết định độ phân giải động và mức đồ hoạ từ nhịp khung hình. Thuần, không đụng three hay DOM: `pipeline.ts` đưa số đo vào.
// Khung hình chậm chưa chắc do GPU: iPhone tiết kiệm pin khoá 30 khung/giây, máy yếu có thể nghẽn ở CPU. Nên phải thử:
// vẽ ở độ phân giải thấp nhất rồi ở độ phân giải đủ, hai lần nhanh như nhau thì hạ hình không giúp gì và trả lại hình đẹp.

/** nhịp nhắm tới (ms) khi chưa biết máy bị giới hạn */
const TARGET = 1000 / 60;
/** so với nhịp chuẩn: chậm hơn chừng này thì hạ, nhanh hơn thì tăng lại (52 và 57,5 khung/giây khi chuẩn là 60) */
const SLOW = 1.15, FAST = 1.042;
/** hạ độ phân giải mà thời gian khung hình còn dưới mức này so với trước thì mới tính là có ích */
const GAIN = 0.9;
/** nhịp giới hạn chậm nhất chấp nhận được: 30 khung/giây, dư chút sai số */
const CAP_MAX = 36;
/** khung dài hơn chừng này là khựng một nhịp (nạp, đổi cảnh, tab ẩn) nên bỏ qua. Dồn quá `HITCH_RUN` khung thì là quá tải thật; mỗi khung thường trừ bớt `HITCH_FADE` */
const HITCH = 90, HITCH_RUN = 4, HITCH_FADE = 0.1;
/** thử một độ phân giải: bỏ qua lúc đầu cho hàng đợi GPU trôi hết, rồi đo (giây, số khung) */
const SETTLE = 0.35, PROBE_T = 1, PROBE_N = 24;

export interface GovernorOptions<Q extends string> {
  /** độ phân giải thấp nhất, tỉ lệ theo cạnh */ minScale: number;
  /** giây đầu không đổi gì */ hold: number;
  /** các mức được tự chuyển qua lại, từ nhẹ tới nặng */ levels: readonly Q[];
  level: Q;
}
/** Nhịp của các khung gần nhất. */
class Ring {
  size = 0; private ms: Float32Array; private work: Float32Array; private at = 0;
  constructor(n: number) { this.ms = new Float32Array(n); this.work = new Float32Array(n); }
  push(ms: number, work: number): void { this.ms[this.at] = ms; this.work[this.at] = work; this.at = (this.at + 1) % this.ms.length; this.size = Math.min(this.ms.length, this.size + 1); }
  clear(): void { this.at = this.size = 0; }
  /** phần khung thoả `ok`, 0..1 */
  share(ok: (ms: number) => boolean): number { let n = 0; for (let i = 0; i < this.size; i++) if (ok(this.ms[i])) n++; return n / this.size; }
  pace(): Pace {
    let sum = 0, work = 0;
    for (let i = 0; i < this.size; i++) { sum += this.ms[i]; work += this.work[i]; }
    const mean = sum / this.size;
    return { mean, even: this.share((v) => Math.abs(v - mean) < mean * 0.12), work: work / this.size };
  }
}
interface Pace { mean: number; /** phần khung bám sát nhịp trung bình, 0..1 */ even: number; work: number }

export class Governor<Q extends string> {
  /** tỉ lệ độ phân giải đang dùng */ scale = 1;
  /** nhịp khung hình đang lấy làm chuẩn (ms) */ base = TARGET;
  /** nhịp chuẩn là giới hạn của máy, không phải do quá tải */ capped = false;
  /** chậm mà hạ độ phân giải không giúp gì (nghẽn CPU, hình học): chỉ còn cách hạ mức */ stuck = false;
  private o: GovernorOptions<Q>; private level: Q;
  private avg = TARGET; private hold: number; private long = 0;
  /** nhịp lúc bắt đầu hạ, và đã chắc là GPU quá tải khi ở độ phân giải thấp nhất */
  private from = 0; private sure = false;
  private probe: { full: boolean; from: number; back: number; low: number; t: number } | null = null;
  /** giây còn lại trước khi được nghi là máy khoá nhịp lần nữa; nghi sai thì lần sau chờ gấp đôi */
  private wait = 0; private waitNext = 60;
  /** `last`: vài khung vừa qua, để thử độ phân giải. `few`: vài giây, để đề nghị mức; bỏ `warm` khung đầu cho máy ổn định */
  private last = new Ring(48); private few = new Ring(300); private warm = 90; private calm = 0;
  /** mức cao nhất còn được đề nghị: mức từng không kham nổi thì thôi, khỏi dao động */
  private ceiling: number;

  constructor(o: GovernorOptions<Q>) { this.o = o; this.level = o.level; this.hold = o.hold; this.ceiling = o.levels.length - 1; }

  /** Đổi mức hay dựng lại hậu kỳ: đo lại từ đầu. Giới hạn của máy thì vẫn còn đó. */
  setLevel(q: Q): void {
    this.level = q; this.scale = 1; this.probe = null; this.sure = false;
    if (this.stuck) { this.stuck = false; this.base = TARGET; }
    this.avg = this.base; this.hold = Math.max(this.hold, 1.5); this.restart();
  }
  /** Bỏ các khung đã đo, chờ máy ổn định rồi mới đo tiếp. */
  restart(): void { this.few.clear(); this.last.clear(); this.warm = 90; this.calm = 0; }

  /** Một khung hình đã qua: `ms` từ khung trước, `work` phần CPU dành cho lệnh vẽ. Trả true khi `scale` đổi. */
  frame(ms: number, work: number): boolean {
    this.long = ms > HITCH ? this.long + 1 : Math.max(0, this.long - HITCH_FADE);
    if (ms > HITCH) {
      if (this.long <= HITCH_RUN) { this.warm = Math.max(this.warm, 45); return false; }
      this.long = Math.min(this.long, HITCH_RUN * 2); ms = Math.min(ms, 250);
    }
    this.last.push(ms, work);
    if (this.warm > 0) this.warm--; else this.few.push(ms, work);
    const s = ms / 1000, was = this.scale;
    this.avg += (ms - this.avg) * (1 - Math.exp(-ms / 550)); this.hold -= s; this.wait -= s;
    if (this.probe) this.measure(s); else if (this.hold <= 0) this.decide();
    return this.scale !== was;
  }

  private decide(): void {
    const { minScale } = this.o;
    // nhanh hơn hẳn nhịp chuẩn: máy hết bị giới hạn
    if (this.base > TARGET && this.avg < this.base * 0.85) { this.free(); return; }
    if (this.avg > this.base * SLOW) {
      if (this.last.size < PROBE_N) return;
      const p = this.last.pace();
      if (this.wait <= 0 && this.isCap(p)) { this.start(p.mean, this.scale === minScale); return; }
      if (this.scale > minScale) {
        if (this.scale === 1) this.from = this.avg;
        this.scale = Math.max(minScale, this.scale * 0.88); this.hold = this.scale === minScale ? 2.5 : 1.5;
      } else if (!this.sure) {
        if (this.avg < this.from * GAIN) this.settle(); else this.start(this.avg, true);
      }
    } else if (this.avg < this.base * FAST && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.06); this.hold = 6; this.sure = false; }
  }
  private free(): void { this.base = TARGET; this.avg = Math.min(this.avg, TARGET * 1.1); this.last.clear(); this.capped = this.stuck = false; }
  /** Chắc chắn GPU quá tải: ở lại độ phân giải thấp nhất, đo lại để xét hạ mức. */
  private settle(): void { this.sure = true; this.few.clear(); }

  /** Bắt đầu thử. `atLow`: đang ở độ phân giải thấp nhất sẵn rồi, chỉ cần so với độ phân giải đủ. */
  private start(from: number, atLow: boolean): void {
    this.probe = { full: atLow, from, back: this.scale, low: atLow ? from : 0, t: -SETTLE };
    this.scale = atLow ? 1 : this.o.minScale;
  }
  private measure(s: number): void {
    const p = this.probe!;
    p.t += s;
    if (p.t < 0) { this.last.clear(); return; }
    if (this.last.size < PROBE_N || p.t < PROBE_T) return;
    const now = this.last.pace();
    if (!p.full) {
      if (now.mean >= p.from * GAIN) { p.full = true; p.low = now.mean; p.t = -SETTLE; this.scale = 1; return; }
      this.descend(p.from, p.back); return;
    }
    this.probe = null; this.avg = now.mean; this.hold = 1.5;
    if (p.low < now.mean * GAIN) {
      if (p.back > this.o.minScale) this.descend(now.mean, p.back);
      else { this.scale = this.o.minScale; this.avg = p.low; this.wait = this.waitNext; this.waitNext *= 2; this.settle(); }
      return;
    }
    this.few.clear(); this.sure = false;
    if (now.mean <= TARGET * SLOW) { this.free(); return; }
    this.base = now.mean; this.capped = this.isCap(now); this.stuck = !this.capped;
  }
  /** Thử thấy nhanh lên: đúng là GPU, quay về hạ dần từng nấc. */
  private descend(from: number, back: number): void {
    this.probe = null; this.wait = this.waitNext; this.waitNext *= 2; this.from = from;
    this.scale = Math.max(this.o.minScale, back * 0.88); this.avg = this.base * 1.1; this.hold = 1.5;
  }

  /** Nhịp đều tăm tắp mà CPU rảnh thì giống bị khoá nhịp; quá tải thường lúc nhanh lúc chậm. */
  private isCap(p: Pace): boolean { return p.mean <= CAP_MAX && p.even >= 0.8 && p.work < p.mean * 0.35; }
  /** Mức nên chuyển sang theo vài giây gần nhất, null = giữ nguyên. Gọi đều đặn, khoảng 2 giây một lần. */
  suggest(): Q | null {
    const { levels, minScale } = this.o, at = levels.indexOf(this.level), n = this.few.size;
    // đủ 200 khung, hoặc 5 giây với máy quá chậm
    if (at < 0 || this.probe || n < 20) return null;
    const p = this.few.pace();
    if (n < 200 && p.mean * n < 5000) return null;
    if (at > 0 && ((this.stuck && p.mean > TARGET * 1.2) || (this.sure && this.scale === minScale && p.mean > this.base * 1.2))) {
      this.ceiling = at - 1; this.restart(); return levels[at - 1];
    }
    // lên mức: đủ độ phân giải, hầu như không khung trễ và CPU còn nhiều chỗ, liên tục vài lần đo.
    // Máy bị khoá nhịp thì không đo được GPU còn dư bao nhiêu nên không lên.
    const spare = !this.capped && !this.stuck && this.scale === 1 && this.few.share((ms) => ms > 18.5) < 0.02 && p.work < 5 && at < this.ceiling;
    this.calm = spare ? this.calm + 1 : 0;
    if (this.calm < 8) return null;
    this.restart(); return levels[at + 1];
  }
}
