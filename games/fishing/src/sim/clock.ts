import type { Clock, ClockEvent, Env, Weather } from '../contracts.ts';

/** Một ngày trong game dài bấy nhiêu giây thật. */
export const DAY_SEC = 720;
const FADE = 8;
type Sky = Pick<Env, 'cloud' | 'rain' | 'wind' | 'fog'>;
const SKY: Record<Weather, Sky> = {
  clear: { cloud: 0.15, rain: 0, wind: 0.2, fog: 0 },
  cloudy: { cloud: 0.65, rain: 0, wind: 0.4, fog: 0.05 },
  rain: { cloud: 0.85, rain: 0.65, wind: 0.55, fog: 0.2 },
  storm: { cloud: 1, rain: 1, wind: 1, fog: 0.25 },
  fog: { cloud: 0.5, rain: 0, wind: 0.1, fog: 0.85 },
};
// Bão chỉ đến sau mưa
const NEXT: Record<Weather, Weather[]> = {
  clear: ['cloudy', 'cloudy', 'fog'],
  cloudy: ['clear', 'clear', 'rain', 'rain', 'fog'],
  rain: ['cloudy', 'cloudy', 'storm'],
  storm: ['rain'],
  fog: ['clear', 'cloudy'],
};
const KEYS = ['cloud', 'rain', 'wind', 'fog'] as const;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const nightAt = (h: number) => Math.max(smooth(18.5, 20, h), 1 - smooth(5, 6.5, h));

export function createClock(rng: () => number = Math.random, start?: { hour: number; weather: Weather }): Clock {
  const hour = start?.hour ?? 17, weather = start?.weather ?? 'clear';
  const env: Env = { hour, weather, night: nightAt(hour), ...SKY[weather], flash: 0 };
  const events: ClockEvent[] = [];
  const rand = (a: number, b: number) => a + (b - a) * rng();
  let change = rand(120, 240), strike = rand(3, 9), thunder = -1;
  return {
    env,
    update(dt) {
      events.length = 0;
      const was = env.hour, now = was + (dt * 24) / DAY_SEC;
      if (was < 5 && now >= 5) events.push('dawn');
      if (was < 18.5 && now >= 18.5) events.push('dusk');
      env.hour = now % 24;
      env.night = nightAt(env.hour);
      if ((change -= dt) <= 0) {
        const next = NEXT[env.weather];
        env.weather = next[Math.floor(rng() * next.length)];
        change = rand(120, 240);
        events.push('weather');
      }
      const goal = SKY[env.weather], step = dt / FADE;
      for (const k of KEYS) env[k] += Math.min(step, Math.max(-step, goal[k] - env[k]));
      env.flash = env.flash < 0.02 ? 0 : env.flash * Math.exp(-dt / 0.07);
      if (env.weather === 'storm' && (strike -= dt) <= 0) {
        env.flash = 1;
        strike = rand(5, 14);
        thunder = rand(0.5, 2);
      }
      if (thunder >= 0 && (thunder -= dt) < 0) events.push('thunder');
      return events;
    },
  };
}
