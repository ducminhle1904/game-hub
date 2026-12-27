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
export const MOVE = {
  walk: 3.6, run: 6.2, aim: 2.6, accel: 34, brake: 26, air: 9, /** cao 1,24 m: vừa đủ lên bậc hai của Rùa Núi (1,2 m) */ jump: 6, gravity: 14, /** dốc hơn mức này (dy/dx) thì trượt xuống */ steep: 1.15,
  /** nhân tốc độ: ôm thùng, lội nước */ crate: 0.78, wade: 0.62, /** vận tốc lên khi giẫm nấm nhún: cao khoảng 4,6 m */ hop: 11.4,
};
export const VITALS = {
  max: 100, /** giây cạn bình oxy khi ở ngoài trại */ o2Out: 180, /** nâng cấp bình lớn: nhân thời gian */ tank: 1.6, /** đầy lại mỗi giây ở trại, ở trạm oxy */ o2In: 35,
  /** máu hồi mỗi giây ở trại; có nhà vòm thì gấp đôi */ hpIn: 12, /** giây không bị đánh thì hồi chậm ở ngoài */ calm: 8, hpCalm: 3, /** quả mọng */ berryHp: 45, berryO2: 25,
};
/** quanh trạm oxy chừng này mét thì thở được */ export const PUMP_R = 4;
export const DOWN = { help: 2.5, range: 2, hp: 40, o2: 35, /** giây tự tỉnh ở trại */ wake: 12 };
export const GUN = { every: 0.2, dmg: 20, /** nòng tinh thể */ up: 30, cost: 5, range: 55, /** pin hồi mỗi giây, sau khi ngưng bắn */ regen: 26, rest: 0.7, spread: 0.006 };
export const CORE = {
  r: 0.55, grab: 1.7,
  /** hệ số tốc độ: kéo một mình, khiêng đôi */ drag: 0.42, duo: 0.55,
  /** kéo một mình: lõi lê phía sau cách người */ trail: 1.5,
  /** khiêng đôi: hai người đứng cách nhau; ngoài khoảng này thì bị ghì lại và cộng sức căng */ near: 1.5, far: 2.6, rest: 2,
  /** sức căng mỗi giây cho mỗi mét lệch; hồi mỗi giây */ pull: 1.1, ease: 0.8,
  /** thả ra: lăn theo dốc */ roll: 9, friction: 0.7, /** ma sát nghỉ (m/s²): dốc thoải thì nằm yên, đang lăn thì có lúc dừng hẳn */ hold: 1.2, bounce: 0.25,
  /** đặt vào ổ khi cách ổ chừng này; bệ Tàu Nhảy rộng hơn */ dock: 2.2, pad: 4.6,
};

/** Ba lô chứa tổng cộng chừng này món. */ export const PACK = 24;
/** Tầm của phím E tới mép vật. */ export const REACH = 1.5;
/** giây mỗi món khi góp vào công trình */ export const PUT = 0.16;
/** hai người cùng đào một mạch: nhanh gấp chừng này cho mỗi người, và cứ 3 lần đào thì thêm 1 món */ export const TEAM_DIG = 1.5;

