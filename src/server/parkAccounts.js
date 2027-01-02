import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { withoutSuffix } from '../game/villageName.js';

const derive = promisify(scrypt);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const cooldown = 5 * 60_000;
const SAME_NICKNAMES = 5;
const integer = (value, max) => Number.isSafeInteger(value) && value >= 0 && value <= max;
// 마을 지역 수. 방문·완료 기록은 지역마다 한 비트이고, 기록 배열은 예전 7칸·8칸 저장도 받는다.
export const PARK_REGIONS = 21;
export const REGION_MASK = 2 ** PARK_REGIONS - 1;

function validHealth(wallet) {
  if (wallet.version === 2) return integer(wallet.hearts, 3);
  return wallet.version === 3 && Number.isFinite(wallet.health) && integer(wallet.health * 2, 200)
    && Number.isFinite(wallet.recoveryDelay) && wallet.recoveryDelay >= 0 && wallet.recoveryDelay <= 10;
}

function validProgress(wallet) {
  if (!wallet || !validHealth(wallet)
    || !integer(wallet.leaves, 1_000_000) || !integer(wallet.arrows, 1_000_000)
    || !integer(wallet.clothes, 3) || ![0, 1, 2].includes(wallet.equipped)
    || wallet.hats !== undefined && !integer(wallet.hats, 15) || wallet.hat !== undefined && !integer(wallet.hat, 4)
    || !integer(wallet.discovered, REGION_MASK) || !integer(wallet.cleared, REGION_MASK)
    || !integer(wallet.shelter, PARK_REGIONS - 1) || wallet.shelter === 6 || !integer(wallet.bestSeconds, 1_000_000)
    || wallet.wheelMeters !== undefined && !(Number.isFinite(wallet.wheelMeters) && wallet.wheelMeters >= 0 && wallet.wheelMeters < 400)
    || !['bow', 'blessing', 'blessingActive'].every((key) => typeof wallet[key] === 'boolean')) return false;
  const run = wallet.summit;
  return (!run || integer(run.seeds, 63) && integer(run.seals, 7) && integer(run.hearts, 3)
      && integer(run.puzzle, 3) && integer(run.seconds, 1_000_000) && typeof run.hidden === 'boolean'
      && typeof run.active === 'boolean')
    && Array.isArray(wallet.best) && [7, 8, 20, PARK_REGIONS].includes(wallet.best.length) && wallet.best.every((score) => integer(score, 10_000))
    && (wallet.clearedAt === undefined || Array.isArray(wallet.clearedAt) && wallet.clearedAt.length === wallet.best.length
      && wallet.clearedAt.every((time) => integer(time, 100_000_000_000)))
    && Array.isArray(wallet.parkSettlements) && wallet.parkSettlements.length <= 24
    && wallet.parkSettlements.every((id) => typeof id === 'string' && uuid.test(id))
    && Array.isArray(wallet.wagers) && wallet.wagers.length <= 24
    && wallet.wagers.every((hold) => hold && typeof hold.id === 'string' && uuid.test(hold.id)
      && integer(hold.amount, 1_000_000) && hold.amount > 0);
}

