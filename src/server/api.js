import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import { config } from 'dotenv';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { MAX_NEAR_MISS_BONUS } from '../game/engine.js';
import { openDatabase } from './database.js';

const SESSION_NAME = 'sseudam_session';
const SESSION_AGE_MS = 7 * 24 * 60 * 60 * 1_000;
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

function readSession(req, secret) {
  const claims = verifyToken(readCookie(req, SESSION_NAME), secret, 'sseudam');
  const id = Number(claims?.sub);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizedNickname(value) {
  const nickname = typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  return nickname.length >= 2 && nickname.length <= 20 && !/[\p{Cc}\p{Cf}]/u.test(nickname) ? nickname : '';
}

function timeForDb(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 23).replace('T', ' ');
}

function authForm(body, signup) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const nickname = normalizedNickname(body?.nickname);
  const passwordLength = Buffer.byteLength(password);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: '이메일 주소를 확인해 주세요.' };
  }
  if (password.length < 8 || passwordLength > 72) {
    return { error: '비밀번호는 8자 이상, 72바이트 이하로 입력해 주세요.' };
  }
  if (signup && !nickname) {
    return { error: '닉네임은 2~20자로 입력해 주세요.' };
  }
  return { email, password, nickname };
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

  const authLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 25,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.' },
  });
  const dummyHash = await bcrypt.hash(randomBytes(16).toString('hex'), 10);

  function authenticate(req, res, next) {
    req.userId = readSession(req, secret);
    if (!req.userId) return res.status(401).json({ message: '로그인 후 이용할 수 있어요.' });
    next();
  }

  function setSession(req, res, id) {
    const token = jwt.sign({}, secret, {
      algorithm: 'HS256',
      subject: String(id),
      issuer: 'sseudam',
      expiresIn: '7d',
    });
    res.cookie(SESSION_NAME, token, { ...cookieOptions(req), maxAge: SESSION_AGE_MS });
  }

  async function bestScore(userId) {
    const [record] = await db.all(
      'SELECT MAX(score) AS score FROM games WHERE user_id = ? AND cat_id = 1 AND ended_at IS NOT NULL',
      userId,
    );
    return record.score ?? null;
  }

  async function nicknameBest(playerId, nickname) {
    const [record] = await db.all(
      'SELECT MAX(score) AS score FROM nickname_games WHERE player_id = ? AND nickname = ? AND ended_at IS NOT NULL',
      playerId, nickname,
    );
    return record.score ?? null;
  }

  api.post('/api/auth/signup', authLimit, async (req, res) => {
    const form = authForm(req.body, true);
    if (form.error) return res.status(400).json({ message: form.error });

    try {
      const hash = await bcrypt.hash(form.password, 10);
      const { id } = await db.run(
        'INSERT INTO users (email, password_hash, nickname) VALUES (?, ?, ?)',
        form.email, hash, form.nickname,
      );
      setSession(req, res, id);
      return res.status(201).json({ id, nickname: form.nickname, bestScore: null });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY' || error.errcode === 2067) {
        return res.status(409).json({ message: '이미 사용 중인 이메일 또는 닉네임이에요.' });
      }
      throw error;
    }
  });

  api.post('/api/auth/login', authLimit, async (req, res) => {
    const form = authForm(req.body, false);
    if (form.error) return res.status(400).json({ message: form.error });
    const [user] = await db.all('SELECT id, password_hash, nickname FROM users WHERE email = ?', form.email);
    const valid = await bcrypt.compare(form.password, user?.password_hash || dummyHash);
    if (!valid || !user) return res.status(401).json({ message: '이메일 또는 비밀번호를 확인해 주세요.' });

    setSession(req, res, user.id);
    res.json({ id: user.id, nickname: user.nickname, bestScore: await bestScore(user.id) });
  });

  api.post('/api/auth/logout', (req, res) => {
    res.clearCookie(SESSION_NAME, cookieOptions(req)).status(204).end();
  });

  api.get('/api/users/me', authenticate, async (req, res) => {
    const [user] = await db.all('SELECT id, nickname FROM users WHERE id = ?', req.userId);
    if (!user) return res.status(401).json({ message: '다시 로그인해 주세요.' });
    res.json({ ...user, bestScore: await bestScore(req.userId) });
  });

  api.get('/api/cats', async (_req, res) => {
    res.json(await db.all(
      'SELECT id, name, personality, signal_offset_ms AS signalOffsetMs, fake_from_stage AS fakeFromStage, score_multiplier AS scoreMultiplier FROM cats WHERE id = 1',
    ));
  });

  api.get('/api/spaces', async (_req, res) => {
    res.json(await db.all('SELECT id, name, image_key AS imageKey FROM spaces WHERE id = 1'));
  });

  api.post('/api/games', authenticate, async (req, res) => {
    if (req.body?.catId !== 1 || req.body?.spaceId !== 1) {
      return res.status(400).json({ message: '모찌의 거실에서 시작해 주세요.' });
    }
    const { id } = await db.run(
      'INSERT INTO games (user_id, cat_id, space_id, started_at) VALUES (?, 1, 1, ?)',
      req.userId, timeForDb(),
    );
    res.status(201).json({ gameId: id });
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

  async function finishGame(req, res, owner, isNickname) {
    const gameId = Number(req.params.id);
    const { score, stage } = req.body || {};
    if (!Number.isSafeInteger(gameId) || gameId < 1
        || !Number.isSafeInteger(score) || score < 0
        || !Number.isSafeInteger(stage) || stage < 1) {
      return res.status(400).json({ message: '기록 형식이 올바르지 않아요.' });
    }

    const table = isNickname ? 'nickname_games' : 'games';
    const ownerColumn = isNickname ? 'player_id' : 'user_id';
    const nicknameColumn = isNickname ? ', nickname' : '';
    const ownerCondition = `id = ? AND ${ownerColumn} = ?`;
    const [game] = await db.all(
      `SELECT score, stage, started_at, ended_at${nicknameColumn} FROM ${table} WHERE ${ownerCondition}`,
      gameId, owner,
    );
    if (!game) return res.status(404).json({ message: '저장할 게임을 찾지 못했어요.' });
    const getBestScore = () => isNickname ? nicknameBest(owner, game.nickname) : bestScore(owner);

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
    if (elapsed < 0 || score > maxScore || completedStages > Math.floor(elapsed / 1_700)) {
      return res.status(400).json({ message: '이 게임 시간에 가능한 기록을 확인해 주세요.' });
    }

    const { changes } = await db.run(
      `UPDATE ${table} SET score = ?, stage = ?, ended_at = ? WHERE ${ownerCondition} AND ended_at IS NULL`,
      score, stage, timeForDb(now), gameId, owner,
    );
    if (!changes) {
      const [saved] = await db.all(
        `SELECT score, stage FROM ${table} WHERE ${ownerCondition} AND ended_at IS NOT NULL`,
        gameId, owner,
      );
      if (!saved || saved.score !== score || saved.stage !== stage) {
        return res.status(409).json({ message: '이미 점수가 확정된 게임이에요.' });
      }
    }
    res.json({ score, stage, bestScore: await getBestScore() });
  }

  api.put('/api/games/:id', authenticate, (req, res) => finishGame(req, res, req.userId, false));
  api.put('/api/nickname/games/:id', (req, res) => {
    const ticket = verifyToken(req.body?.ticket, secret, 'sseudam-run');
    if (!ticket?.sub || ticket.gameId !== Number(req.params.id)) {
      return res.status(403).json({ message: '이 게임의 저장 권한을 확인하지 못했어요.' });
    }
    return finishGame(req, res, ticket.sub, true);
  });

  api.get('/api/games/me', authenticate, async (req, res) => {
    res.json(await db.all(
      `SELECT cats.name AS catName, games.score, games.stage, games.ended_at AS endedAt
       FROM games JOIN cats ON cats.id = games.cat_id
       WHERE games.user_id = ? AND games.ended_at IS NOT NULL
       ORDER BY games.ended_at DESC, games.id DESC LIMIT 20`,
      req.userId,
    ));
  });

  api.get('/api/rankings', async (req, res) => {
    if (req.query.catId != null && req.query.catId !== '1') {
      return res.status(400).json({ message: '모찌의 랭킹만 제공돼요.' });
    }
    const rows = await db.all(
      `SELECT MIN(entries.nickname) AS nickname, MAX(entries.score) AS score
       FROM (
         SELECT users.nickname, games.score
         FROM games JOIN users ON users.id = games.user_id
         WHERE games.cat_id = 1 AND games.ended_at IS NOT NULL
         UNION ALL
         SELECT nickname, score FROM nickname_games WHERE ended_at IS NOT NULL
       ) AS entries
       GROUP BY LOWER(entries.nickname)
       ORDER BY score DESC, nickname ASC LIMIT 20`,
    );
    res.json(rows.map((row, index) => ({ ...row, rank: index + 1 })));
  });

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