/** Một ngày (giây). clock: 0 bình minh, `dusk` bắt đầu tối, `night` tối hẳn, 1 bình minh. */
export const DAY = 900;
export const HOURS = { first: 0.06, dusk: 0.56, night: 0.7, /** từ giờ này, hết đợt tấn công thì ngủ được */ sleep: 0.66 };
/** Bão bào tử: ngày 2 chắc chắn có, sau đó theo tỉ lệ. warn: báo trước (có ra đa thì gấp đôi). Ngoài chỗ trú oxy hao nhân `drain`, đứng trong `huddle` mét với bạn thì nhân `share`. */
export const STORM = { day: 2, clock: 0.36, chance: 0.8, sec: 120, warn: 45, drain: 3, share: 1.6, huddle: 3 };
/** Quái kéo tới trại lúc chập tối, từ đêm 2. warn: báo trước. */
export const RAID = { from: 2, clock: 0.58, warn: 20, base: 4, perDay: 3, perMate: 4, max: 22 };
/** Khiên: quái phải cắn vỡ mới vào được trại. mend: máu mỗi giây khi giữ E ở máy khiên; hồi đầy lúc bình minh. */
export const SHIELD = { hp: 100, bite: 6, mend: 14 };
/** Hâm máy Tàu Nhảy: giữ cần gạt `hold` giây, hâm `warm` giây, quái trong `near` mét thì đứng lại. */
export const LAUNCH = { hold: 1.5, warm: 120, near: 6 };
/** Màn mở đầu. sec: tới lúc nổ. calm: chừng này giây đầu chưa cháy. every: giây giữa hai sự cố, chia theo số người. */
export const SHIP = { sec: 60, calm: 6, every: 9, maxFires: 7, douse: 1.4, patch: 2.2, pod: 1.2, /** cách lửa chừng này thì bỏng */ burn: 1.2, hurt: 14, /** lửa cạnh thùng chừng này giây thì thùng cháy */ crate: 22, /** chỗ thủng hút người về phía nó (m/s²) trong tầm */ suck: 5, suckR: 4 };
/** giây server đứng yên cho đoạn phim */ export const CINE = { crash: 11, liftoff: 12 };
export const LAMP = { r: 6, /** ngày */ life: 1.2, max: 10 };
export const HOP = { r: 0.75, max: 8 };
export const BOOM = { fuse: 0.9, speed: 13, r: 3.6, dmg: 70, self: 20, knock: 6 };
export const ROBOT = { /** giây cứu người */ help: 4, speed: 0.92 };

export const FOE = {
  r: 0.55, h: 1.1, hp: 80, dmg: 24, speed: 4.4, wander: 1.1, sight: 12, leash: 26,
  /** bắt đầu ra đòn khi cách */ reach: 2.4, /** giây báo trước, luật chung: không dưới 0,5 */ tele: 0.6, lunge: 0.28, lungeSpeed: 13, rest: 1.1, stagger: 0.25,
  perNest: 3, /** giây sinh lại khi không ai ở gần */ respawn: 45, respawnClear: 24,
};
/** Quái bay: lượn cao `up`, giữ khoảng `keep`, phun cục nhựa vòng cung (`tele` báo trước rồi `fly` giây tới nơi), để lại vũng `pool` giây. */
export const FLY = { r: 0.5, h: 0.9, up: 2.4, hp: 40, speed: 3.6, sight: 16, keep: 8, tele: 0.7, fly: 0.9, every: 3.2, splash: 1.8, dmg: 18, pool: 4, poolR: 1.6, poolDps: 8 };
/** Nấm Con: ban ngày lẻn vào kho lấy `take` món rồi chạy về kho giấu. Không đánh người. Bắn trúng một phát thì đánh rơi đồ và chạy. */
export const THIEF = { r: 0.4, h: 1, hp: 60, speed: 3.2, flee: 5.6, take: 4, /** giây giữa hai lần, từ ngày 2 */ every: 150, from: 2 };
/** Mẹ Gai: chỉ tới lúc hâm máy tàu. Lao như Gai nhưng to và lâu hơn; cứ `slamEvery` giây giậm một vòng `slam` mét. */
export const BOSS = { r: 1.5, h: 2.8, hp: 900, perMate: 450, dmg: 30, speed: 3.4, reach: 4.2, tele: 0.9, lunge: 0.45, lungeSpeed: 11, rest: 1.6, slamEvery: 9, slam: 6, slamTele: 1.2, slamDmg: 26 };

// Vùng trúng của cú lao, server tính trúng và client vẽ mũi tên chung: tâm người cách đường lao không quá `lungeHalf`.
export const lungeHalf = (r: number) => r + BODY.r + 0.15;
/** quãng tâm quái đi qua, từ bước đầu tới bước cuối (đếm bước như server trừ giờ) */
export function lungeSpan(speed: number, sec: number): { from: number; to: number } {
  let n = 0;
  for (let t = sec; t > 0; t -= DT) n++;
  return { from: speed * DT, to: n * speed * DT };
}
