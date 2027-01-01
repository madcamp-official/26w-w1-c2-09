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

CREATE TABLE IF NOT EXISTS nickname_games (
  id INTEGER PRIMARY KEY,
  player_id TEXT NOT NULL,
  nickname TEXT NOT NULL COLLATE NOCASE,
  score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
  stage INTEGER NOT NULL DEFAULT 1 CHECK (stage >= 1),
  started_at TEXT NOT NULL,
  ended_at TEXT,
  mode_id TEXT NOT NULL DEFAULT 'classic',
  elapsed_ms INTEGER
);

CREATE INDEX IF NOT EXISTS idx_nickname_games_player ON nickname_games(player_id, id);
CREATE INDEX IF NOT EXISTS idx_nickname_games_scores ON nickname_games(player_id, nickname, ended_at, score);

INSERT OR IGNORE INTO cats (id, name, personality, signal_offset_ms) VALUES (1, '모찌', '순둥이', 200);
INSERT OR IGNORE INTO spaces (id, name, image_key) VALUES (1, '거실', 'living-room');

CREATE TABLE IF NOT EXISTS party_rankings (
  entry_id TEXT PRIMARY KEY,
  mode_id TEXT NOT NULL,
  division TEXT NOT NULL,
  nickname TEXT NOT NULL,
  score INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  ended_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_party_rankings_mode
  ON party_rankings(mode_id, division, score, duration_ms, ended_at);

CREATE TABLE IF NOT EXISTS park_accounts (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  nickname_key TEXT NOT NULL UNIQUE,
  pin_salt TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  session_id TEXT NOT NULL UNIQUE,
  login_until INTEGER NOT NULL DEFAULT 0,
  login_tries INTEGER NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL DEFAULT 0,
  save_id TEXT,
  progress TEXT
);

CREATE TABLE IF NOT EXISTS park_hall (
  player_id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  costume INTEGER NOT NULL,
  buddy INTEGER NOT NULL,
  solo INTEGER NOT NULL,
  registered_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_park_hall_order ON park_hall (registered_at DESC, player_id);

CREATE TABLE IF NOT EXISTS park_wagers (
  id TEXT PRIMARY KEY,
  verdict TEXT NOT NULL
);
