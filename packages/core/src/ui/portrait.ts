// Mặt năm nhân vật (theo SKINS của profile.ts), dùng ở hub và Prop Hunt. Chỉ SVG tĩnh.
/** chân dung nhỏ cho 5 nhân vật */
export function portrait(i: number): string {
  const hat = [
    '<path d="M12 24C12 4 52 4 52 24v6H12z" fill="#9fb4c8"/><path d="M30 6h4V2h-4zM16 26h32v5H16z" fill="#2A1F3D"/>',
    '<path d="M8 8l8 8h32l8-8-2 18H10z" fill="#c9854b"/><path d="M14 22h36v7H14z" fill="#8a4f2a"/>',
    '<path d="M32 0l18 24H14z" fill="#6c5bd1"/><rect x="8" y="22" width="48" height="7" rx="3" fill="#4a3da0"/>',
    '<path d="M12 28C10 4 54 4 52 28l-8-9H20z" fill="#3f9d63"/>',
    '<path d="M8 50C4 -6 60 -6 56 50l-10-6V24H18v20z" fill="#8a3b4a"/>',
  ][i];
  return `<svg viewBox="0 0 64 56" aria-hidden="true"><rect x="16" y="14" width="32" height="34" rx="14" fill="#f2c29a"/>${hat}<circle cx="25" cy="35" r="3" fill="#2A1F3D"/><circle cx="39" cy="35" r="3" fill="#2A1F3D"/><path d="M27 42q5 4 10 0" stroke="#2A1F3D" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;
}
