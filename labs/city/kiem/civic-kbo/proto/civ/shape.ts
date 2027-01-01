// Từ vựng của `civic` sang từ vựng của `art` (`Kind`, `Zone` ở art/citygen/types.ts). Chỉ là bảng tra, không có luật nào ở đây.
import type { Kind, Zone } from '../../../art/citygen/types.ts';
import { PIECE } from './era.ts';
/** theo dòng của món. Nhà trẻ, kho lương, nhà chung, quán trà chưa có kiểu riêng bên `art` nên mượn kiểu gần nhất */
const LINE: Record<string, Kind> = { heal: 'hospital', law: 'police', fire: 'fire', tow: 'depot', teach: 'school', hall: 'hall', land: 'farm', craft: 'factory', desk: 'office', build: 'workshop', shop: 'shop', food: 'eatery', booze: 'tavern', pray: 'worship', gate: 'depot', care: 'school', store: 'depot', club: 'tavern', tea: 'eatery' };
const OWN: Record<string, Kind> = { workshop: 'workshop', market: 'market', inn: 'inn', 'food-tower': 'factory' };
/** món không phải nhà mà là một khu đất mở ra */
export const OPEN: Record<string, Zone> = { square: 'plaza', park: 'park', graveyard: 'graveyard' };
export const artKind = (kind: string, floors: number): Kind => (kind === 'home' ? (floors > 2 ? 'flats' : 'home') : OWN[kind] ?? LINE[PIECE[kind].line]);
