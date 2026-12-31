CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  nickname VARCHAR(20) NOT NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) DEFAULT CHARSET=utf8mb4;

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

CREATE TABLE IF NOT EXISTS games (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  cat_id INT NOT NULL,
  space_id INT NOT NULL,
  score INT NOT NULL DEFAULT 0 CHECK (score >= 0),
  stage INT NOT NULL DEFAULT 1 CHECK (stage >= 1),
  started_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ended_at DATETIME(3),
  INDEX idx_games_ranking (cat_id, score),
  INDEX idx_games_user (user_id, ended_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (cat_id) REFERENCES cats(id),
  FOREIGN KEY (space_id) REFERENCES spaces(id)
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nickname_games (
  id INT PRIMARY KEY AUTO_INCREMENT,
  player_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nickname VARCHAR(20) NOT NULL,
  score INT NOT NULL DEFAULT 0 CHECK (score >= 0),
  stage INT NOT NULL DEFAULT 1 CHECK (stage >= 1),
  started_at DATETIME(3) NOT NULL,
  ended_at DATETIME(3),
  INDEX idx_nickname_games_player (player_id, id),
  INDEX idx_nickname_games_scores (player_id, nickname, ended_at, score)
) DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO cats (id, name, personality, signal_offset_ms) VALUES (1, '모찌', '순둥이', 200);
INSERT IGNORE INTO spaces (id, name, image_key) VALUES (1, '거실', 'living-room');
