import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { config } from 'dotenv';
import express from 'express';
import jwt from 'jsonwebtoken';
import { difficultyFor, MAX_NEAR_MISS_BONUS, TURN_HOLD_MS } from '../game/engine.js';
import { openDatabase } from './database.js';
import { installRooms } from './rooms.js';

const PLAYER_COOKIE = 'sseudam_player';
const PLAYER_AGE_MS = 365 * 24 * 60 * 60 * 1_000;

function sessionSecret() {
  if (process.env.JWT_SECRET?.length >= 32) return process.env.JWT_SECRET;
  if (process.env.DB_HOST || process.env.NODE_ENV === 'production' || process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET에는 32자 이상의 무작위 값을 지정해야 합니다.');
  }
  if (process.env.SQLITE_PATH === ':memory:') return randomBytes(48).toString('hex');

  const path = process.env.SQLITE_PATH
    ? resolve(process.env.SQLITE_PATH + '.key')
    : resolve('data/session-key');
  mkdirSync(dirname(path), { recursive: true });
  try {
    writeFileSync(path, randomBytes(48).toString('hex'), { mode: 0o600, flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return readFileSync(path, 'utf8');
}

function cookieOptions(req) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure || process.env.COOKIE_SECURE === 'true',
    path: '/',
  };
}

function readCookie(req, name) {
  return req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(name + '='))?.slice(name.length + 1);
}

function verifyToken(token, secret, issuer) {
  if (typeof token !== 'string') return null;
  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'], issuer });
  } catch {
    return null;
  }
}

function normalizedNickname(value) {
  const nickname = typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  return nickname.length >= 2 && nickname.length <= 20 && !/[\p{Cc}\p{Cf}]/u.test(nickname) ? nickname : '';
}

function timeForDb(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 23).replace('T', ' ');
}

