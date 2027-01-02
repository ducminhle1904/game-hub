// Quái, đợt đánh, câu đố, boss và các trò tách người của một tầng.
import type { BossPart, Foe, Part, Sim } from './sim.ts';
import type { EnemyKind } from '../shared/types.ts';
import { Bamboo } from './bamboo.ts';
import { Boss } from './boss.ts';
import { IdleBoss } from './boss-idle.ts';
import { Encounters } from './encounters.ts';
import { Foes } from './foes.ts';
import { Lantern } from './lantern.ts';
import { Nav } from './nav.ts';
import { Balls } from './ball.ts';
import { Boar } from './boar.ts';
import { Fair } from './fair.ts';
import { Fell } from './fell.ts';
import { Fox } from './fox.ts';
import { Ford } from './puzzle-ford.ts';
import { Puzzles } from './puzzles.ts';
import { Raft } from './raft.ts';
import { GuidePuzzle } from './puzzle-guide.ts';
import { Sleep } from './sleep.ts';
import { RealmsPuzzle } from './puzzle-realms.ts';
import { VeilPuzzle } from './puzzle-veil.ts';
import { Capture } from './tricks/capture.ts';
import { Coffin } from './tricks/coffin.ts';
import { Crypt } from './tricks/crypt.ts';
import { Director } from './tricks/director.ts';
import { Illusion } from './tricks/illusion.ts';
import { Mimic } from './tricks/mimic.ts';
import { Senses } from './tricks/senses.ts';
import { Tide } from './tide.ts';
import { Turtle } from './tide-turtle.ts';
import { Keeper } from './keeper.ts';
import { Tiger } from './tiger.ts';
import { Tranh } from './tranh.ts';
import { Treant } from './treant.ts';
import { Wrestler } from './wrestler.ts';
import { Masker } from './masker.ts';
import { Putt } from './puzzle-putt.ts';
import { Kieu } from './kieu.ts';
import { Turntable } from './puzzle-turntable.ts';
import { Burrow } from './puzzle-burrow.ts';
import { Singer } from './singer.ts';
import { Smoke } from './smoke.ts';
import { Vixen } from './vixen.ts';

