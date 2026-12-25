// Danh sách map. Mỗi file map export entry (giới thiệu) và build(seed).
import type { MapData } from '../types.ts';
import * as apartment from './apartment.ts';
import * as restaurant from './restaurant.ts';
import * as graveyard from './graveyard.ts';
import * as dungeon from './dungeon.ts';
import * as city from './city.ts';
import * as village from './village.ts';
import * as space from './space.ts';
import * as warehouse from './warehouse.ts';

export interface MapEntry { id: string; name: string; desc: string; icon: string; color: string; build: (seed: number) => MapData }
export const MAPS: MapEntry[] = [apartment.entry, restaurant.entry, graveyard.entry, dungeon.entry, city.entry, village.entry, space.entry, warehouse.entry];
export const mapById = (id: string): MapEntry => MAPS.find((m) => m.id === id) ?? MAPS[0];
export const buildMap = (id: string, seed: number): MapData => mapById(id).build(seed);
