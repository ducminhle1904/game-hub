import { ICONS, type IconName } from './icons.ts';
const NS = 'http://www.w3.org/2000/svg';
export function icon(n: IconName): SVGSVGElement { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 256 256'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[n]); s.append(p); return s; }
