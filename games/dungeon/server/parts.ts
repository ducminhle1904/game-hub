// Quái, đợt đánh, câu đố, boss và các trò tách người của một tầng.
import type { BossPart, Foe, Part, Sim } from './sim.ts';
import type { EnemyKind } from '../shared/types.ts';
import { Boss } from './boss.ts';
import { Encounters } from './encounters.ts';
import { Foes } from './foes.ts';
import { Nav } from './nav.ts';
import { Puzzles } from './puzzles.ts';
import { RealmsPuzzle } from './puzzle-realms.ts';
import { VeilPuzzle } from './puzzle-veil.ts';
import { Capture } from './tricks/capture.ts';
import { Coffin } from './tricks/coffin.ts';
import { Crypt } from './tricks/crypt.ts';
import { Director } from './tricks/director.ts';
import { Illusion } from './tricks/illusion.ts';
import { Mimic } from './tricks/mimic.ts';
import { Senses } from './tricks/senses.ts';

export interface Parts { spawn(kind: EnemyKind, x: number, z: number, room: number): Foe; list: Part[] }
/** bộ phận điều khiển theo loại trùm; hầm nến là null khi chơi chung */
export const BOSSES: Partial<Record<EnemyKind, (s: Sim, foes: Foes, crypt: Crypt | null) => BossPart>> = {
  king: (s, foes, crypt) => new Boss(s, foes, crypt),
};
/** ev gốc của mỗi Sim, để sang tầng không bọc chồng lên nhau */
const base = new WeakMap<Sim, Sim['ev']>();
export function createParts(s: Sim): Parts {
  const foes = new Foes(s, new Nav(s)), puzzles = new Puzzles(s), veil = new VeilPuzzle(s, foes), realms = new RealmsPuzzle(s);
  const coffin = new Coffin(s, foes), mimic = new Mimic(s, foes), crypt = new Crypt(s, foes), capture = new Capture(s, foes, { coffin, mimic });
  const tricks = [capture, coffin, mimic, crypt, new Illusion(s), new Senses(s)];
  // mỗi tầng nhiều nhất một phòng trùm
  const kind = s.floor.rooms.find((r) => r.kind === 'boss')?.boss ?? 'king';
  const boss = BOSSES[kind]!(s, foes, s.couch ? null : crypt); // hầm nến đưa một người đi chỗ khác: chung màn hình thì không
  const encounters = new Encounters(s, foes, (r) => {
    if (r.kind === 'boss') return boss.start(r);
    const k = r.puzzle?.kind;
    if (k === 'veil') veil.start(r); else if (k === 'realms') realms.start(r); else if (k) puzzles.start(r);
  }, () => capture.owed());
  // combat không có đường báo cho Part nên nghe ké sự kiện trúng đòn
  const emit = base.get(s) ?? s.ev.bind(s);
  base.set(s, emit);
  s.ev = (e) => { emit(e); if (e.k === 'hit') { foes.onHit(e); mimic.onHit(e); } };
  return { spawn: (kind, x, z, room) => foes.spawn(kind, x, z, room), list: [encounters, foes, puzzles, boss, veil, realms, new Director(s, tricks), ...tricks] };
}