export interface Parts { spawn(kind: EnemyKind, x: number, z: number, room: number): Foe; list: Part[]; /** loài do bộ phận của tầng lái, và đường đi chung */ brains: ReadonlyMap<EnemyKind, unknown>; nav: Nav }
/** bộ phận điều khiển theo loại trùm; hầm nến là null khi chơi chung */
export const BOSSES: Partial<Record<EnemyKind, (s: Sim, foes: Foes, crypt: Crypt | null, tide: Tide, lantern: Lantern | undefined, tranh: Tranh, fell: Fell, bamboo: Bamboo | undefined, balls: Balls | undefined, smoke: Smoke | undefined) => BossPart>> = {
  king: (s, foes, crypt) => new Boss(s, foes, crypt),
  turtle: (s, foes, _crypt, tide) => new Turtle(s, foes, tide),
  keeper: (s, foes, _crypt, _tide, lantern) => new Keeper(s, foes, lantern!),
  tiger: (s, foes, _crypt, _tide, _lantern, tranh, fell) => new Tiger(s, foes, tranh, fell),
  treant: (s, foes, _crypt, _tide, _lantern, _tranh, fell, bamboo) => new Treant(s, foes, bamboo!, fell),
  fox: (s, foes, _crypt, _tide, _lantern, _tranh, _fell, _bamboo, balls, smoke) => new Fox(s, foes, balls!, smoke!),
};
/** ev gốc của mỗi Sim, để sang tầng không bọc chồng lên nhau */
const base = new WeakMap<Sim, Sim['ev']>();
export function createParts(s: Sim): Parts {
  const nav = new Nav(s), foes = new Foes(s, nav), fell = new Fell(s, foes), puzzles = new Puzzles(s), veil = new VeilPuzzle(s, foes), realms = new RealmsPuzzle(s);
  const coffin = new Coffin(s, foes), mimic = new Mimic(s, foes), crypt = new Crypt(s, foes), capture = new Capture(s, foes, { coffin, mimic });
  const tricks = [capture, coffin, mimic, crypt, new Illusion(s), new Senses(s)];
  // mỗi tầng nhiều nhất một phòng trùm
  const kind = s.floor.rooms.find((r) => r.kind === 'boss')?.boss ?? 'king';
  const tide = new Tide(s, foes), tranh = new Tranh(s, foes);
  // tạo trước trùm vì Kẻ Dắt Hồn cần nó; vẫn đứng cuối danh sách
  const lantern = s.floor.objs.some((o) => o.kind === 'lantern') ? new Lantern(s, foes) : undefined;
  const bamboo = s.floor.bamboo && new Bamboo(s, foes), guide = bamboo && new GuidePuzzle(s, bamboo);
  new Boar(s, foes, fell, bamboo);
  const balls = s.floor.ball && new Balls(s, foes), putt = balls && new Putt(s, balls);
  new Wrestler(s, foes, balls);
  const masker = new Masker(s, foes);
  const smoke = s.floor.smoke && new Smoke(s, foes), singer = smoke && new Singer(s, foes, smoke);
  new Vixen(s, foes, smoke);
  const boss = BOSSES[kind]?.(s, foes, s.couch ? null : crypt, tide, lantern, tranh, fell, bamboo, balls, smoke) ?? new IdleBoss(s, foes, kind); // hầm nến đưa một người đi chỗ khác: chung màn hình thì không
  const encounters = new Encounters(s, foes, (r) => {
    if (r.kind === 'boss') return boss.start(r);
    const k = r.puzzle?.kind;
    if (k === 'lure' || k === 'shadow') return; // Sleep và Lantern tự lo
    if (k === 'guide') return guide?.start(r);
    if (k === 'ford' || k === 'fork' || k === 'putt' || k === 'turntable' || k === 'burrow') return; // chương 3, 4: bộ phận của từng tầng tự lo
    if (k === 'veil') veil.start(r); else if (k === 'realms') realms.start(r); else if (k) puzzles.start(r);
  }, () => capture.owed());
  encounters.home.eel = (r) => tide.spot(r);
  const raft = s.floor.raft ? new Raft(s, foes, encounters) : undefined;
  if (bamboo) encounters.place = (r) => bamboo.spot(r);
  const kieu = s.floor.kieu && new Kieu(s, foes, encounters);
  // combat không có đường báo cho Part nên nghe ké sự kiện trúng đòn
  const emit = base.get(s) ?? s.ev.bind(s);
  base.set(s, emit);
  s.ev = (e) => { emit(e); if (e.k === 'hit') { foes.onHit(e); mimic.onHit(e); tranh.onHit(e); masker.onHit(e); singer?.onHit(e); kieu?.onHit(e); } };
  // Điện Ngủ nghe ké chiêu, đạn, đòn trúng để tính tiếng ồn
  const heard = s.ev, sleep = new Sleep(s, foes);
  s.ev = (e) => { heard(e); sleep.hear(e); };
  sleep.open();
  bamboo?.open();
  // đèn đứng cuối: quái vừa thả trong tick này được xét sáng tối ngay
  return { brains: foes.brains, nav, spawn: (kind, x, z, room) => foes.spawn(kind, x, z, room), list: [encounters, foes, puzzles, boss, veil, realms, new Director(s, tricks), ...tricks, tide, sleep, ...(s.floor.fell ? [fell, new Ford(s)] : []), ...(lantern ? [lantern] : []), ...(raft ? [raft] : []), ...(bamboo ? [bamboo, guide!] : []), ...(balls ? [balls, putt!, ...(s.floor.ball!.scene.path.length ? [new Fair(s)] : [])] : []), ...(kieu ? [kieu, new Turntable(s, kieu)] : []), ...(smoke ? [smoke, singer!, new Burrow(s)] : [])] };
}
