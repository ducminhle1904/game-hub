// Bot rước kiệu: chia người giữ kiệu và người chặn quái, chọn con đáng đánh, đứng chắn phía trước để quái không chạm vòng bám. Trả true là đã lo xong lượt này.
import { CLASSES, KIEU, MOVE } from '../../shared/config.ts';
import { boulderLane, linkOf, rolled } from '../../shared/kieu.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, ObjDef, V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import type { Game } from '../game.ts';
import type { Kieu } from '../kieu.ts';
import type { Player } from '../player.ts';
import type { Foe } from '../sim.ts';

/** Cách chơi khi đo (tools/kieu.ts): share = chia việc, near = ai cũng đánh con gần nhất, hết quái mới về kiệu. */
export const TACTIC: { mode: 'share' | 'near'; /** ép nhánh ở ngã rẽ, trống = xen kẽ theo hạt */ fork?: 0 | 1 } = { mode: 'share' };
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
/** đứng cách kiệu tối đa chừng này để vẫn tính là giữ */ const LEASH = KIEU.near - 0.35, /** kiệu đang bị giữ thì được ra xa tới đây: gần đủ để về kịp lúc nó đi lại */ LOOSE = 6;
const ruleOf = (g: Game) => g.parts.list.find((x) => x.constructor.name === 'Kieu') as Kieu;
/** phòng này đang rước kiệu */
export const escorting = (g: Game, r: FloorRoom | null): boolean => !!r && !!g.floor.kieu?.rooms.includes(r.id) && !!r.waves && !ruleOf(g).arrived;

/** Người giữ kiệu: trị liệu hay tướng bắn xa trước, vì đứng yên một chỗ vẫn đánh được. */
export function keeper(team: readonly Player[]): Player | undefined {
  const rank = (p: Player) => (CLASSES[p.cls].tie ? 0 : CLASSES[p.cls].melee ? 2 : 1);
  return [...team].sort((a, b) => rank(a) - rank(b) || a.id - b.id)[0];
}
/** Tướng bắn xa nào cũng đánh được ngay trong quầng nên đều ở lại cho kiệu đi nhanh; cả nhóm toàn cận chiến thì một người giữ. */
const keeps = (b: Bot): boolean => !CLASSES[b.p.cls].melee || keeper(b.team()) === b.p;
/** điểm trừ thêm lúc chọn quái: con đang kéo dây, đang bám, sắp tới kiệu thì đánh trước */
export function weigh(b: Bot, f: Foe): number {
  const k = b.g.kieu;
  if (TACTIC.mode === 'near' || !k || !escorting(b.g, b.g.active)) return 0;
  const d = dist(f, k), mine = keeps(b), post = f.kind === 'shooter' || f.kind === 'caster';
  // lính bắn xa gác ven đường là thứ làm cả nhóm mất máu nhiều nhất: người chặn đi dẹp trước, người giữ bắn tới được thì cũng bắn
  const far = post ? (mine ? d * 0.3 : -5) : mine ? d * 0.8 : Math.max(0, d - 3) * 0.6;
  return (f.ai.rope ? -9 : f.ai.aim !== undefined ? -6 : f.ai.cling ? -5 : 0) + far;
}
/** Hết quái thì về đi cạnh kiệu. true = đang đi về. */
export function stroll(b: Bot): boolean {
  const k = b.g.kieu!, i = b.team().indexOf(b.p), a = i * 2.4;
  b.go(k.x + Math.sin(a) * 2.2, k.z + Math.cos(a) * 2.2, 0.8);
  return true;
}
/** Sau khi đã chọn đòn: người giữ kiệu không bước ra khỏi quầng; đang đứng ngoài thì quay lại. Yếu máu chạy đi nhặt tim thì thả cho đi, không thì nó đứng khựng ở mép mãi. */
export function leash(b: Bot, r: FloorRoom): void {
  const g = b.g, k = g.kieu;
  if (TACTIC.mode === 'near' || !k || !escorting(g, r) || !keeps(b) || b.fetchAt === g.now || g.now < b.looseUntil) return;
  // kiệu đang bị giữ thì đứng chôn chân cạnh nó cũng vô ích: được bước ra xa hơn mà đánh và né, miễn chưa đủ quái để kéo nó lùi
  const held = ruleOf(g).clinging();
  // bắn xa mà đi một mình: không có ai đỡ phía trước nên không đứng chắn, và lùi xa hơn lúc kiệu bị giữ
  const lone = b.team().length === 1 && !CLASSES[b.p.cls].melee, free = held.length > 0 && held.filter((f) => f.ai.cling).length < KIEU.crowd, rope = free ? (lone ? LOOSE * 1.6 : LOOSE) : LEASH;
  const o = b.out, m = b.p.m, d = dist(m, k), x = m.x + o.mx * 0.5, z = m.z + o.mz * 0.5;
  if (Math.hypot(x - k.x, z - k.z) <= rope) { if (!free && !lone && !o.mx && !o.mz) front(b, d); return; }
  const { ax, az, yaw } = o;
  // ra tới mép thì đi dọc mép, xa hơn nữa thì về hẳn
  if (d > rope + 0.35) b.go(k.x, k.z, 2.5);
  else {
    const nx = (m.x - k.x) / (d || 1), nz = (m.z - k.z) / (d || 1), out = o.mx * nx + o.mz * nz;
    o.mx -= out * nx; o.mz -= out * nz;
    if (!g.world.free(m.x + o.mx * 0.5, m.z + o.mz * 0.5, MOVE.radius)) {
      // một mình mà con kéo dây khuất sau đá, lối vòng lại nằm ngoài quầng: thả cho đi vòng, không thì đứng chôn chân mãi
      if (lone && free) { b.looseUntil = g.now + 3; o.mx += out * nx; o.mz += out * nz; } else o.mx = o.mz = 0;
    }
  }
  o.ax = ax; o.az = az; o.yaw = yaw;
}
/** rảnh chân thì ra đứng chắn phía có quái: quái dừng ở tầm đánh của nó, ngoài vòng bám */
function front(b: Bot, d: number): void {
  const k = b.g.kieu!, m = b.p.m, o = b.out;
  let near: Foe | null = null;
  for (const f of b.g.foes.values()) if (!f.dead && f.kind !== 'shooter' && f.kind !== 'caster' && (!near || dist(f, k) < dist(near, k))) near = f;
  if (!near) { if (d > 2.6) { const { ax, az, yaw } = o; b.go(k.x, k.z, 2.4); o.ax = ax; o.az = az; o.yaw = yaw; } return; }
  const l = dist(near, k) || 1, x = k.x + ((near.x - k.x) / l) * LEASH, z = k.z + ((near.z - k.z) / l) * LEASH, far = Math.hypot(x - m.x, z - m.z);
  if (far < 0.5 || l < 2) return;
  const { ax, az, yaw } = o;
  b.go(x, z, 0.3); o.ax = ax; o.az = az; o.yaw = yaw;
}

