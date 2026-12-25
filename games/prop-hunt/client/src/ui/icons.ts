// Bộ icon SVG 24x24: khối đặc + nét dày bo tròn, tô theo currentColor.
import { el } from '@hub/core/ui/dom.ts';
const F = (d: string) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
const L = (d: string) => `<path d="${d}"/>`;
const C = (x: number, y: number, r: number, fill = true) => `<circle cx="${x}" cy="${y}" r="${r}"${fill ? ' fill="currentColor" stroke="none"' : ''}/>`;
const CRATE = F('M4 7l8-4 8 4-8 4z') + L('M4 7v10l8 4 8-4V7M12 11v10');

const ICONS: Record<string, string> = {
  // kỹ năng
  morph: CRATE,
  random: '<rect x="4" y="4" width="16" height="16" rx="4"/>' + C(8.5, 8.5, 1.7) + C(12, 12, 1.7) + C(15.5, 15.5, 1.7),
  decoy: '<rect x="3" y="3" width="11" height="11" rx="2" stroke-dasharray="3 3"/><rect x="10" y="10" width="11" height="11" rx="2" fill="currentColor"/>',
  flash: F('M12 1l2.3 6.2L20.5 5l-3.3 5.6L23 13l-6.2 1.2 2.2 6.3-5.3-3.8L12 23l-1.8-6.3-5.4 3.8L7 14.200 1 13l5.800-2.4L3.500 5l6.200 2.2z'),
  cloak: '<path d="M5 21V11a7 7 0 0114 0v10l-2.5-2-2 2-2.5-2-2.500 2-2-2z" stroke-dasharray="3.500 2.500"/>' + C(9.500, 11, 1.4) + C(14.5, 11, 1.4),
  swap: L('M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4'),
  taunt: F('M3 9h4l8-5v16l-8-5H3z') + L('M18 8.500c1.500 2 1.500 5 0 7M21 6c2.200 3.500 2.200 8.500 0 12'),
  shield: F('M12 2l8 3v6c0 5.500-3.500 9-8 11-4.500-2-8-5.500-8-11V5z'),
  scan: C(12, 12, 2.500) + C(12, 12, 6, false) + L('M3.500 7A10 10 0 017 3.500M17 3.500A10 10 0 0120.500 7M20.500 17a10 10 0 01-3.500 3.500M7 20.500A10 10 0 013.500 17'),
  grenade: C(11, 15, 7) + F('M9 5h5v4H9z') + L('M13 5c3-2 6-1 6 4'),
  trap: L('M3 13c0 5 4 7 9 7s9-2 9-7') + F('M3 13l3-6 2.500 5L12 6l3.500 6L18 7l3 6z'),
  hammer: F('M13 3c4 0 8 3 8 8-3-2-5-2-7 0l-4-4c2-2 3-3 3-4z') + L('M12 10L4 20'),
  rally: F('M13 2L5 13h5l-1 9 9-12h-5.500z'),
  drone: F('M14 8a5 5 0 015 5c0 5-4 7-9 7-4 0-7-2-8-6 2 1 4 1 5 0-1-3 1-6 4-6z') + L('M18 9l3-2M15 4v1'),
  // vũ khí
  bow: L('M6 3c9 2 13 6 15 15M6 3l15 15M3 21L15 9') + F('M17 7l-6 1 5 5z'),
  scatter: L('M4 20l7-7') + F('M10 10l4 4 7-3-10-8z') + C(19, 15, 1.500) + C(21, 10, 1.300) + C(15, 19, 1.300),
  heavy: L('M3 21L17 7M5 8c5-1 10 4 11 11') + F('M22 2l-2 8-6-6z'),
  orb: C(15, 8, 5.500) + L('M11 12L3 21') + L('M8 4v.1M21 16v.1'),
  // vật nhặt
  heal: F('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'),
  speed: L('M4 6l6 6-6 6M12 6l6 6-6 6'),
  charge: '<rect x="7" y="5" width="10" height="16" rx="2"/>' + F('M10 2h4v3h-4zM13 8l-4 6h3l-1 5 4-7h-3z'),
  xray: L('M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z') + C(12, 12, 3.500),
  armor: F('M12 2l8 3v6c0 5.500-3.500 9-8 11-4.500-2-8-5.500-8-11V5z'),
  // đội + giai đoạn
  prop: CRATE,
  hunter: C(12, 12, 7, false) + C(12, 12, 2) + L('M12 2v5M12 17v5M2 12h5M17 12h5'),
  spec: L('M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z') + C(12, 12, 3),
  lobby: C(8, 8, 3.500) + C(17, 9, 2.700) + F('M2 20c0-4 2.500-6.500 6-6.500s6 2.500 6 6.500zM15 20c0-3-1-5-2-6 1-1 2.500-1.500 4-1.500 3 0 5 2.500 5 7.500z'),
  hide: L('M3 9c2.500 4 5.500 6 9 6s6.500-2 9-6M6 13l-2 3M12 15v4M18 13l2 3'),
  hunt: F('M12 2c1 4 7 7 7 12a7 7 0 01-14 0c0-2 1-4 2-5 0 2 1 3 2 3 0-4 0-7 3-10z'),
  roundEnd: L('M5 22V3') + F('M5 3h14l-3 5 3 5H5z'),
  matchEnd: F('M7 3h10v6a5 5 0 01-10 0zM9 18h6l1 3H8z') + L('M7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 14v4'),
  // map
  home: F('M2 11l10-8 10 8h-3v10h-5v-6h-4v6H5V11z'),
  ghost: F('M4 22V11a8 8 0 0116 0v11l-3-2-2.500 2-2.500-2-2.500 2L7 20zM9 9a1.700 1.700 0 100 3.400A1.700 1.700 0 009 9zm6 0a1.700 1.700 0 100 3.400A1.700 1.700 0 0015 9z'),
  castle: F('M3 22V3h3v3h2V3h3v5h2V3h3v3h2V3h3v19h-7v-5a2 2 0 00-4 0v5z'),
  city: F('M2 22V10h6v12zM9 22V3h7v19zM17 22v-9h5v9z'),
  space: F('M12 2c4 3 5 7 4 13H8c-1-6 0-10 4-13zM8 11l-4 4v4l4-3zM16 11l4 4v4l-4-3z') + L('M10 18v3M14 18v3'),
  kitchen: F('M4 10h16v6a4 4 0 01-4 4H8a4 4 0 01-4-4z') + L('M2 10h20M9 6c-1-1 1-2 0-3M14 6c-1-1 1-2 0-3'),
  snow: L('M12 2v20M3.500 7l17 10M3.500 17l17-10M9 3l3 3 3-3M9 21l3-3 3 3'),
  tree: F('M12 2l7 9h-3l5 7h-7v4h-4v-4H3l5-7H5z'),
  school: F('M12 3L1 8l11 5 9-4v7h2V8zM6 13v4c3 3 9 3 12 0v-4l-6 3z'),
  ship: F('M3 14h18l-3 6H6zM11 3v9H5zM13 5l6 7h-6z'),
  map: L('M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15'),
  car: F('M3 17v-5l2-6h14l2 6v5h-2v3h-3v-3H8v3H5v-3zM7 8l-1.300 4h12.600L17 8z'),
  torch: F('M12 1c1 3 5 4 5 7.500a5 5 0 01-10 0C7 6 9 6 9 4c1 1 2 1 2 2 1-1 1-3 1-5zM9 15h6l-2 8h-2z'),
  pot: F('M4 10h16v6a4 4 0 01-4 4H8a4 4 0 01-4-4z') + L('M2 10h20M9 6c-1-1 1-2 0-3M14 6c-1-1 1-2 0-3'),
  rocket: F('M12 2c4 3 5 7 4 13H8c-1-6 0-10 4-13zM8 11l-4 4v4l4-3zM16 11l4 4v4l-4-3z') + L('M10 18v3M14 18v3'),
  crate: CRATE,
  // khác
  heart: F('M12 21S3 15 3 8.500C3 5.500 5 3.500 7.500 3.500c2 0 3.500 1 4.500 3 1-2 2.500-3 4.500-3C19 3.500 21 5.500 21 8.500 21 15 12 21 12 21z'),
  dash: L('M13 5l7 7-7 7M9 12H2M8 7H5M8 17H5'),
  lock: '<rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/>' + L('M8 11V7a4 4 0 018 0v4'),
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/>' + L('M8 11V7a4 4 0 018-1'),
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/>' + L('M16 8V4H4v12h4'),
  crown: F('M3 19l-1-12 6 5 4-8 4 8 6-5-1 12z'),
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/>' + L('M12 8V4') + C(12, 3.500, 1.500) + C(9, 14, 1.700) + C(15, 14, 1.700),
  gear: C(12, 12, 6, false) + C(12, 12, 2) + L('M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3'),
  help: L('M8 8.500a4 4 0 118 1c-1 2-4 2-4 5') + C(12, 20, 1.700),
  close: L('M6 6l12 12M18 6L6 18'),
  back: L('M11 5l-7 7 7 7M4 12h16'),
  door: L('M14 4H5v16h9M10 12h11M17 8l4 4-4 4'),
  play: F('M7 4l13 8-13 8z'),
  plus: L('M12 5v14M5 12h14'),
  minus: L('M5 12h14'),
  check: L('M4 12.500l5 5L20 6.500'),
  clock: C(12, 12, 9, false) + L('M12 7v5l4 2'),
  skull: F('M12 2a9 9 0 00-9 9c0 3 1.500 5 3.500 6v4h3v-2h1v2h3v-2h1v2h3v-4c2-1 3.500-3 3.500-6a9 9 0 00-9-9zM8.500 9a2.300 2.300 0 110 4.600 2.300 2.300 0 010-4.600zm7 0a2.300 2.300 0 110 4.600 2.300 2.300 0 010-4.600z'),
  send: F('M3 3l19 9-19 9 3-9z'),
  wifi: L('M2 9a15 15 0 0120 0M5.500 13a10 10 0 0113 0M9 17a5 5 0 016 0') + C(12, 20.500, 1.500),
  emote: C(12, 12, 9, false) + C(9, 10, 1.400) + C(15, 10, 1.400) + L('M8 15c2 2.500 6 2.500 8 0'),
};

export const hasIcon = (n: string) => n in ICONS;
export const iconSvg = (n: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] ?? ICONS.map}</svg>`;

/** chân dung nhỏ cho 5 nhân vật (thợ săn) */
export function icon(name: string, cls = ''): HTMLElement {
  const s = el('i', `ic ${cls}`);
  s.innerHTML = iconSvg(name); // chỉ SVG tĩnh trong code
  return s;
}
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
