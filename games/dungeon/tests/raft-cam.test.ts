import { describe, expect, it } from 'vitest';
import { RaftCam } from '../client/src/render/raft-cam.ts';
import { RAFT } from '../shared/config.ts';
import { GATES, aimOf, gateOf, rushLeft, type Fork } from '../shared/raft.ts';

describe('camera Ngã Ba Hạc', () => {
  const run = (cam: RaftCam, rig: { yawTo: number }, to: { x: number; z: number; yaw: number } | null, sec: number, fps = 60) => {
    const at = { x: 0, z: 0 }; let dist = 30, step = 0, was = rig.yawTo;
    for (let i = 0; i < sec * fps; i++) { at.x = at.z = 0; dist = cam.update(to, rig, at, 30, 38, 1 / fps); step = Math.max(step, Math.abs(rig.yawTo - was)); was = rig.yawTo; }
    return { at, dist, step: step * fps };
  };
  it('vào thì lùi hết cỡ, nhìn về mũi bè, xoay theo chiều ngắn và không giật; rời thì về đúng như cũ, giữ phần người chơi tự xoay', () => {
    for (const fps of [30, 144]) for (const from of [Math.PI / 4, 6.1, -9]) {
      const cam = new RaftCam(), rig = { yawTo: from }, a = run(cam, rig, { x: 5, z: -7, yaw: 0 }, 3, fps);
      expect(a.dist).toBe(38); expect([a.at.x, a.at.z]).toEqual([5, -7]); expect(Math.cos(rig.yawTo)).toBeCloseTo(1, 6); expect(Math.abs(rig.yawTo - from)).toBeLessThanOrEqual(Math.PI);
      expect(a.step).toBeLessThan(3);
      rig.yawTo += 0.3;
      const b = run(cam, rig, null, 3, fps);
      expect(b.dist).toBe(30); expect([b.at.x, b.at.z]).toEqual([0, 0]); expect(rig.yawTo).toBeCloseTo(from + 0.3, 6);
    }
  });
  it('hết ván lúc đang ở ngã ba: góc xoay trả lại ngay', () => {
    const cam = new RaftCam(), rig = { yawTo: 0.785 };
    run(cam, rig, { x: 0, z: 0, yaw: 0 }, 1); cam.reset(rig);
    expect(rig.yawTo).toBeCloseTo(0.785, 6);
  });
  it('trận trùm: gục hay thắng lúc nào thì góc cũng về đúng như trước trận, đánh lại bao nhiêu lần cũng không dồn', () => {
    for (const back of ['reset', 'release'] as const) for (const sec of [0, 0.4, 1.2, 3]) {
      const cam = new RaftCam(), rig = { yawTo: 0.785 };
      for (let again = 0; again < 3; again++) {
        cam.hold(rig); rig.yawTo = 0.5; // giữ góc ở phía trước mặt trùm
        run(cam, rig, { x: 0, z: 0, yaw: 0 }, sec);
        cam[back](rig); run(cam, rig, null, 3);
        expect(rig.yawTo).toBeCloseTo(0.785, 6);
      }
    }
  });
});

describe('cửa đang nhắm', () => {
  const k: Fork = { at: 24, gate: 0, fake: 1, mid: 26 }, v = RAFT.speed * RAFT.fork.slow;
  it('báo đúng cửa bè sẽ tới nếu cứ đứng yên như vậy, từ mọi chỗ', () => {
    for (let off = -26; off <= 26; off += 2) for (const vx of [-RAFT.fork.steer, 0, RAFT.fork.steer]) for (const dist of [1, 8, 14, 17]) {
      const end = Math.max(-26, Math.min(26, off + (vx * (k.at - RAFT.fork.pull - dist)) / v));
      expect(aimOf(k, { dist, off: k.mid + off }, v, vx)).toBe(gateOf(end));
    }
  });
  it('nước đang chảy nhanh rồi mới chậm lại: tính đủ cả hai đoạn, không báo thiếu quãng lái ngang', () => {
    const fast = RAFT.speed * RAFT.fork.rush, c = { rocks: [], goods: [], end: 0, forks: [{ ...k, at: 24 }, { ...k, at: 48 }] }, dist = 25, left = rushLeft(c, dist);
    expect(left).toBeCloseTo(48 - RAFT.fork.see - dist, 6); expect(rushLeft(c, 1)).toBe(0); expect(rushLeft(c, 48 - RAFT.fork.see)).toBe(0);
    // lái hết cỡ thì đủ giờ sang cửa bên; cứ chia cho tốc độ đang chảy thì tưởng là không kịp
    expect(aimOf(c.forks[1], { dist, off: k.mid }, fast, 2, left)).toBe(2); expect(aimOf(c.forks[1], { dist, off: k.mid }, fast, 0.5, left)).toBe(1);
  });
  it('không ai lái thì bè về giữa dòng chứ không vượt sang cửa bên kia; đã bị hút thì là cửa gần nhất', () => {
    expect(aimOf(k, { dist: 1, off: k.mid + 10 }, v, -RAFT.back)).toBe(1);
    expect(aimOf(k, { dist: 20, off: k.mid + 20 }, v, -RAFT.fork.steer)).toBe(2);
    expect(GATES[aimOf(k, { dist: 20, off: k.mid - 20 }, v, 0)]).toBe(-RAFT.fork.gate);
  });
});
