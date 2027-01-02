import { randomUUID } from 'node:crypto';
import { PARK_TALK } from '../game/parkTalk.js';
import { villageName } from '../game/villageName.js';

const MAX_VISITORS = 48;
const VISITOR_TIMEOUT = 12_000;
const MATCH_PULSE_MS = 3_000;
// 자주 오는 위치 요청마다 DB를 읽지 않도록 계정 확인 결과를 잠시 재사용한다.
const ACCOUNT_CHECK_MS = 5_000;
const ATTACK_DAMAGE = [10, 20];
const NEAR_DISTANCE = 3.65;
const NEAR_HEIGHT = 1.35;
// 쓰러진 고양이가 떨어뜨린 꾸러미는 누군가 주울 때까지 마을에 남는다.
const MAX_DROPS = 64;
// 위치 동기화가 한 번 늦어도 지나가며 주울 수 있게 여유를 둔다.
const PICKUP_DISTANCE = 3;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const count = (value) => Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000;

function readLoot(loot) {
  if (!loot || !count(loot.leaves) || !count(loot.arrows) || !Number.isSafeInteger(loot.clothes)
    || loot.clothes < 0 || loot.clothes > 3 || typeof loot.bow !== 'boolean' || typeof loot.blessing !== 'boolean') return null;
  const { leaves, arrows, clothes, bow, blessing } = loot;
  return { leaves, arrows, clothes, bow, blessing };
}

