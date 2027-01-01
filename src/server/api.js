import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { config } from 'dotenv';
import express from 'express';
import jwt from 'jsonwebtoken';
import { RANKED_SOLO_MODES } from '../game/modes.js';
import { findRankingMode } from '../game/rankings.js';
import { openDatabase } from './database.js';
import { installRooms } from './rooms.js';
import { installParkAccounts } from './parkAccounts.js';
import { createParkHall } from './parkHall.js';
import { createParkWagers } from './parkWagers.js';
import { listRankings, savePartyRanking, soloBest, timeForDb, validSoloResult } from './rankings.js';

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

const soloMode = (id = 'classic') => RANKED_SOLO_MODES.find((mode) => mode.id === id);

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

  api.get('/api/cats', async (_req, res) => {
    res.json(await db.all(
      'SELECT id, name, personality, signal_offset_ms AS signalOffsetMs, fake_from_stage AS fakeFromStage, score_multiplier AS scoreMultiplier FROM cats WHERE id = 1',
    ));
  });

  api.get('/api/spaces', async (_req, res) => {
    res.json(await db.all('SELECT id, name, image_key AS imageKey FROM spaces WHERE id = 1'));
  });

  api.get('/api/nickname/me', async (req, res) => {
    const mode = soloMode(req.query.mode);
    if (!mode) return res.status(400).json({ message: '미니게임을 확인해 주세요.' });
    const player = verifyToken(readCookie(req, PLAYER_COOKIE), secret, 'sseudam-player');
    if (!player?.sub) return res.status(204).end();
    const [game] = await db.all(
      'SELECT nickname FROM nickname_games WHERE player_id = ? ORDER BY id DESC LIMIT 1', player.sub,
    );
    if (!game) return res.status(204).end();
    res.json({ nickname: game.nickname, bestScore: await soloBest(db, player.sub, game.nickname, mode.id) });
  });

  api.post('/api/nickname/games', async (req, res) => {
    const nickname = normalizedNickname(req.body?.nickname);
    const mode = soloMode(req.body?.mode);
    if (!mode) return res.status(400).json({ message: '미니게임을 확인해 주세요.' });
    if (!nickname) return res.status(400).json({ message: '닉네임은 2~20자로 입력해 주세요.' });

    const player = verifyToken(readCookie(req, PLAYER_COOKIE), secret, 'sseudam-player');
    const playerId = player?.sub || randomUUID();
    const { id } = await db.run(
      'INSERT INTO nickname_games (player_id, nickname, mode_id, started_at) VALUES (?, ?, ?, ?)',
      playerId, nickname, mode.id, timeForDb(),
    );
    const playerToken = jwt.sign({}, secret, { subject: playerId, issuer: 'sseudam-player', expiresIn: '365d' });
    res.cookie(PLAYER_COOKIE, playerToken, { ...cookieOptions(req), maxAge: PLAYER_AGE_MS });
    const ticket = jwt.sign({ gameId: id }, secret, { subject: playerId, issuer: 'sseudam-run', expiresIn: '7d' });
    res.status(201).json({ gameId: id, ticket, nickname, bestScore: await soloBest(db, playerId, nickname, mode.id) });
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
      `SELECT score, stage, started_at, ended_at, nickname, mode_id AS modeId
       FROM nickname_games WHERE ${ownerCondition}`,
      gameId, owner,
    );
    if (!game) return res.status(404).json({ message: '저장할 게임을 찾지 못했어요.' });
    const mode = soloMode(game.modeId);
    if (!mode) return res.status(400).json({ message: '미니게임을 확인해 주세요.' });
    const sameRecord = (stored) => stored?.score === score && stored.stage === stage;
    const answer = async () => res.json({ score, stage, bestScore: await soloBest(db, owner, game.nickname, mode.id) });
    const conflict = () => res.status(409).json({ message: '이미 점수가 확정된 게임이에요.' });

    if (game.ended_at) return sameRecord(game) ? answer() : conflict();

    const now = Date.now();
    const elapsed = now - Date.parse(game.started_at.replace(' ', 'T') + 'Z') + 300;
    if (!Number.isFinite(elapsed) || !validSoloResult(mode, { score, stage }, elapsed)) {
      return res.status(400).json({ message: '이 게임 시간에 가능한 기록을 확인해 주세요.' });
    }

    const { changes } = await db.run(
      `UPDATE nickname_games SET score = ?, stage = ?, ended_at = ?
       WHERE ${ownerCondition} AND ended_at IS NULL`,
      score, stage, timeForDb(now), gameId, owner,
    );
    if (!changes) {
      const [saved] = await db.all(
        `SELECT score, stage FROM nickname_games WHERE ${ownerCondition} AND ended_at IS NOT NULL`,
        gameId, owner,
      );
      if (!sameRecord(saved)) return conflict();
    }
    return answer();
  }

  api.put('/api/nickname/games/:id', (req, res) => {
    const ticket = verifyToken(req.body?.ticket, secret, 'sseudam-run');
    if (!ticket?.sub || ticket.gameId !== Number(req.params.id)) {
      return res.status(403).json({ message: '이 게임의 저장 권한을 확인하지 못했어요.' });
    }
    return finishGame(req, res, ticket.sub);
  });

  api.get('/api/rankings', async (req, res) => {
    const mode = findRankingMode(req.query.mode ?? 'classic');
    const roleBoard = mode?.hasCatPlayer && !mode.targetPetMs;
    const division = roleBoard ? req.query.division ?? 'sitter' : 'all';
    if (!mode || (roleBoard && division !== 'sitter' && division !== 'cat')
        || (req.query.catId != null && req.query.catId !== '1')) {
      return res.status(400).json({ message: '미니게임과 랭킹 종류를 확인해 주세요.' });
    }
    res.json(await listRankings(db, mode, division));
  });

  const accounts = installParkAccounts(api, db, normalizedNickname, secret,
    (req) => verifyToken(readCookie(req, PLAYER_COOKIE), secret, 'sseudam-player')?.sub ?? null);
  installRooms(api, normalizedNickname, (record) => savePartyRanking(db, record),
    createParkHall(db), createParkWagers(db), accounts);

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