export async function createApi() {
  config({ quiet: true });
  const secret = sessionSecret();
  const db = await openDatabase();
  const api = express();
  api.disable('x-powered-by');

  if (process.env.TRUST_PROXY === '1') api.set('trust proxy', 1);
  api.use('/api', express.json({ limit: '8kb' }), (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin');
      if (origin && !['http://' + req.get('host'), 'https://' + req.get('host')].includes(origin)) {
        return res.status(403).json({ message: '같은 사이트에서 다시 시도해 주세요.' });
      }
    }
    next();
  });

  async function nicknameBest(playerId, nickname) {
    const [record] = await db.all(
      'SELECT MAX(score) AS score FROM nickname_games WHERE player_id = ? AND nickname = ? AND ended_at IS NOT NULL',
      playerId, nickname,
    );
    return record.score ?? null;
  }

  api.get('/api/cats', async (_req, res) => {
    res.json(await db.all(
      'SELECT id, name, personality, signal_offset_ms AS signalOffsetMs, fake_from_stage AS fakeFromStage, score_multiplier AS scoreMultiplier FROM cats WHERE id = 1',
    ));
  });

  api.get('/api/spaces', async (_req, res) => {
    res.json(await db.all('SELECT id, name, image_key AS imageKey FROM spaces WHERE id = 1'));
  });

  api.get('/api/nickname/me', async (req, res) => {
    const player = verifyToken(readCookie(req, PLAYER_COOKIE), secret, 'sseudam-player');
    if (!player?.sub) return res.status(204).end();
    const [game] = await db.all(
      'SELECT nickname FROM nickname_games WHERE player_id = ? ORDER BY id DESC LIMIT 1', player.sub,
    );
    if (!game) return res.status(204).end();
    res.json({ nickname: game.nickname, bestScore: await nicknameBest(player.sub, game.nickname) });
  });

  api.post('/api/nickname/games', async (req, res) => {
    const nickname = normalizedNickname(req.body?.nickname);
    if (!nickname) return res.status(400).json({ message: '닉네임은 2~20자로 입력해 주세요.' });

    const player = verifyToken(readCookie(req, PLAYER_COOKIE), secret, 'sseudam-player');
    const playerId = player?.sub || randomUUID();
    const { id } = await db.run(
      'INSERT INTO nickname_games (player_id, nickname, started_at) VALUES (?, ?, ?)',
      playerId, nickname, timeForDb(),
    );
    const playerToken = jwt.sign({}, secret, { subject: playerId, issuer: 'sseudam-player', expiresIn: '365d' });
    res.cookie(PLAYER_COOKIE, playerToken, { ...cookieOptions(req), maxAge: PLAYER_AGE_MS });
    const ticket = jwt.sign({ gameId: id }, secret, { subject: playerId, issuer: 'sseudam-run', expiresIn: '7d' });
    res.status(201).json({ gameId: id, ticket, nickname, bestScore: await nicknameBest(playerId, nickname) });
  });

  async function finishGame(req, res, owner) {
    const gameId = Number(req.params.id);
    const { score, stage } = req.body || {};
    if (!Number.isSafeInteger(gameId) || gameId < 1
        || !Number.isSafeInteger(score) || score < 0
        || !Number.isSafeInteger(stage) || stage < 1) {
      return res.status(400).json({ message: '기록 형식이 올바르지 않아요.' });
    }

    const ownerCondition = 'id = ? AND player_id = ?';
    const [game] = await db.all(
      `SELECT score, stage, started_at, ended_at, nickname FROM nickname_games WHERE ${ownerCondition}`,
      gameId, owner,
    );
    if (!game) return res.status(404).json({ message: '저장할 게임을 찾지 못했어요.' });
    const getBestScore = () => nicknameBest(owner, game.nickname);

    if (game.ended_at) {
      if (game.score !== score || game.stage !== stage) {
        return res.status(409).json({ message: '이미 점수가 확정된 게임이에요.' });
      }
      return res.json({ score, stage, bestScore: await getBestScore() });
    }

    const now = Date.now();
    const elapsed = now - Date.parse(game.started_at.replace(' ', 'T') + 'Z') + 300;
    const completedStages = stage - 1;
    const maxScore = 2 * Math.floor(elapsed / 100) + completedStages * MAX_NEAR_MISS_BONUS;
    const minStageTime = difficultyFor(stage).min + TURN_HOLD_MS;
    if (elapsed < 0 || score > maxScore || completedStages > Math.floor(elapsed / minStageTime)) {
      return res.status(400).json({ message: '이 게임 시간에 가능한 기록을 확인해 주세요.' });
    }

    const { changes } = await db.run(
      `UPDATE nickname_games SET score = ?, stage = ?, ended_at = ? WHERE ${ownerCondition} AND ended_at IS NULL`,
      score, stage, timeForDb(now), gameId, owner,
    );
    if (!changes) {
      const [saved] = await db.all(
        `SELECT score, stage FROM nickname_games WHERE ${ownerCondition} AND ended_at IS NOT NULL`,
        gameId, owner,
      );
      if (!saved || saved.score !== score || saved.stage !== stage) {
        return res.status(409).json({ message: '이미 점수가 확정된 게임이에요.' });
      }
    }
    res.json({ score, stage, bestScore: await getBestScore() });
  }

  api.put('/api/nickname/games/:id', (req, res) => {
    const ticket = verifyToken(req.body?.ticket, secret, 'sseudam-run');
    if (!ticket?.sub || ticket.gameId !== Number(req.params.id)) {
      return res.status(403).json({ message: '이 게임의 저장 권한을 확인하지 못했어요.' });
    }
    return finishGame(req, res, ticket.sub);
  });

  // 계정 없이 닉네임과 기록 날짜·시간으로 한 판씩 랭킹에 올린다.
  api.get('/api/rankings', async (req, res) => {
    if (req.query.catId != null && req.query.catId !== '1') {
      return res.status(400).json({ message: '모찌의 랭킹만 제공돼요.' });
    }
    const rows = await db.all(
      `SELECT id, nickname, score, ended_at AS endedAt FROM nickname_games
       WHERE ended_at IS NOT NULL
       ORDER BY score DESC, ended_at ASC, id ASC LIMIT 20`,
    );
    res.json(rows.map((row, index) => ({
      ...row,
      endedAt: String(row.endedAt).replace(' ', 'T') + 'Z',
      rank: index + 1,
    })));
  });

  installRooms(api, normalizedNickname);

  api.use('/api', (_req, res) => res.status(404).json({ message: '요청한 주소가 없어요.' }));
  api.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status === 400 || error.status === 413 ? error.status : 500;
    if (status === 500) console.error(error.code || error.name || 'API error');
    res.status(status).json({
      message: status === 500 ? '잠시 문제가 생겼어요. 다시 시도해 주세요.' : '요청 형식을 확인해 주세요.',
    });
  });
  return api;
}
