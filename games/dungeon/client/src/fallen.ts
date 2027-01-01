// Lời lúc có người gục. Còn ai cứu được hay không xét như luật thua cả nhóm trong `Game.downs` ở server.
import { PF, type SnapPlayer } from '../../shared/types.ts';

type Who = Pick<SnapPlayer, 'id' | 'st' | 'ho'>;
const able = (q: Who): boolean => !(q.st & (PF.DOWN | PF.GHOST | PF.AWAY)) && q.ho !== 'coffin' && q.ho !== 'glass';
/** ngoài người này ra còn ai đứng để cứu không */
export const helpFor = (id: number, all: Iterable<Who>): boolean => { for (const q of all) if (q.id !== id && able(q)) return true; return false; };
/** không còn ai cứu: cả nhóm tốn một lửa hồn để đứng dậy, hết thì thua. `souls`: số lửa hồn đang còn */
export const NO_HELP = (souls: number): string => (souls > 1 ? 'tốn một lửa hồn để đứng dậy' : 'đã hết lửa hồn');

/** `me`: 0 = màn chung, không ai là "bạn". `key`: nút cứu */
export function fallText(id: number, me: number, all: readonly Who[], souls: number, name: string, key: string): string {
  const help = helpFor(id, all);
  if (id === me) return help ? 'Bạn gục rồi, chờ đồng đội tới cứu.' : `Bạn gục rồi, ${NO_HELP(souls)}.`;
  if (!help) return `${name} gục, không còn ai đứng để cứu.`;
  const self = all.find((q) => q.id === me);
  return me && !(self && able(self)) ? `${name} cũng gục rồi.` : `${name} gục, lại gần giữ ${key} để cứu.`;
}
