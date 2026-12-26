-- Người dùng: khách cũng là một dòng, đăng nhập Google thì gắn thêm google_sub. Không lưu email.
CREATE TABLE users (
  id TEXT PRIMARY KEY, google_sub TEXT UNIQUE, name TEXT NOT NULL DEFAULT '', skin INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, seen_at INTEGER NOT NULL
) WITHOUT ROWID;
-- hash = SHA-256 của cookie, lộ bảng này cũng không đăng nhập được
CREATE TABLE sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE saves (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, data TEXT NOT NULL, rev INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
) WITHOUT ROWID;
-- Phòng đang mở, mỗi RoomDO tự giữ dòng của mình
CREATE TABLE rooms (
  game TEXT NOT NULL, code TEXT NOT NULL, host TEXT NOT NULL, players INTEGER NOT NULL, max INTEGER NOT NULL, info TEXT NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (game, code)
) WITHOUT ROWID;
CREATE TABLE matches (id TEXT PRIMARY KEY, game TEXT NOT NULL, kind TEXT NOT NULL, room TEXT NOT NULL, at INTEGER NOT NULL, info TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE match_players (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, at INTEGER NOT NULL, match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE, name TEXT NOT NULL, result TEXT NOT NULL,
  PRIMARY KEY (user_id, at, match_id)
) WITHOUT ROWID;
