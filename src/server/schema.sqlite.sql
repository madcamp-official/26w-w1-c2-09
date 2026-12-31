CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  nickname TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cats (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  personality TEXT NOT NULL,
  signal_offset_ms INTEGER NOT NULL DEFAULT 0,
  fake_from_stage INTEGER NOT NULL DEFAULT 3,
  score_multiplier REAL NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS spaces (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  image_key TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cat_id INTEGER NOT NULL REFERENCES cats(id),
  space_id INTEGER NOT NULL REFERENCES spaces(id),
  score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
  stage INTEGER NOT NULL DEFAULT 1 CHECK (stage >= 1),
  started_at TEXT NOT NULL,
  ended_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_games_ranking ON games(cat_id, score);
CREATE INDEX IF NOT EXISTS idx_games_user ON games(user_id, ended_at);

CREATE TABLE IF NOT EXISTS nickname_games (
  id INTEGER PRIMARY KEY,
  player_id TEXT NOT NULL,
  nickname TEXT NOT NULL COLLATE NOCASE,
  score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
  stage INTEGER NOT NULL DEFAULT 1 CHECK (stage >= 1),
  started_at TEXT NOT NULL,
  ended_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_nickname_games_player ON nickname_games(player_id, id);
CREATE INDEX IF NOT EXISTS idx_nickname_games_scores ON nickname_games(player_id, nickname, ended_at, score);

INSERT OR IGNORE INTO cats (id, name, personality, signal_offset_ms) VALUES (1, '모찌', '순둥이', 200);
INSERT OR IGNORE INTO spaces (id, name, image_key) VALUES (1, '거실', 'living-room');
