import type { Clock, ClockEvent, Env, Weather } from '../contracts.ts';
import { smooth } from '@hub/core/math.ts';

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
const nightAt = (h: number) => Math.max(smooth(18.5, 20, h), 1 - smooth(5, 6.5, h));

const envAt = (hour: number, weather: Weather, day: number): Env => ({ hour, day, weather, night: nightAt(hour), ...SKY[weather], flash: 0 });
/** Trôi giờ dt giây, làm mượt trời và tắt dần chớp. */
function drift(env: Env, dt: number, events: ClockEvent[], fix = 0) {
  const was = env.hour, now = was + (dt * 24) / DAY_SEC + fix;
  if (was < 5 && now >= 5) events.push('dawn');
  if (was < 18.5 && now >= 18.5) events.push('dusk');
  env.hour = (now + 24) % 24;
  env.day += Math.floor(now / 24);
  env.night = nightAt(env.hour);
  const goal = SKY[env.weather], step = dt / FADE;
  for (const k of KEYS) env[k] += Math.min(step, Math.max(-step, goal[k] - env[k]));
  env.flash = env.flash < 0.02 ? 0 : env.flash * Math.exp(-dt / 0.07);
}

export function createClock(rng: () => number = Math.random, start?: { hour: number; weather: Weather; day?: number }): Clock {
  const env = envAt(start?.hour ?? 17, start?.weather ?? 'clear', start?.day ?? 0);
  const events: ClockEvent[] = [];
  const rand = (a: number, b: number) => a + (b - a) * rng();
  let change = rand(120, 240), strike = rand(3, 9), thunder = -1;
  return {
    env,
    update(dt) {
      events.length = 0;
      if ((change -= dt) <= 0) {
        const next = NEXT[env.weather];
        env.weather = next[Math.floor(rng() * next.length)];
        change = rand(120, 240);
        events.push('weather');
      }
      drift(env, dt, events);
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

/** Đồng hồ phía client khi chơi chung: giờ tự trôi và bám giờ server, trời và sấm chỉ theo server. */
export function createFollower(start: { hour: number; weather: Weather; day?: number }): Clock & { follow(hour: number, weather: Weather, day?: number): void; thunder(): void } {
  const env = envAt(start.hour, start.weather, start.day ?? 0);
  const events: ClockEvent[] = [];
  let goal = start.hour, goalDay = start.day ?? 0, changed = false, thunder = -1;
  return {
    env,
    follow(hour, weather, day = goalDay) {
      goal = hour; goalDay = day;
      if (weather !== env.weather) { env.weather = weather; changed = true; }
    },
    thunder() { env.flash = 1; thunder = 0.5 + 1.5 * Math.random(); },
    update(dt) {
      events.length = 0;
      if (changed) { events.push('weather'); changed = false; }
      const next = goal + (dt * 24) / DAY_SEC;
      goal = next % 24; goalDay += Math.floor(next / 24);
      // Lệch theo đường ngắn nhất quanh mặt đồng hồ; lệch nhiều (vừa vào phòng) thì nhảy thẳng
      const off = ((goal - env.hour - (dt * 24) / DAY_SEC + 36) % 24) - 12;
      drift(env, dt, events, Math.abs(off) > 1 ? off : off * Math.min(1, dt * 0.5));
      // ngày theo server; giờ mình và giờ server đang nằm hai bên nửa đêm thì lùi/tiến một ngày
      env.day = goalDay + (env.hour - goal > 12 ? -1 : goal - env.hour > 12 ? 1 : 0);
      if (thunder >= 0 && (thunder -= dt) < 0) events.push('thunder');
      return events;
    },
  };
}
