CREATE TABLE IF NOT EXISTS cats (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL UNIQUE,
  personality VARCHAR(50) NOT NULL,
  signal_offset_ms INT NOT NULL DEFAULT 0,
  fake_from_stage INT NOT NULL DEFAULT 3,
  score_multiplier DECIMAL(3, 1) NOT NULL DEFAULT 1.0
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS spaces (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL UNIQUE,
  image_key VARCHAR(50) NOT NULL
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nickname_games (
  id INT PRIMARY KEY AUTO_INCREMENT,
  player_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nickname VARCHAR(20) NOT NULL,
  score INT NOT NULL DEFAULT 0 CHECK (score >= 0),
  stage INT NOT NULL DEFAULT 1 CHECK (stage >= 1),
  started_at DATETIME(3) NOT NULL,
  ended_at DATETIME(3),
  mode_id VARCHAR(20) NOT NULL DEFAULT 'classic',
  elapsed_ms INT,
  INDEX idx_nickname_games_player (player_id, id),
  INDEX idx_nickname_games_scores (player_id, nickname, ended_at, score)
) DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO cats (id, name, personality, signal_offset_ms) VALUES (1, '모찌', '순둥이', 200);
INSERT IGNORE INTO spaces (id, name, image_key) VALUES (1, '거실', 'living-room');

CREATE TABLE IF NOT EXISTS party_rankings (
  entry_id VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  mode_id VARCHAR(20) NOT NULL,
  division VARCHAR(12) NOT NULL,
  nickname VARCHAR(180) NOT NULL,
  score INT NOT NULL,
  duration_ms INT NOT NULL,
  ended_at DATETIME(3) NOT NULL,
  INDEX idx_party_rankings_mode (mode_id, division, score, duration_ms, ended_at)
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS park_accounts (
  id CHAR(36) PRIMARY KEY,
  nickname VARCHAR(20) NOT NULL,
  nickname_key VARCHAR(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
  pin_salt CHAR(48) NOT NULL,
  pin_hash CHAR(64) NOT NULL,
  session_id CHAR(36) NOT NULL UNIQUE,
  login_until BIGINT NOT NULL DEFAULT 0,
  login_tries INT NOT NULL DEFAULT 0,
  revision INT NOT NULL DEFAULT 0,
  save_id CHAR(36),
  progress TEXT
);

CREATE TABLE IF NOT EXISTS park_hall (
  player_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  nickname VARCHAR(20) NOT NULL,
  costume TINYINT NOT NULL,
  buddy TINYINT NOT NULL,
  solo TINYINT NOT NULL,
  registered_at BIGINT NOT NULL,
  INDEX idx_park_hall_order (registered_at DESC, player_id)
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS park_wagers (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  verdict VARCHAR(8) NOT NULL
) DEFAULT CHARSET=utf8mb4;
