// Dữ liệu cá huyền thoại dùng chung cho sổ, sạp, đoạn kết.
import type { SaveData, SpeciesId, Species, LegendId, Legend } from '../contracts.ts';
import { SPECIES } from '../sim/data.ts';
import { SPECIES_IDS } from './icons.ts';

export const LEGEND_IDS: readonly LegendId[] = ['kingSword', 'ghostShark', 'fireAngler', 'starManta'];
/** 28 loài thường, không tính huyền thoại. */
export const COMMON_IDS = SPECIES_IDS.filter((id) => !(LEGEND_IDS as readonly SpeciesId[]).includes(id));

export type LegendSpecies = Species & { legend: Legend };
export const legendOf = (id: LegendId): LegendSpecies | null => {
  const s = SPECIES[id] as Species | undefined;
  return s?.legend ? (s as LegendSpecies) : null;
};
/** Số loài thường của đảo huyền thoại đã có trong sổ / số cần. */
export function needOf(save: SaveData, s: LegendSpecies): [number, number] {
  const have = COMMON_IDS.filter((id) => save.log[id] && SPECIES[id]?.isles.includes(s.isles[0])).length;
  return [Math.min(have, s.legend.need), s.legend.need];
}
export const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
