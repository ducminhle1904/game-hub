// Điện thoại giả: giữ trạng thái và bộ đếm như trang /pad/, gửi nguyên gói mỗi lần đổi.
import { BUTTONS, decode, encode, type Packet } from '@hub/core/pad/wire.ts';

export function phone(out: (p: Packet) => void) {
  const state = { x: 0, y: 0, ax: 0, ay: 0, held: 0, presses: new Uint8Array(BUTTONS) };
  let seq = 0;
  const send = () => out(decode(encode({ kind: 1, echo: false, seq: seq++, time: 0, ...state }))!);
  const press = (i: number) => { state.held |= 1 << i; state.presses[i]++; if (i === 0 || i === 3 || i === 4) state.ax = state.ay = 0; send(); };
  const release = (i: number) => { state.held &= ~(1 << i); send(); };
  return { send, press, release, tap: (i: number) => { press(i); release(i); }, stick: (x: number, y: number) => { state.x = x; state.y = y; send(); }, drag: (ax: number, ay: number) => { state.ax = ax; state.ay = ay; send(); } };
}
