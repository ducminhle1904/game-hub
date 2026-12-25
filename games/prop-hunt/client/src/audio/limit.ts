// Chặn đỉnh đầu ra: dưới ngưỡng giữ nguyên, trên ngưỡng bo mềm, không bao giờ quá 1.
const KNEE = 0.8, ROOM = 0.19;
export function limit(x: number): number {
  const a = Math.abs(x);
  return a <= KNEE ? x : Math.sign(x) * (KNEE + ROOM * Math.tanh((a - KNEE) / ROOM));
}
