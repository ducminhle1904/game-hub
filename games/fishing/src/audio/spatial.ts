// Tiếng có hướng: từ tai người chơi và chỗ phát ra, tính trái phải, độ to, độ bớt cao. Thuần, có test.
export interface Ear { x: number; z: number; /** dương = quay trái, nhìn về (-sin yaw, -cos yaw) */ yaw: number }

const NEAR = 9, FAR = 40, PAN = 0.75;

export function spatial(ear: Ear, at: { x: number; z: number }): { pan: number; gain: number; cutoff: number } {
  const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz);
  // bên phải người nghe là (cos yaw, -sin yaw); sát chân thì thu về giữa cho khỏi nhảy tai
  const side = d > 0 ? (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d : 0;
  const pan = PAN * side * Math.min(1, d / 3);
  const far = Math.min(1.3, Math.max(0, (d - NEAR) / (FAR - NEAR)));
  // StereoPanner làm tiếng mono ở giữa nhỏ đi 3 dB: bù √2 để gần thì to như tiếng không hướng
  return { pan, gain: Math.SQRT2 * (1 - 0.5 * far), cutoff: 18000 * 0.2 ** far };
}