export function installPark(api, accounts, games, hall, resolveWagers) {
  const visitors = new Map();
  const drops = new Map();

  function activeVisitors() {
    const now = performance.now();
    for (const [id, visitor] of visitors) {
      if (now - visitor.seen > VISITOR_TIMEOUT) visitors.delete(id);
    }
    return [...visitors.values()];
  }

  async function authorize(req, res, next) {
    const header = req.get('authorization');
    const visitor = header?.startsWith('Bearer ') && visitors.get(header.slice(7));
    const now = performance.now();
    if (!visitor || now - visitor.seen > VISITOR_TIMEOUT) return res.status(403).json({ message: '마을에 다시 연결해 주세요.' });
    if (now - visitor.checkedAt > ACCOUNT_CHECK_MS) {
      if (!await accounts.identify(visitor.accountToken)) {
        visitors.delete(visitor.token);
        return res.status(401).json({ message: '이 접속이 끝났어요. 닉네임과 확인번호로 다시 접속해 주세요.' });
      }
      if (visitors.get(visitor.token) !== visitor) return res.status(403).json({ message: '마을에 다시 연결해 주세요.' });
      visitor.checkedAt = performance.now();
    }
    visitor.seen = now;
    res.locals.visitor = visitor;
    next();
  }

  api.post('/api/park/enter', async (req, res) => {
    const accountToken = accounts.tokenFor(req);
    const account = await accounts.identify(accountToken);
    if (!account) return res.status(401).json({ message: '닉네임과 확인번호로 먼저 접속해 주세요.' });
    const active = activeVisitors();
    const prior = active.find(({ playerId }) => playerId === account.id);
    if (!prior && active.length >= MAX_VISITORS) return res.status(503).json({ message: '고양이 마을이 가득 찼어요.' });
    if (prior) visitors.delete(prior.token);
    const visitor = {
      token: randomUUID(), id: randomUUID(), seen: performance.now(), checkedAt: performance.now(),
      name: villageName(account.nickname), playerId: account.id, accountToken,
      greetings: [], nextGreeting: 0, talk: null, nextTalk: 0, nextAttack: 0, availableAt: null, inQuest: true, health: 0,
      position: { x: 0, y: .08, z: -.8, yaw: 0, coat: 0 },
    };
    visitors.set(visitor.token, visitor);
    return res.status(201).json({ token: visitor.token });
  });

  api.post('/api/park/greet', authorize, (req, res) => {
    const sender = res.locals.visitor;
    const { target, kind } = req.body ?? {};
    if (typeof target !== 'string' || !['wave', 'heart'].includes(kind)) {
      return res.status(400).json({ message: '인사할 고양이를 골라 주세요.' });
    }
    const friend = nearbyFriend(sender, target);
    if (!friend) return res.status(409).json({ message: '고양이 가까이에서 다시 인사해 주세요.' });
    const now = performance.now();
    if (now < sender.nextGreeting) return res.status(204).end();
    sender.nextGreeting = now + 1_100;
    deliver(sender, friend, { kind });
    return res.status(204).end();
  });

  api.post('/api/park/say', authorize, (req, res) => {
    const { visitor } = res.locals;
    const { kind } = req.body ?? {};
    if (typeof kind !== 'string' || !Object.hasOwn(PARK_TALK, kind)) return res.status(400).json({ message: '보낼 말을 골라 주세요.' });
    const now = performance.now();
    if (now < visitor.nextTalk) return res.status(429).json({ message: '조금 천천히 말해 주세요.' });
    visitor.nextTalk = now + 1_100;
    visitor.talk = { sayId: randomUUID(), say: PARK_TALK[kind], until: now + 4_000 };
    return res.status(204).end();
  });

  api.post('/api/park/attack', authorize, (req, res) => {
    const sender = res.locals.visitor;
    const { target, damage } = req.body ?? {};
    if (typeof target !== 'string' || !ATTACK_DAMAGE.includes(damage)) {
      return res.status(400).json({ message: '공격할 고양이를 골라 주세요.' });
    }
    const friend = nearbyFriend(sender, target);
    if (!friend) return res.status(409).json({ message: '고양이 가까이에서 다시 공격해 주세요.' });
    if (sender.inQuest || sender.health <= 0) return res.status(409).json({ message: '지금은 공격할 수 없어요.' });
    if (friend.inQuest || friend.health <= 0) return res.status(409).json({ message: '퀘스트 중이거나 쓰러진 고양이는 공격할 수 없어요.' });
    const now = performance.now();
    if (now < sender.nextAttack) return res.status(204).end();
    sender.nextAttack = now + 650;
    deliver(sender, friend, { kind: 'attack', damage });
    return res.status(204).end();
  });

  api.post('/api/park/drop', authorize, (req, res) => {
    const visitor = res.locals.visitor;
    const { id, x, y, z } = req.body ?? {};
    const loot = readLoot(req.body?.loot);
    if (typeof id !== 'string' || !uuid.test(id) || !loot || ![x, y, z].every(Number.isFinite)
      || Math.abs(x) > 96 || y < -6 || y > 18 || z < -60 || z > 80) {
      return res.status(400).json({ message: '떨어뜨린 꾸러미 형식이 올바르지 않아요.' });
    }
    if (drops.has(id)) return res.status(204).end();
    if (!loot.leaves && !loot.arrows && !loot.clothes && !loot.bow && !loot.blessing) return res.status(204).end();
    while (drops.size >= MAX_DROPS) drops.delete(drops.keys().next().value);
    drops.set(id, { id, x, y, z, name: visitor.name, loot });
    return res.status(204).end();
  });

  api.post('/api/park/pickup', authorize, (req, res) => {
    const visitor = res.locals.visitor;
    const drop = drops.get(req.body?.id);
    if (!drop) return res.status(404).json({ message: '이미 누군가 주운 꾸러미예요.' });
    if (visitor.inQuest || visitor.health <= 0) return res.status(409).json({ message: '지금은 꾸러미를 주울 수 없어요.' });
    const { position } = visitor;
    if (Math.hypot(drop.x - position.x, drop.z - position.z) > PICKUP_DISTANCE || Math.abs(drop.y - position.y) > NEAR_HEIGHT) {
      return res.status(409).json({ message: '꾸러미 가까이 가서 주워 주세요.' });
    }
    drops.delete(drop.id);
    return res.json({ id: drop.id, name: drop.name, loot: drop.loot });
  });

  function nearbyFriend(sender, target) {
    const friend = activeVisitors().find(({ id }) => id === target && id !== sender.id);
    if (!friend || Math.hypot(friend.position.x - sender.position.x, friend.position.z - sender.position.z) > NEAR_DISTANCE
      || Math.abs(friend.position.y - sender.position.y) > NEAR_HEIGHT) return null;
    return friend;
  }

  function deliver(sender, friend, fields) {
    const event = { id: randomUUID(), ...fields, until: performance.now() + 4_000 };
    sender.greetings = [...sender.greetings.slice(-11), { ...event, cat: friend.id, name: friend.name, received: false }];
    friend.greetings = [...friend.greetings.slice(-11), { ...event, cat: sender.id, name: sender.name, received: true }];
  }

  api.post('/api/park/pulse', authorize, async (req, res) => {
    const visitor = res.locals.visitor;
    const p = req.body?.position;
    const now = performance.now();
    const health = p?.health ?? p?.hearts;
    visitor.availableAt = p?.inQuest === false && Number.isFinite(health) && health > 0 && health <= 100 ? now : null;
    visitor.inQuest = p?.inQuest !== false;
    visitor.health = Number.isFinite(health) ? health : 0;
    if (p && [p.x, p.y, p.z, p.yaw].every(Number.isFinite)
      // 마을 땅(가로 ±74, 남쪽 -46)보다 넉넉하게 바다 가장자리와 구름길까지 받는다.
      && Math.abs(p.x) <= 96 && p.y >= -6 && p.y <= 18 && p.z >= -60 && p.z <= 80) {
      visitor.position = { x: p.x, y: p.y, z: p.z, yaw: p.yaw % 360,
        coat: [1, 2].includes(p.coat) ? p.coat : 0, breed: Number.isInteger(p.breed) && p.breed > 0 && p.breed < 8 ? p.breed : 0,
        act: [1, 2].includes(p.act) ? p.act : 0, hat: Number.isInteger(p.hat) && p.hat >= 1 && p.hat <= 4 ? p.hat : 0 };
    }
    const active = activeVisitors();
    const available = new Set(active.filter(({ availableAt }) => availableAt !== null && now - availableAt <= MATCH_PULSE_MS)
      .map(({ playerId }) => playerId));
    visitor.greetings = visitor.greetings.filter(({ until }) => until > performance.now());
    res.json({
      count: active.length,
      games: games.list(visitor.playerId, available),
      greetings: visitor.greetings.map(({ until, ...entry }) => entry),
      wagers: resolveWagers ? await resolveWagers(p?.wagers) : [],
      players: active.filter((other) => other !== visitor).map(({ id, name, position, talk }) => ({
        id, name, ...position, ...(talk && talk.until > now && { sayId: talk.sayId, say: talk.say }),
      })),
      drops: [...drops.values()].map(({ id, x, y, z, name }) => ({ id, x, y, z, name })),
    });
  });

  // 만난 고양이에게 바로 신청하면 그 고양이에게만 보인다.
  api.post('/api/park/games', authorize, (req, res) => {
    const { action, target } = req.body ?? {};
    if (action === 'draft' && target !== undefined) {
      // 게임을 고르는 동안 상대가 걸어가도 신청할 수 있게 거리는 보지 않는다.
      const friend = activeVisitors().find(({ id }) => id === target && id !== res.locals.visitor.id);
      if (!friend) return res.status(409).json({ message: '이 고양이는 마을을 떠났어요.' });
      if (friend.inQuest || friend.health <= 0) {
        return res.status(409).json({ message: `${friend.name} 님은 지금 다른 일을 하고 있어요. 잠시 후 다시 신청해 주세요.` });
      }
      res.locals.target = { id: friend.playerId, name: friend.name };
    }
    return games.act(req, res);
  });

  if (hall) {
    api.get('/api/park/hall', async (req, res) => {
      const page = Number(req.query.page ?? 1);
      if (!Number.isSafeInteger(page) || page < 1 || page > 10000) {
        return res.status(400).json({ message: '명예의 전당 페이지를 확인해 주세요.' });
      }
      const account = await accounts.identify(accounts.tokenFor(req));
      return res.json(await hall.list(page, account?.id));
    });

    api.post('/api/park/hall', authorize, async (req, res) => {
      const { playerId, name } = res.locals.visitor;
      if (!await hall.sync(playerId, name, req.body ?? {})) {
        return res.status(400).json({ message: '코스튬 및 솔로 기록을 확인해 주세요.' });
      }
      return res.status(204).end();
    });
  }

  api.post('/api/park/leave', authorize, (_req, res) => {
    visitors.delete(res.locals.visitor.token);
    res.status(204).end();
  });
}
