// Dựng bản đồ hành tinh Rêu, tất định từ hạt giống. Không three.js, không DOM: server cũng gọi.
// Trại ở gốc toạ độ, bốn lối mòn toả ra: khoang rơi (lõi lò) và ba nơi khó giữ ba phần Tàu Nhảy. Hạt giống lật gương và đổi chỗ ba nơi đó.
import { clamp, rng, smooth } from '@hub/core/math.ts';
import { NODES, PLACES, SITES } from './data.ts';
import type { LoadId, NodeId, PlaceId, SiteId } from './data.ts';
import type { Place, V2 } from './types.ts';

/** m: tên node trong GLB của homebound; r: độ, 0 nhìn về +Z; y luôn lấy từ height() */
export interface Placed extends V2 { m: string; r: number; s: number }
export interface Circle extends V2 { r: number; /** cao hơn mặt đất chừng này, thấp hơn thì nhảy qua được */ h: number; /** cây: chặn người nhưng camera đi xuyên, thân cây tự tan */ soft?: boolean }
/** tường hộp song song trục, nửa cạnh hx, hz; cao từ sàn tới h */
export interface Box extends V2 { hx: number; hz: number; h: number }
export interface Node extends V2 { k: NodeId; r: number; s: number }
export interface Nest extends V2 { k: 'gai' | 'bay'; n: number }
export interface MapData {
  place: Place; seed: number;
  height(x: number, z: number): number;
  /** cách lối mòn gần nhất bao xa */ pathDist(x: number, z: number): number;
  /** không ra khỏi đây; đất phẳng hết từ `rim` thì dựng vách */ radius: number; rim: number;
  spawns: V2[]; solids: Circle[]; walls: Box[];
  paths: V2[][];
  /** đầm nước: trong vòng r mà đất thấp hơn y là lội */ water: (V2 & { r: number; y: number }) | null;
  /** ổ cắm lõi ở trại, bệ Tàu Nhảy, kho, cửa khoang ngủ */ dock: V2; pad: V2; store: V2; bed: V2;
  /** chỗ từng món nặng lúc đầu */ loads: Record<LoadId, V2>;
  nests: Nest[]; nodes: Node[]; plots: V2[];
  /** chỗ dựng từng công trình; r độ, rad: bán kính cản */ sites: Record<SiteId, V2 & { r: number; rad: number; h: number }>;
  /** đá chắn, hạt nổ phá được */ rocks: Circle[]; caches: V2[];
  /** ba nơi khó; dir: hướng (rad) từ tâm ra cửa vào */ spots: Record<PlaceId, V2 & { dir: number }>;
  /** đồ đứng yên có sẵn: khoang, xác khoang, trại cũ, Rùa Núi */ props: Placed[];
  /** cây, cỏ, đá trang trí */ flora: Placed[];
}
/** bán kính trại: trong này có oxy */ export const CAMP_R = 18;
export const WORLD_R = 150, RIM = 138;
/** bán kính gờ miệng hố của trại cũ; đầm nước */ export const CRATER = 15, POND = 19, WATER_Y = -0.45;

/** [bán kính cản, cao] của đồ có sẵn */
const RADIUS: Record<string, [number, number]> = { pod: [1.85, 3.2], wreck: [1.85, 3.2], crate: [0.6, 0.9], jar: [0.25, 0.6], ruinDome: [3.6, 4], ruinPod: [1.8, 2.6], ruinMast: [0.6, 5], store: [1.1, 1.2] };
/** Mai rùa: ba tầng tròn, đứng lên được từng tầng. Nhảy thường không tới tầng một. */
export const SHELL: readonly [number, number][] = [[6.4, 2.6], [5, 3.8], [3.4, 4.7]];

const seg = (list: readonly V2[], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 0; i + 1 < list.length; i++) {
    const a = list[i], b = list[i + 1], dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
};

