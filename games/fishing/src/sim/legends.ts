import type { Env, IsleId, LegendId, SaveData, SpeciesId } from '../contracts.ts';
import { isActive } from './active.ts';
import { SPECIES } from './data.ts';
import { ISLE_IDS } from './island.ts';

export const LEGEND_IDS: readonly LegendId[] = ['kingSword', 'ghostShark', 'fireAngler', 'starManta'];
// Dựng sẵn để hàm gọi mỗi khung không cấp phát
const COMMONS = Object.fromEntries(ISLE_IDS.map((i) => [i, Object.values(SPECIES).filter((s) => !s.legend && s.isles.includes(i)).map((s) => s.id)])) as Record<IsleId, SpeciesId[]>;
const HOME = Object.fromEntries(LEGEND_IDS.map((id) => [SPECIES[id].isles[0], id])) as Record<IsleId, LegendId>;

/** Huyền thoại đang đủ điều kiện: đủ số loài thường của đảo trong sổ, đúng giờ, đúng trời. */
export function activeLegend(save: SaveData, env: Env, isle: IsleId): LegendId | null {
  const id = HOME[isle], sp = SPECIES[id];
  if (!isActive(sp, env, isle)) return null;
  let n = 0;
  for (const s of COMMONS[isle]) if (save.log[s]) n++;
  return n >= sp.legend!.need ? id : null;
}
export const allLegends = (save: SaveData): boolean => LEGEND_IDS.every((id) => !!save.log[id]);
