// Biểu tượng tự vẽ: khối đặc và nét mập bo tròn trên lưới 24, tô theo currentColor.
import { el } from '@hub/core/ui/dom.ts';

const F = (d: string) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
const L = (d: string) => `<path d="${d}"/>`;
const C = (x: number, y: number, r: number, fill = true) => `<circle cx="${x}" cy="${y}" r="${r}"${fill ? ' fill="currentColor" stroke="none"' : ''}/>`;
const SHIELD = 'M12 2l8 3v6c0 5.5-3.500 9-8 11-4.500-2-8-5.500-8-11V5z';
const DROP = 'M12 2c4 6 7 9.5 7 13a7 7 0 01-14 0c0-3.500 3-7 7-13z';
const FLAME = 'M12 2c1 4 7 7 7 12a7 7 0 01-14 0c0-2 1-4 2-5 0 2 1 3 2 3 0-4 0-7 3-10z';

const ICONS = {
  eyeOff: L('M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z') + C(12, 12, 3) + L('M3 21L21 3'),
  mouthOff: L('M3 12h18M7 8v8M12 7v10M17 8v8'),
  earOff: L('M7 9a6 6 0 0112 0c0 4-4 4-4 8a3 3 0 01-6 1M10 9a3 3 0 016 0M3 21L21 3'),
  chain: L('M9 15l6-6M10 6l2-2a4 4 0 016 6l-2 2M14 18l-2 2a4 4 0 01-6-6l2-2'),
  wind: L('M3 8h10a3 3 0 10-3-3M3 12h15a3 3 0 11-3 3M3 16h7'),
  rat: F('M5 17c0-5 4-8 8-8 4 0 6 3 9 6-2 2-5 2-7 2z') + C(14, 8, 2.4) + L('M5 17c-3 0-3 4 1 4h6'),
  note: C(7, 18, 3) + C(17, 16, 3) + L('M10 18V5l10-2v13'),
  warrior: F(SHIELD) + '<path d="M12 6v11M8 10h8" style="stroke:var(--cream)"/>',
  mage: F('M12 2l6 14H6z') + L('M3 19h18') + C(19, 5, 1.6),
  healer: F('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'),
  archer: L('M6 3c9 2 13 6 15 15M6 3l15 15M3 21L15 9') + F('M17 7l-6 1 5 5z'),
  slash: L('M4 20L17 7M5 15l4 4') + F('M21 3l-2 7-5-5z'),
  shield: F(SHIELD),
  bash: F('M11 4l7 2.500V12c0 4-3 7-7 8z') + L('M2 8h5M2 12h4M2 16h5'),
  roar: F('M3 9h4l7-5v16l-7-5H3z') + L('M17 8c2 2 2 6 0 8M20 5c3.500 4 3.500 10 0 14'),
  orb: C(15, 9, 5.5) + L('M11 13l-7 8'),
  swap: L('M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4'),
  ring: C(12, 12, 8, false) + C(12, 12, 3.5),
  meteor: C(15.5, 15.5, 5.5) + L('M3 3l7 7M9 3l4 5M3 9l5 4'),
  ray: C(17, 7, 4) + L('M3 21l10-10M3 14l4-3M10 21l3-4'),
  tether: C(6, 17, 3.5) + C(18, 7, 3.5) + L('M8 14c2-6 6 2 8-4'),
  spring: F(DROP),
  dawn: F('M5 17a7 7 0 0114 0z') + L('M3 21h18M12 3v3M4 8l2 2M20 8l-2 2'),
  arrow: L('M4 20L18 6M4 16v4h4') + F('M21 3l-2 8-6-6z'),
  oil: F(DROP) + '<path d="M9 15a3 3 0 003 3" style="stroke:var(--cream)"/>',
  mark: C(12, 12, 7, false) + C(12, 12, 2.2) + L('M12 2v5M12 17v5M2 12h5M17 12h5'),
  rain: L('M6 3v11M12 7v11M18 3v11') + F('M3.500 13h5L6 18zM9.500 17h5L12 22zM15.500 13h5L18 18z'),
  fire: F(FLAME),
  ice: L('M12 2v20M3.500 7l17 10M3.500 17l17-10M9 3l3 3 3-3M9 21l3-3 3 3'),
  shock: F('M13 2L4 14h6l-1 8 10-13h-6z'),
  stun: F('M12 3l2.500 5.500 6 .8-4.400 4.200 1.100 6-5.200-3-5.200 3 1.100-6L3.500 9.300l6-.8z'),
  dash: L('M13 5l7 7-7 7M9 12H2M8 7H4M8 17H4'),
  soul: F(FLAME) + '<circle cx="9.500" cy="15" r="1.4" style="fill:var(--ink)" stroke="none"/><circle cx="14.500" cy="15" r="1.4" style="fill:var(--ink)" stroke="none"/>',
  ghost: F('M4 22V11a8 8 0 0116 0v11l-3-2-2.500 2-2.500-2-2.500 2L7 20zM9 9a1.700 1.700 0 100 3.400A1.700 1.700 0 009 9zm6 0a1.700 1.700 0 100 3.400A1.700 1.700 0 0015 9z'),
  skull: F('M12 2a9 9 0 00-9 9c0 3 1.500 5 3.500 6v4h3v-2h1v2h3v-2h1v2h3v-4c2-1 3.500-3 3.500-6a9 9 0 00-9-9zM8.500 9a2.300 2.300 0 110 4.600 2.300 2.300 0 010-4.600zm7 0a2.300 2.300 0 110 4.600 2.300 2.300 0 010-4.600z'),
  heart: F('M12 21S3 15 3 8.500C3 5.500 5 3.500 7.500 3.500c2 0 3.500 1 4.500 3 1-2 2.500-3 4.500-3C19 3.500 21 5.500 21 8.500 21 15 12 21 12 21z'),
  arrowUp: F('M12 2l9 12h-5v8H8v-8H3z'),
  crown: F('M3 19l-1-12 6 5 4-8 4 8 6-5-1 12z'),
  gear: C(12, 12, 6, false) + C(12, 12, 2) + L('M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3'),
  help: L('M8 8.500a4 4 0 118 1c-1 2-4 2-4 5') + C(12, 20, 1.7),
  close: L('M6 6l12 12M18 6L6 18'),
  plus: L('M12 5v14M5 12h14'),
  check: L('M4 12.500l5 5L20 6.500'),
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/>' + L('M16 8V4H4v12h4'),
  send: F('M3 3l19 9-19 9 3-9z'),
  wifi: L('M3 9c5-5 13-5 18 0M6.500 13c3-3 8-3 11 0') + C(12, 18, 2),
  solo: C(12, 7, 4.5) + F('M3 22c0-5.500 4-9 9-9s9 3.500 9 9z'),
} satisfies Record<string, string>;
export type IconName = keyof typeof ICONS;

export const svg = (name: IconName) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
export function icon(name: IconName, cls = '') {
  const e = el('span', `ic ${cls}`);
  e.innerHTML = svg(name);
  return e;
}
