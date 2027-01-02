import { randomUUID } from 'node:crypto';

const MAX_VISITORS = 48;
const VISITOR_TIMEOUT = 12_000;
const MATCH_PULSE_MS = 3_000;

export function installPark(api, accounts, games, hall, resolveWagers) {
  const visitors = new Map();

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
    if (!await accounts.identify(visitor.accountToken)) {
      visitors.delete(visitor.token);
      return res.status(401).json({ message: '이 접속이 끝났어요. 닉네임과 확인번호로 다시 접속해 주세요.' });
    }
    if (visitors.get(visitor.token) !== visitor) return res.status(403).json({ message: '마을에 다시 연결해 주세요.' });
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
      token: randomUUID(), id: randomUUID(), seen: performance.now(), name: account.nickname, playerId: account.id, accountToken,
      greetings: [], nextGreeting: 0, availableAt: null,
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
    const friend = activeVisitors().find(({ id }) => id === target && id !== sender.id);
    if (!friend || Math.hypot(friend.position.x - sender.position.x, friend.position.z - sender.position.z) > 3.65
      || Math.abs(friend.position.y - sender.position.y) > 1.35) {
      return res.status(409).json({ message: '고양이 가까이에서 다시 인사해 주세요.' });
    }
    const now = performance.now();
    if (now < sender.nextGreeting) return res.status(204).end();
    sender.nextGreeting = now + 1_100;
    const event = { id: randomUUID(), kind, until: now + 4_000 };
    sender.greetings = [...sender.greetings.slice(-5), { ...event, cat: friend.id, name: friend.name, received: false }];
    friend.greetings = [...friend.greetings.slice(-5), { ...event, cat: sender.id, name: sender.name, received: true }];
    return res.status(204).end();
  });

  api.post('/api/park/pulse', authorize, async (req, res) => {
    const visitor = res.locals.visitor;
    const p = req.body?.position;
    const now = performance.now();
    const health = p?.health ?? p?.hearts;
    visitor.availableAt = p?.inQuest === false && Number.isFinite(health) && health > 0 && health <= 100 ? now : null;
    if (p && [p.x, p.y, p.z, p.yaw].every(Number.isFinite)
      && Math.abs(p.x) <= 88 && p.y >= -6 && p.y <= 18 && p.z >= -52 && p.z <= 80) {
      visitor.position = { x: p.x, y: p.y, z: p.z, yaw: p.yaw % 360,
        coat: [1, 2].includes(p.coat) ? p.coat : 0, breed: [1, 2].includes(p.breed) ? p.breed : 0 };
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
      players: active.filter((other) => other !== visitor).map(({ id, name, position }) => ({ id, name, ...position })),
    });
  });

  api.post('/api/park/games', authorize, games.act);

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