/** Đường đá đang lăn, để bot né như né vùng báo. */
export function rockLanes(g: Game): { x: number; z: number; shape: { k: 'line'; l: number; w: number }; yaw: number; sec: (p: V2) => number }[] {
  if (!g.floor.kieu) return [];
  return ruleOf(g).rocks.map((k) => {
    const at = rolled(k.t, g.now), x = k.x + Math.sin(k.yaw) * at, z = k.z + Math.cos(k.yaw) * at;
    return { x, z, yaw: k.yaw, shape: boulderLane(k.len - at), sec: (p) => Math.max(0, dist(p, { x, z }) - KIEU.boulder.r) / KIEU.boulder.speed };
  });
}
/** tới sát món rồi bấm E */
function press(b: Bot, o: ObjDef): void { if (b.go(o.x, o.z, 1.4)) { b.face(o.x, o.z); b.tap(BTN.USE); } }

/** Ngoài phần đánh: Chân Đèo, câu đố mâm đá, chọn nhánh ở ngã rẽ. */
export function play(b: Bot): boolean {
  const g = b.g, K = g.floor.kieu;
  if (!K || b.p.life !== 'up') return false;
  const rule = ruleOf(g), r = g.active, me = b.team().indexOf(b.p);
  if (!r) {
    if (rule.leg !== 0) return false;
    // lính giữ đường thì hạ nó đã, rồi đi cạnh kiệu tới cổng
    if (rule.clinging().length) b.fight(g.room(K.rooms[0])); else stroll(b);
    return true;
  }
  if (r.puzzle?.kind === 'turntable') {
    const z = r.puzzle, turns = z.turns.map((t) => ({ t, o: g.obj(t.obj) }));
    const wrong = turns.find(({ t, o }) => o.st === 0 && linkOf(t, o.v) !== 'right');
    // người đầu tiên đi xoay hết mâm rồi mới về kiệu, người khác đứng sẵn cạnh kiệu nhưng đợi: kiệu tới mâm chưa khớp thì tự dừng
    if (me === 0 && wrong) press(b, wrong.o); else stroll(b);
    return true;
  }
  const F = K.fork, sign = g.obj(F.turn), want = TACTIC.fork ?? ((g.seed & 1) as 0 | 1);
  if (rule.leg !== F.leg || r.id !== sign.room || sign.st !== 0 || sign.v === want || me !== 0) return false;
  if (b.dodge()) return true;
  press(b, sign);
  return true;
}
