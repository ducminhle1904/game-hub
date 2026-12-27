// Mọi số cân bằng của game.
export const TICK = 60, DT = 1 / TICK;
/** một snapshot mỗi 3 tick = 20 Hz */ export const SNAP_EVERY = 3;
/** 6 tick gộp một tin = 10 tin mỗi giây: hạn mức Cloudflare tính theo tin gửi lên. Bấm hoặc nhả nút thì gửi ngay. */
export const BATCH = 6;
export const INTERP = 0.12;
export const MAX_PLAYERS = 4, AWAY_GRACE = 90;
/** Độ cong lúc vẽ: hạ y theo bình phương khoảng cách ngang tới camera. Luật chơi vẫn phẳng. */
export const BEND = 0.0024;

export const BODY = { r: 0.38, h: 1.7, eye: 1.35, muzzle: 1.15 };
export const MOVE = { walk: 3.6, run: 6.2, aim: 2.6, accel: 34, brake: 26, air: 9, jump: 5.6, gravity: 14, /** dốc hơn mức này (dy/dx) thì trượt xuống */ steep: 1.15 };
export const VITALS = {
  max: 100, /** giây cạn bình oxy khi ở ngoài trại */ o2Out: 210, /** đầy lại mỗi giây ở trại */ o2In: 35,
  /** máu hồi mỗi giây ở trại */ hpIn: 12, /** giây không bị đánh thì hồi chậm ở ngoài */ calm: 8, hpCalm: 3,
};
export const DOWN = { help: 2.5, range: 2, hp: 40, o2: 35, /** giây tự tỉnh ở trại */ wake: 12 };
export const GUN = { every: 0.2, dmg: 20, cost: 5, range: 55, /** pin hồi mỗi giây, sau khi ngưng bắn */ regen: 26, rest: 0.7, spread: 0.006 };
export const CORE = {
  r: 0.55, grab: 1.7,
  /** hệ số tốc độ: kéo một mình, khiêng đôi */ drag: 0.42, duo: 0.72,
  /** kéo một mình: lõi lê phía sau cách người */ trail: 1.5,
  /** khiêng đôi: hai người đứng cách nhau; ngoài khoảng này thì bị ghì lại và cộng sức căng */ near: 1.5, far: 2.6, rest: 2,
  /** sức căng mỗi giây cho mỗi mét lệch; hồi mỗi giây */ pull: 1.1, ease: 0.8,
  /** thả ra: lăn theo dốc */ roll: 9, friction: 0.7, /** ma sát nghỉ (m/s²): dốc thoải thì nằm yên, đang lăn thì có lúc dừng hẳn */ hold: 1.2, bounce: 0.25,
  /** đặt vào ổ khi cách ổ chừng này */ dock: 2.2,
};
export const FOE = {
  r: 0.55, h: 1.1, hp: 60, dmg: 18, speed: 4.4, wander: 1.1, sight: 12, leash: 26,
  /** bắt đầu ra đòn khi cách */ reach: 2.4, /** giây báo trước, luật chung: không dưới 0,5 */ tele: 0.6, lunge: 0.28, lungeSpeed: 13, rest: 1.1, stagger: 0.25,
  perNest: 3, /** giây sinh lại khi không ai ở gần */ respawn: 45, respawnClear: 24,
};
