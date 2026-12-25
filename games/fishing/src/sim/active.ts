import type { Env, IsleId, Species } from '../contracts.ts';

/** Loài này có ra ăn ở đảo, giờ và thời tiết này không. */
export function isActive(sp: Species, env: Env, isle: IsleId): boolean {
  const h = env.hour;
  const time = sp.when === 'any' || (sp.when === 'day' ? h >= 6 && h < 19 : sp.when === 'night' ? h >= 19.5 || h < 5.5 : (h >= 5 && h < 7.5) || (h >= 17 && h < 20));
  if (!time || !sp.isles.includes(isle)) return false;
  const w = env.weather;
  return sp.sky === 'any' || (sp.sky === 'clear' ? w === 'clear' || w === 'cloudy' : sp.sky === 'rain' ? w === 'rain' || w === 'storm' : w === 'fog');
}
