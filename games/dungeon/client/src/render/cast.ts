// Tướng và quái nào phải có model: hàm thuần, thêm tướng mới không phải sửa.
import { CLASS_IDS } from '../../../shared/config.ts';
import type { ClassId, EnemyKind, FloorData } from '../../../shared/types.ts';
import { LANTERN } from './forest-shapes.ts';
import { FOES } from './rigs.ts';

/** đồ chiêu đi kèm tướng (file trong /models/dungeon), chỉ tải khi phòng có người đó */
export const PROPS: Partial<Record<ClassId, string>> = { odysseus: 'odysseus_props', circe: 'circe_beasts' };
export const propsFor = (classes: readonly ClassId[]): string[] => [...new Set(classes.flatMap((c) => PROPS[c] ?? []))];
/** bốn chỗ quanh lửa ở menu, theo thứ tự chỗ; chỗ đầu là của "mình" */
export const HOME: readonly ClassId[] = ['warrior', 'mage', 'healer', 'archer'];
/** menu: bốn tướng ngồi quanh lửa; tướng chọn lần trước không có trong bốn thì thế chỗ đầu */
export function menuCast(last: string | null): ClassId[] {
  const c = last as ClassId;
  return CLASS_IDS.includes(c) && !HOME.includes(c) ? [c, ...HOME.slice(1)] : [...HOME];
}
/** trong trận: đúng các tướng đang có trong phòng */
export const roomCast = (players: readonly { cls: ClassId }[]): ClassId[] => [...new Set(players.map((p) => p.cls))];

/** Tầng có lấy gì ở kit.glb (0,65 MB) không. Tầng rừng không lát sàn đá, không tường nứt thì không; đèn đứng của nó vẽ bằng hình riêng. */
export const needsKit = (f: Pick<FloorData, 'wild' | 'floor' | 'props' | 'objs'>): boolean => !f.wild || f.floor.length > 0 || f.props.some((p) => p.m !== LANTERN) || f.objs.some((o) => o.kind === 'crack');

/** Quái của tầng: `now` phải có lúc hiện tầng, `later` tải ngầm khi đã vào trận. Chỉ tầng rừng và Hang Cáo mới chia, và chỉ khi vào từ đầu tầng: hai đợt đầu của phòng đánh đầu tiên là đủ cho nửa phút đầu; Hang Cáo có phòng dạy đứng trước nên một đợt là đủ. */
export function foesOf(f: Pick<FloorData, 'rooms' | 'extra' | 'wild' | 'ball' | 'smoke'>, fresh: boolean): { now: EnemyKind[]; later: EnemyKind[] } {
  // các trò tách người thả thêm quái ngoài đợt của phòng
  const now = new Set<string>(['pile', 'minion', 'shooter', 'mimic', ...(f.extra ?? [])]), all = new Set(now), split = !!(f.wild || f.smoke) && fresh, lead = f.smoke ? 1 : 2;
  const first = f.rooms.find((r) => r.waves?.length);
  for (const r of f.rooms) {
    if (r.puzzle?.kind === 'veil') all.add('lurker');
    (r.waves ?? []).forEach((w, i) => { for (const k of Object.keys(w)) { all.add(k); if (r === first && i < lead) now.add(k); } });
    if (r.boss) all.add(r.boss);
    if (r.boss === 'treant') all.add('tiger'); // cọp trả nợ hay hồn cọp đòi nợ
  }
  if (f.ball) { all.add('singer'); all.add('tiger'); } // người áo trắng và cảnh cuối tầng
  const kinds = [...all].filter((k): k is EnemyKind => k in FOES), files = new Set(kinds.filter((k) => now.has(k)).map((k) => FOES[k].file));
  // chung file với con đã có thì hoãn cũng không bớt được gì
  const later = split ? kinds.filter((k) => !FOES[k].make && !files.has(FOES[k].file)) : [];
  return { now: kinds.filter((k) => !later.includes(k)), later };
}
