// Icon Phosphor, một kiểu bold.
import copy from '@phosphor-icons/core/assets/bold/copy-bold.svg?raw';
import github from '@phosphor-icons/core/assets/bold/github-logo-bold.svg?raw';
import lock from '@phosphor-icons/core/assets/bold/lock-simple-bold.svg?raw';
import medal from '@phosphor-icons/core/assets/bold/medal-bold.svg?raw';
import moon from '@phosphor-icons/core/assets/bold/moon-bold.svg?raw';
import sun from '@phosphor-icons/core/assets/bold/sun-bold.svg?raw';
import { el } from '@hub/core/ui/dom.ts';

const ICONS = { copy, github, lock, medal, moon, sun };
export function icon(name: keyof typeof ICONS): HTMLElement {
  const i = el('i', 'ic');
  i.innerHTML = ICONS[name]; // chỉ SVG tĩnh của thư viện
  i.setAttribute('aria-hidden', 'true');
  return i;
}