export function buildMap(seed: number): MapData {
  const rand = rng(seed), ph = Array.from({ length: 8 }, () => rand() * Math.PI * 2), flip = rand() < 0.5 ? -1 : 1;
  const at = (x: number, z: number): V2 => ({ x: x * flip, z }), line = (...l: [number, number][]) => l.map(([x, z]) => at(x, z));
  const paths = [
    line([0, -4], [2, -16], [8, -30], [22, -40], [36, -34], [42, -46]),
    line([-5, -0.5], [-18, -4], [-38, -26], [-62, -30], [-88, -52]),
    line([-3, 4], [-4, 15], [-16, 32], [-40, 46], [-50, 66], [-70, 80]),
    line([4, -1], [19, -1], [42, 24], [62, 28], [86, 62]),
  ];
  // ba nơi khó đổi chỗ cho nhau
  const order: PlaceId[] = PLACES.map((p) => p.id);
  for (let i = 2; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const spots = Object.fromEntries(order.map((id, i) => {
    const l = paths[i + 1], c = l[l.length - 1], p = l[l.length - 2];
    return [id, { ...c, dir: Math.atan2(p.x - c.x, p.z - c.z) }];
  })) as MapData['spots'];
  const { old, swamp, turtle } = spots, end = paths[0][5];
  const pathDist = (x: number, z: number) => Math.min(seg(paths[0], x, z), seg(paths[1], x, z), seg(paths[2], x, z), seg(paths[3], x, z));
  const ridgeAt = at(14, -35), flats: [V2, number][] = [[end, 6], [old, 18], [swamp, 15], [turtle, 8]];

  const height = (x: number, z: number): number => {
    const r = Math.hypot(x, z), p = pathDist(x, z);
    const hills = Math.sin(x * 0.09 + ph[0]) * Math.cos(z * 0.08 + ph[1]) * 1.9 + Math.sin(x * 0.19 + z * 0.13 + ph[2]) * 0.8 + Math.sin(z * 0.31 - x * 0.22 + ph[3]) * 0.3
      + Math.sin(x * 0.031 + ph[6]) * Math.sin(z * 0.036 + ph[7]) * 2.6 * smooth(40, 70, r) + 1.1;
    let open = smooth(CAMP_R - 1, CAMP_R + 12, r); // trại và các nơi đến bằng phẳng
    for (const [c, k] of flats) open *= smooth(k, k + 9, Math.hypot(x - c.x, z - c.z));
    let h = hills * open * (0.35 + 0.65 * smooth(2, 9, p));
    h += 3 * Math.exp(-((x - ridgeAt.x) ** 2 + (z - ridgeAt.z) ** 2) / 70); // sống đồi: buông đồ ở đây là lăn về phía cũ
    const od = Math.hypot(x - old.x, z - old.z);
    if (od < CRATER + 7) { // miệng hố quanh trại cũ, hở đúng một cửa
      const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(x - old.x, z - old.z) - old.dir), Math.cos(Math.atan2(x - old.x, z - old.z) - old.dir)));
      h += 6.5 * Math.exp(-((od - CRATER) ** 2) / 4.4) * smooth(0.2, 0.36, turn);
    }
    const sd = Math.hypot(x - swamp.x, z - swamp.z);
    if (sd < POND) h += -1.5 * (1 - smooth(5, POND - 2, sd)) + 1.35 * Math.exp(-(sd * sd) / 12); // đáy đầm, gò giữa đầm
    return h + 11 * smooth(RIM, WORLD_R + 3, r) + Math.sin(x * 1.3 + ph[4]) * Math.sin(z * 1.1 + ph[5]) * 0.04;
  };

  const props: Placed[] = [], solids: Circle[] = [];
  const put = (m: string, x: number, z: number, r: number) => { props.push({ m, x, z, r, s: 1 }); const k = RADIUS[m]; if (k) solids.push({ x, z, r: k[0], h: k[1] }); };
  const deg = (rad: number) => (rad * 180) / Math.PI;
  /** đồ quanh một nơi: góc tính từ cửa vào, quãng từ tâm */
  const around = (c: V2 & { dir: number }, m: string, turn: number, d: number, face: number) => put(m, c.x + Math.sin(c.dir + turn) * d, c.z + Math.cos(c.dir + turn) * d, deg(c.dir) + face);
  const pod = at(0, 11), store = at(3.7, 9), bed = at(0, 8.6), pad = at(12, -9);
  put('pod', pod.x, pod.z, 180); put('store', store.x, store.z, 180 + 20 * flip);
  put('wreck', end.x + 3.4 * flip, end.z - 2.6, 300 * flip); put('crate', end.x - 3 * flip, end.z - 2.4, 30); put('jar', end.x + 0.4 * flip, end.z + 3, 0);
  around(old, 'ruinDome', 2.7, 7.5, 0); around(old, 'ruinPod', -2.1, 7, 60); around(old, 'ruinMast', 1.5, 8, 0); around(old, 'crate', 2, 4.5, 20); around(old, 'crate', -1.3, 6.5, 70); around(old, 'jar', -2.8, 4, 0);
  props.push({ m: 'turtle', x: turtle.x, z: turtle.z, r: deg(turtle.dir), s: 1 });
  for (const [r, h] of SHELL) solids.push({ x: turtle.x, z: turtle.z, r, h });
  solids.push({ x: turtle.x + Math.sin(turtle.dir) * 7.6, z: turtle.z + Math.cos(turtle.dir) * 7.6, r: 1.3, h: 1.7 }); // đầu rùa

  // hai mốc cao do cảnh vẽ: cây trên lưng rùa, cột bào tử sau đầm (cảnh đặt đúng hai chỗ này)
  solids.push({ x: turtle.x - Math.sin(turtle.dir) * 4.4, z: turtle.z - Math.cos(turtle.dir) * 4.4, r: 0.9, h: 14, soft: true }, { x: swamp.x - Math.sin(swamp.dir) * (POND + 7), z: swamp.z - Math.cos(swamp.dir) * (POND + 7), r: 3, h: 30 });

  const rocks: Circle[] = [-2.7, 0, 2.7].map((k) => ({ x: old.x + Math.sin(old.dir) * CRATER + Math.cos(old.dir) * k, z: old.z + Math.cos(old.dir) * CRATER - Math.sin(old.dir) * k, r: 1.75, h: 3.4 }));
  const mid = (l: V2[], i: number, side: number) => { const a = l[i], b = l[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z); return { x: (a.x + b.x) / 2 - ((b.z - a.z) / d) * side, z: (a.z + b.z) / 2 + ((b.x - a.x) / d) * side }; };
  const site = (p: V2, r: number, rad: number, h: number) => ({ ...p, r, rad, h });
  const sites = {
    bench: site(at(-5, -6.5), 40 * flip, 1, 1), dome: site(at(-9.8, 7.2), 118 * flip, 4, 4.5), garden: site(at(10.5, 9), -140 * flip, 2.5, 3), shield: site(at(-10.5, -9.5), 45 * flip, 1.2, 2.6),
    radar: site(at(6, 14.5), 200 * flip, 1.15, 3.6), pump1: site(mid(paths[1], 2, 3.2), 0, 0.7, 2.2), pump2: site(mid(paths[2], 3, 3.2), 0, 0.7, 2.2), pump3: site(mid(paths[3], 1, 3.2), 0, 0.7, 2.2),
    frame: site(pad, -50 * flip, 2.4, 6), fuel: site(pad, -50 * flip, 2.4, 6),
  } satisfies MapData['sites'];
  const plots = [0, 1, 2, 3, 4, 5].map((i) => at(7.4 + (i % 3) * 2.1, i < 3 ? 2.6 : 4.8));

  // ── mạch tài nguyên: đứng ngoài lối, không chồng nhau ──
  const nodes: Node[] = [];
  const near = (x: number, z: number, d: number) => nodes.some((n) => Math.hypot(n.x - x, n.z - z) < d);
  const taken = (x: number, z: number, r: number, gap: number) => solids.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + gap) || rocks.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + gap)
    || SITES.some((s) => s.id.startsWith('pump') && Math.hypot(sites[s.id].x - x, sites[s.id].z - z) < 1 + r + gap);
  const slope = (x: number, z: number) => Math.hypot(height(x + 0.5, z) - height(x - 0.5, z), height(x, z + 0.5) - height(x, z - 0.5));
  const sow = (k: NodeId, n: number, c: V2, r0: number, r1: number) => {
    for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0)), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, r = Math.hypot(x, z);
      if (r < CAMP_R + 1.5 || r > RIM - 4 || pathDist(x, z) < 1.7 || taken(x, z, 0.6, 1.2) || near(x, z, 3) || slope(x, z) > 0.75 || Math.hypot(x - swamp.x, z - swamp.z) < POND - 3 && k !== 'lamp') continue;
      nodes.push({ k, x, z, r: Math.floor(rand() * 360), s: 0.85 + rand() * 0.4 }); i++;
    }
  };
  const O = { x: 0, z: 0 };
  sow('scrap', 5, O, 20, 30); sow('scrap', 6, end, 4, 14); sow('scrap', 5, old, 2, 11); sow('scrap', 6, O, 40, 110);
  sow('fiber', 9, O, 20, 40); sow('fiber', 14, O, 40, 115); sow('ore', 7, O, 26, 48); sow('ore', 16, O, 48, 120);
  sow('crystal', 4, turtle, 10, 24); sow('crystal', 11, O, 62, 126); sow('hop', 3, O, 30, 60); sow('hop', 3, turtle, 9, 22);
  sow('lamp', 4, swamp, 9, 24); sow('lamp', 3, O, 30, 90); sow('boom', 3, O, 34, 70); sow('boom', 2, old, 20, 32); sow('berry', 9, O, 24, 100);
  for (const n of nodes) if (n.k === 'ore' || n.k === 'crystal' || n.k === 'scrap') solids.push({ x: n.x, z: n.z, r: 0.55 * n.s, h: 0.8 * n.s });

  const nest = (p: V2, k: Nest['k'], n: number): Nest => ({ ...p, k, n });
  const nests = [nest(at(13, -24), 'gai', 2), nest(at(30, -43), 'gai', 3)];
  for (const [i, id] of order.entries()) {
    const c = spots[id], out = id === 'old' ? 24 : id === 'swamp' ? 21 : 15;
    nests.push(nest({ x: c.x + Math.sin(c.dir + 0.35) * out, z: c.z + Math.cos(c.dir + 0.35) * out }, 'gai', 3), nest(mid(paths[i + 1], paths[i + 1].length - 2, -9), 'bay', 2));
    if (id === 'swamp') nests.push(nest({ x: c.x - Math.sin(c.dir) * 13, z: c.z - Math.cos(c.dir) * 13 }, 'bay', 3));
  }
  const caches: V2[] = [];
  for (let tries = 0; caches.length < 3 && tries < 600; tries++) {
    const a = rand() * Math.PI * 2, d = 55 + rand() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (pathDist(x, z) < 14 || taken(x, z, 0.8, 1.5) || near(x, z, 2.5) || slope(x, z) > 0.6 || Math.hypot(x - swamp.x, z - swamp.z) < POND || caches.some((c) => Math.hypot(c.x - x, c.z - z) < 50)) continue;
    caches.push({ x, z });
  }

  // ── cây cỏ trang trí ──
  const flora: Placed[] = [], clearings: [V2, number][] = [[end, 7], [old, CRATER + 3], [turtle, 9.5], [swamp, 5]];
  /** n món thuộc `ms`, cách lối mòn ít nhất `clear`; rad > 0 thì cản đường (nhân với cỡ) */
  const scatter = (ms: string[], n: number, clear: number, s0: number, s1: number, rad: number, tall: number, far = WORLD_R - 1.5) => {
    for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt((CAMP_R + 1.5) ** 2 + rand() * (far * far - (CAMP_R + 1.5) ** 2)), x = Math.cos(a) * d, z = Math.sin(a) * d, s = s0 + rand() * (s1 - s0), m = ms[Math.floor(rand() * ms.length)], r = Math.floor(rand() * 360);
      if (d > RIM - 1 && d < WORLD_R - 3.5) continue; // sườn vách để trống, đồ chỉ mọc dưới chân và trên đỉnh
      if (pathDist(x, z) < clear + rad * s || clearings.some(([c, k]) => Math.hypot(x - c.x, z - c.z) < k + rad * s) || taken(x, z, rad * s, rad ? 1.1 : 0.2) || near(x, z, rad ? 1.6 + rad * s : 1.3)
        || caches.some((c) => Math.hypot(c.x - x, c.z - z) < 2.2) || rad && nests.some((c) => Math.hypot(c.x - x, c.z - z) < 2)) continue;
      if (rad && Math.hypot(x - swamp.x, z - swamp.z) < POND - 3 && m.startsWith('rock')) continue;
      flora.push({ m, x, z, r, s }); i++;
      if (rad) solids.push({ x, z, r: rad * s, h: tall * s, soft: !m.startsWith('rock') });
    }
  };
  scatter(['swirl1', 'swirl2', 'lightTree1', 'lightTree2'], 330, 2.4, 0.75, 1.55, 0.34, 4);
  scatter(['rock1', 'rock2', 'rock3', 'rock4'], 140, 2.2, 0.6, 2.4, 0.75, 1);
  // cây nhỏ không mọc trên vách
  scatter(['fern'], 330, 1.6, 0.7, 1.4, 0, 0, RIM - 1);
  scatter(['reed'], 380, 1.3, 0.7, 1.3, 0, 0, RIM - 1);
  scatter(['bulb'], 190, 1.5, 0.7, 1.3, 0, 0, RIM - 1);

  return {
    place: 'reu', seed, height, pathDist, radius: WORLD_R, rim: RIM, paths, props, flora, solids, walls: [], water: { x: swamp.x, z: swamp.z, r: POND, y: WATER_Y },
    dock: { x: 0, z: 0 }, pad, store, bed, loads: { core: end, nose: { x: old.x, z: old.z }, engine: { x: swamp.x, z: swamp.z }, cell: { x: turtle.x, z: turtle.z } },
    spawns: [at(-1.8, 6.6), at(1.8, 6.6), at(-3.4, 5.2), at(3.4, 5.2)], nests, nodes, plots, sites, rocks, caches, spots,
  };
}
/** số lần đào lúc đầu của mọi mạch */
export const freshNodes = (m: MapData): string => m.nodes.map((n) => NODES.find((k) => k.id === n.k)!.units).join('');
