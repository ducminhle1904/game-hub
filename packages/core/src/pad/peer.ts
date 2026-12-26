// Bọc RTCPeerConnection cho cả hai phía. Điện thoại là bên gọi và mở hai kênh: `i` (không tin cậy, gói input) và `m` (tin cậy, JSON).

import type { PadUi } from './ui.ts';

/** Phần `d` của tin `sig` và của kênh `m`. */
export interface PadData {
  /** tin của game */ m?: { t: string };
  /** mô tả tay cầm và số thứ tự của nó: bản tới muộn qua đường kia thì bỏ */ ui?: PadUi; u?: number;
  /** gói input hoặc echo dạng base64 (đường dự phòng) */ k?: string;
  /** mã lần tải trang của điện thoại / của màn hình */ hi?: number; yo?: number;
  /** số phiên WebRTC */ n?: number; sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit;
  rtt?: { p50: number; p95: number; max: number; n: number };
}
export interface PeerEvents {
  signal: (d: PadData) => void;
  input: (data: ArrayBuffer) => void;
  data: (d: PadData) => void;
  open: () => void;
  /** đứt hoặc không nối được, gọi một lần; peer đã đóng */ down: () => void;
}

export const hasRtc = (): boolean => typeof RTCPeerConnection === 'function';
/** ms: chờ mở kênh; chờ nối lại khi `disconnected` */
const OPENING = 10_000, FLAKY = 2000;

export class Peer {
  readonly n: number;
  private pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
  private input: RTCDataChannel | null = null;
  private reliable: RTCDataChannel | null = null;
  /** candidate tới trước remote description */ private queue: RTCIceCandidateInit[] = [];
  private on: PeerEvents;
  private closed = false;
  private opening: ReturnType<typeof setTimeout>;
  private flaky: ReturnType<typeof setTimeout> | undefined;

  constructor(n: number, caller: boolean, on: PeerEvents) {
    this.n = n; this.on = on;
    const pc = this.pc;
    this.opening = setTimeout(() => this.fail(), OPENING);
    pc.onicecandidate = (e) => { if (e.candidate && !this.closed) on.signal({ n, ice: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      clearTimeout(this.flaky);
      if (pc.connectionState === 'failed') this.fail();
      else if (pc.connectionState === 'disconnected') this.flaky = setTimeout(() => this.fail(), FLAKY);
    };
    if (caller) {
      this.bind(pc.createDataChannel('i', { ordered: false, maxRetransmits: 0 }));
      this.bind(pc.createDataChannel('m'));
      void pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => this.describe()).catch(() => this.fail());
    } else pc.ondatachannel = (e) => this.bind(e.channel);
  }
  get open(): boolean { return !this.closed && this.input?.readyState === 'open' && this.reliable?.readyState === 'open'; }

  /** Tin ghép nối của đúng phiên này. */
  async signal(d: PadData): Promise<void> {
    if (d.n !== this.n || this.closed) return;
    try {
      if (d.sdp) {
        await this.pc.setRemoteDescription(d.sdp);
        for (const c of this.queue.splice(0)) await this.pc.addIceCandidate(c).catch(() => {});
        if (d.sdp.type === 'offer') { await this.pc.setLocalDescription(await this.pc.createAnswer()); this.describe(); }
      } else if (d.ice) {
        if (this.pc.remoteDescription) await this.pc.addIceCandidate(d.ice).catch(() => {});
        else this.queue.push(d.ice);
      }
    } catch { this.fail(); }
  }
  sendInput(data: Uint8Array<ArrayBuffer>): boolean { return this.put(this.input, data); }
  send(d: PadData): boolean { return this.put(this.reliable, JSON.stringify(d)); }
  close(): void {
    this.closed = true;
    clearTimeout(this.opening); clearTimeout(this.flaky);
    this.pc.close();
  }

  private describe(): void {
    const s = this.pc.localDescription;
    if (s && !this.closed) this.on.signal({ n: this.n, sdp: { type: s.type, sdp: s.sdp } });
  }
  private put(ch: RTCDataChannel | null, data: string | Uint8Array<ArrayBuffer>): boolean {
    if (!this.open) return false;
    try { ch!.send(data as string); return true; } catch { return false; }
  }
  private bind(ch: RTCDataChannel): void {
    ch.binaryType = 'arraybuffer';
    if (ch.label === 'i') this.input = ch; else this.reliable = ch;
    ch.onopen = () => { if (!this.open) return; clearTimeout(this.opening); this.on.open(); };
    ch.onclose = () => this.fail();
    ch.onmessage = (e) => {
      if (this.closed) return;
      if (ch.label === 'i') return this.on.input(e.data as ArrayBuffer);
      try { this.on.data(JSON.parse(e.data as string) as PadData); } catch (err) { console.error(err); }
    };
  }
  private fail(): void {
    if (this.closed) return;
    this.close();
    this.on.down();
  }
}