export function installParkAccounts(api, db, normalizeNickname, secret, identifyLegacy) {
  const attempts = new Map();
  const pinHash = (pin, salt) => derive(`${pin}:${secret}`, salt, 32);
  const unavailable = (res) => res.status(401).json({ message: '닉네임과 확인번호를 다시 입력해 주세요.' });
  const limited = (res) => res.status(429).json({ message: '입력 시도가 많아요. 잠시 뒤 다시 시도해 주세요.' });

  async function identify(token) {
    if (typeof token !== 'string' || !uuid.test(token)) return null;
    const [account] = await db.all('SELECT id, nickname FROM park_accounts WHERE session_id = ?', token);
    return account ?? null;
  }

  function tokenFor(req) {
    const header = req.get('authorization');
    return header?.startsWith('Bearer ') ? header.slice(7) : null;
  }

  api.post('/api/park/access', async (req, res) => {
    let nickname = normalizeNickname(req.body?.nickname);
    const { pin, action } = req.body ?? {};
    if (!nickname || typeof pin !== 'string' || !/^[0-9]{4}$/.test(pin) || !['register', 'login'].includes(action)) {
      return res.status(400).json({ message: '닉네임과 숫자 네 자리 확인번호를 입력해 주세요.' });
    }
    const now = Date.now();
    if (attempts.size >= 4_096) {
      for (const [ip, entry] of attempts) if (entry.until <= now) attempts.delete(ip);
    }
    let ip = attempts.get(req.ip);
    if (!ip || ip.until <= now) {
      if (!ip && attempts.size >= 4_096) return limited(res);
      ip = { until: now + cooldown, count: 0 };
      attempts.set(req.ip, ip);
    }
    if (ip.count >= 24) return limited(res);
    ip.count += 1;

    // 미니모찌라고 입력해도 미니 집사로 이어 준다. 미니모찌로 등록한 집사가 이미 있으면 그대로 둔다.
    const short = withoutSuffix(nickname);
    if (short !== nickname && !(await db.all('SELECT id FROM park_accounts WHERE nickname_key = ?', nickname.toLowerCase())).length) nickname = short;

    // 확인번호가 다르면 같은 닉네임도 따로 등록할 수 있다. 줄바꿈은 닉네임에 쓸 수 없어 다른 닉네임의 열쇠와 겹치지 않는다.
    const base = nickname.toLowerCase();
    const keys = Array.from({ length: SAME_NICKNAMES }, (_, i) => i ? `${base}\n${i + 1}` : base);
    const token = randomUUID();
    const findAll = () => db.all(`SELECT id, nickname, nickname_key AS nicknameKey, pin_salt AS salt, pin_hash AS hash
      FROM park_accounts WHERE nickname_key IN (${keys.map(() => '?').join(', ')}) ORDER BY nickname_key`, ...keys);
    const matching = async (accounts) => {
      const matches = await Promise.all(accounts.map(async ({ salt, hash }) =>
        timingSafeEqual(await pinHash(pin, salt), Buffer.from(hash, 'hex'))));
      return accounts.find((entry, i) => matches[i] && entry.nickname === nickname);
    };

    let accounts = await findAll();
    if (accounts.length) {
      // 같은 닉네임끼리는 시도 횟수를 함께 세어 확인번호를 맞혀 보지 못하게 한다.
      const attempt = await db.run(`UPDATE park_accounts SET login_tries = CASE WHEN login_until <= ? THEN 1 ELSE login_tries + 1 END,
        login_until = CASE WHEN login_until <= ? THEN ? ELSE login_until END
        WHERE id = ? AND (login_until <= ? OR login_tries < 5)`, now, now, now + cooldown, accounts[0].id, now);
      if (!attempt.changes) return limited(res);
    } else if (action === 'login') await pinHash(pin, base);
    let account = await matching(accounts);

    // 등록을 눌러도 닉네임과 확인번호가 모두 맞는 집사가 있으면 아래에서 그대로 접속한다.
    for (let tries = 0; action === 'register' && !account && tries < SAME_NICKNAMES; tries++) {
      const key = keys.find((candidate) => !accounts.some(({ nicknameKey }) => nicknameKey === candidate));
      if (!key) break;
      const salt = randomBytes(24).toString('hex');
      const hash = (await pinHash(pin, salt)).toString('hex');
      const legacyId = identifyLegacy(req);
      const id = legacyId && !(await db.all('SELECT id FROM park_accounts WHERE id = ?', legacyId)).length
        ? legacyId : randomUUID();
      try {
        await db.run(`INSERT INTO park_accounts (id, nickname, nickname_key, pin_salt, pin_hash, session_id)
          VALUES (?, ?, ?, ?, ?, ?)`, id, nickname, key, salt, hash, token);
        ip.count -= 1;
        return res.status(201).json({ id, nickname, token, revision: 0, saveId: null, progress: null });
      } catch (error) {
        // 동시에 들어온 등록이 먼저 저장됐으면 다시 찾아본다.
        const before = accounts.length;
        accounts = await findAll();
        if (accounts.length === before && !(await db.all('SELECT id FROM park_accounts WHERE id = ?', id)).length) throw error;
        account = await matching(accounts);
      }
    }
    if (!account) {
      return action === 'register'
        ? res.status(409).json({ message: '이 닉네임은 더 등록할 수 없어요. 다른 닉네임을 골라 주세요.' })
        : res.status(401).json({ message: accounts.length
          ? '확인번호가 달라요. 새 모찌 등록을 누르면 이 번호로 새로 시작해요.'
          : '처음 쓰는 닉네임이에요. 새 모찌 등록을 먼저 눌러 주세요.' });
    }
    if (account.id !== accounts[0].id) await db.run('UPDATE park_accounts SET login_tries = 0, login_until = 0 WHERE id = ?', accounts[0].id);
    await db.run('UPDATE park_accounts SET session_id = ?, login_tries = 0, login_until = 0 WHERE id = ?', token, account.id);
    const [snapshot] = await db.all('SELECT revision, save_id AS saveId, progress FROM park_accounts WHERE session_id = ?', token);
    if (!snapshot) return unavailable(res);
    ip.count -= 1;
    return res.json({ id: account.id, nickname: account.nickname, token, revision: snapshot.revision,
      saveId: snapshot.saveId, progress: snapshot.progress ? JSON.parse(snapshot.progress) : null });
  });

  api.put('/api/park/progress', async (req, res) => {
    const token = tokenFor(req);
    if (!token || !uuid.test(token)) return unavailable(res);
    const { revision, saveId, progress } = req.body ?? {};
    if (!integer(revision, Number.MAX_SAFE_INTEGER - 1) || typeof saveId !== 'string' || !uuid.test(saveId) || !validProgress(progress)) {
      return res.status(400).json({ message: '마을 진행 기록 형식이 올바르지 않아요.' });
    }
    const updated = await db.run(`UPDATE park_accounts SET revision = revision + 1, save_id = ?, progress = ?
      WHERE session_id = ? AND revision = ? AND (save_id IS NULL OR save_id <> ?)`, saveId, JSON.stringify(progress), token, revision, saveId);
    if (updated.changes) return res.json({ revision: revision + 1 });
    const [account] = await db.all('SELECT revision, save_id AS saveId FROM park_accounts WHERE session_id = ?', token);
    if (!account) return unavailable(res);
    if (account.saveId === saveId) return res.json({ revision: account.revision });
    return res.status(409).json({ message: '다른 접속에서 더 최근 기록을 저장했어요. 다시 접속해 주세요.' });
  });

  return { identify, tokenFor, async wallet(token) {
    const [account] = await db.all('SELECT progress FROM park_accounts WHERE session_id = ?', token);
    return account?.progress ? JSON.parse(account.progress) : null;
  } };
}
