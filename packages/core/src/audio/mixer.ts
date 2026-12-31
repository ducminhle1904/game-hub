// Bàn trộn chung: hiệu ứng và nhạc -> bịt tai -> nén -> chặn đỉnh, nên nhiều vụ nổ chồng nhau vẫn không vỡ tiếng.
// Nhạc đi qua một nấc riêng để lùi xuống nhường chỗ cho cú lớn: tai nghe cú đó to hơn mà không phải vặn to lên.
import { softLimit } from './limit.ts';

/** Nhạc lùi: hạ một nấc âm lượng rồi trả lại 1. Game có bàn trộn riêng thì dùng thẳng lớp này trên nấc nhạc của mình. */
export class Duck {
  private to = 1; private until = 0; private c: BaseAudioContext; private g: AudioParam;
  constructor(c: BaseAudioContext, g: AudioParam) { this.c = c; this.g = g; }
  /** Còn `to` (0..1), giữ `sec` giây rồi dâng lại. Cú nhỏ tới giữa cú lớn không kéo nhạc lên. */
  hit(to: number, sec: number): void {
    const t = this.c.currentTime, { g } = this, busy = t < this.until;
    if (busy && to >= this.to && t + sec <= this.until) return;
    this.to = busy ? Math.min(this.to, to) : to; this.until = busy ? Math.max(this.until, t + sec) : t + sec;
    g.cancelScheduledValues(t); g.setTargetAtTime(this.to, t, 0.02); g.setTargetAtTime(1, this.until, 0.35);
  }
}

export class Mixer {
  readonly master: GainNode; readonly sfx: GainNode; readonly music: GainNode;
  private c: BaseAudioContext; private dip: Duck; private ears: BiquadFilterNode;
  constructor(c: BaseAudioContext) {
    this.c = c;
    this.master = c.createGain(); this.sfx = c.createGain(); this.music = c.createGain();
    const low = c.createGain(), ears = this.ears = c.createBiquadFilter(), comp = c.createDynamicsCompressor(), half = c.createGain(), shaper = c.createWaveShaper();
    ears.type = 'lowpass'; ears.frequency.value = 20000;
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    // bộ nén tự bù âm lượng nên vẫn vượt 1: chặn thêm. WaveShaper chỉ nhận [-1, 1] nên hạ nửa trước rồi đường cong nhân lại
    half.gain.value = 0.5; shaper.curve = Float32Array.from({ length: 4097 }, (_, i) => softLimit((i / 2048 - 1) * 2, 0.8, 0.19));
    this.dip = new Duck(c, low.gain);
    this.sfx.connect(this.master); this.music.connect(low).connect(this.master);
    this.master.connect(ears).connect(comp).connect(half).connect(shaper).connect(c.destination);
  }
  volumes(master: number, music: number, sfx: number): void {
    const t = this.c.currentTime;
    this.master.gain.setTargetAtTime(master, t, 0.03); this.music.gain.setTargetAtTime(music, t, 0.03); this.sfx.gain.setTargetAtTime(sfx, t, 0.03);
  }
  duck(to: number, sec: number): void { this.dip.hit(to, sec); }
  /** bịt tai: chỉ còn tiếng trầm */
  muffle(on: boolean): void { this.ears.frequency.setTargetAtTime(on ? 600 : 20000, this.c.currentTime, 0.15); }
}
