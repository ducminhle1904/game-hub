/** Chặn đỉnh đầu ra: dưới ngưỡng `knee` giữ nguyên, trên ngưỡng bo mềm thêm tối đa `room`. */
export function softLimit(x: number, knee: number, room: number): number {
  const a = Math.abs(x);
  return a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
}
