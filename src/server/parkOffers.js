import { randomUUID } from 'node:crypto';
import { PARK_GAMES } from '../game/modes.js';

const PROPOSAL_MS = 20 * 60_000;
const RESERVATION_MS = 35_000;
// 만난 고양이에게 직접 한 신청은 대답이 없으면 이만큼 뒤에 사라진다.
const INVITE_MS = 45_000;
const modes = new Set(PARK_GAMES.map(({ id }) => id));

export function createParkOffers(accounts, makeRoom, roomSession, cancelRoom) {
  const offers = new Map();

  function prune(now = performance.now()) {
    for (const [id, offer] of offers) {
      if (offer.room?.round?.result) { offers.delete(id); continue; }
      if (offer.room?.round) continue;
      if (now >= offer.expires) {
        if (offer.room) cancelRoom(offer.room);
        offers.delete(id);
      } else if (offer.guest && !offer.room && now >= offer.guest.expires) {
        offer.guest = null;
      }
    }
  }

  const own = (id) => [...offers.values()].find(({ owner, guest }) => owner.id === id || guest?.id === id);
  const describe = (offer, id) => ({
    id: offer.id, name: offer.owner.name, mode: offer.mode, amount: offer.amount,
    status: offer.room ? 'matched' : offer.guest ? 'claimed' : offer.published ? 'open' : 'draft',
    host: offer.owner.id === id, guest: offer.guest?.name ?? null,
    target: offer.target?.name ?? null, invited: offer.target?.id === id, started: Boolean(offer.room?.round),
  });

  function list(id, available) {
    prune();
    const mine = own(id);
    const canEnter = mine?.room && (mine.room.round || (available.has(mine.owner.id) && available.has(mine.guest.id)));
    return { mine: mine ? describe(mine, id) : null,
      launch: canEnter ? { id: mine.id, session: roomSession(mine.room, id) } : null,
      offers: [...offers.values()].filter((offer) => offer.published && !offer.guest && offer.owner.id !== id
        && (!offer.target || offer.target.id === id))
        .map((offer) => describe(offer, id)) };
  }

  const balance = (wallet, amount) => wallet && (wallet.version === 3 ? wallet.health : wallet.hearts) > 0
    && wallet.leaves >= amount;
  const secured = (wallet, member, amount) => amount === 0
    || wallet?.wagers?.some((hold) => hold.id === member.hold && hold.amount === amount);
  const memberFor = (visitor) => ({ id: visitor.playerId, name: visitor.name, hold: randomUUID() });

  async function act(req, res) {
    const visitor = res.locals.visitor;
    const { playerId, accountToken } = visitor;
    const { target } = res.locals;
    const { action, id, mode, amount } = req.body ?? {};
    const error = (status, message, pending = false) => res.status(status).json({ message, pending });
    const waiting = () => error(409, '코인 보관 기록을 확인하는 중이에요.', true);
    const insufficient = () => error(409, '현재 보유 코인으로 걸 수 없는 금액이에요.');
    prune();

    if (action === 'draft') {
      if (!modes.has(mode) || !Number.isSafeInteger(amount) || amount < 0 || amount > 1_000_000) {
        return error(400, '게임과 걸 코인 개수를 확인해 주세요.');
      }
      const wallet = await accounts.wallet(accountToken);
      if (!balance(wallet, amount)) return insufficient();
      if (own(playerId)) return error(409, '이미 제안했거나 수락한 게임방이 있어요.');
      if (target && own(target.id)) return error(409, `${target.name} 님은 다른 게임을 기다리고 있어요.`);
      if (offers.size >= 64) return error(503, '게임방이 가득 찼어요. 잠시 후 다시 시도해 주세요.');
      const owner = memberFor(visitor);
      const offer = { id: randomUUID(), owner, mode, amount, target, expires: performance.now() + RESERVATION_MS };
      offers.set(offer.id, offer);
      return res.status(201).json({ id: offer.id, hold: owner.hold, amount });
    }

    const offer = offers.get(id);
    if (!offer) return error(404, '이 게임방은 이미 닫혔어요.');
    const host = offer.owner.id === playerId;
    const guest = offer.guest?.id === playerId;

    if (action === 'publish' && host) {
      if (!secured(await accounts.wallet(accountToken), offer.owner, offer.amount)) return waiting();
      if (offers.get(id) !== offer) return error(404, '이 게임방은 이미 닫혔어요.');
      offer.published = true;
      offer.expires = performance.now() + (offer.target ? INVITE_MS : PROPOSAL_MS);
      return res.json(describe(offer, playerId));
    }

    if (action === 'decline' && offer.target?.id === playerId && !offer.guest) {
      offers.delete(id);
      return res.status(204).end();
    }

    if (action === 'claim' && !host) {
      if (offer.target && offer.target.id !== playerId) return error(403, '다른 고양이에게 한 신청이에요.');
      const wallet = await accounts.wallet(accountToken);
      if (!balance(wallet, offer.amount)) return insufficient();
      if (own(playerId) || !offer.published || offer.guest || offers.get(id) !== offer) {
        return error(409, '이미 수락된 제안이거나 참가 중인 게임방이 있어요.');
      }
      offer.guest = { ...memberFor(visitor), expires: performance.now() + RESERVATION_MS };
      offer.expires = Math.max(offer.expires, offer.guest.expires);
      return res.json({ id, hold: offer.guest.hold, amount: offer.amount });
    }

    if (action === 'accept' && guest) {
      const claimant = offer.guest;
      if (!secured(await accounts.wallet(accountToken), claimant, offer.amount)) return waiting();
      if (offers.get(id) !== offer || offer.guest !== claimant) return error(409, '수락 시간이 지났어요. 다시 시도해 주세요.');
      offer.room ??= makeRoom(offer);
      if (!offer.room) return error(503, '게임방이 가득 찼어요. 잠시 후 다시 시도해 주세요.');
      offer.expires = performance.now() + PROPOSAL_MS;
      return res.json(describe(offer, playerId));
    }

    if (action === 'cancel' && (host || guest) && !offer.room?.round) {
      if (offer.room) cancelRoom(offer.room);
      if (host || offer.room) offers.delete(id);
      else offer.guest = null;
      return res.status(204).end();
    }

    return error(409, '지금은 이 게임방에서 할 수 없는 동작이에요.');
  }

  return {
    act, list, prune,
    pending(hold) {
      return [...offers.values()].some(({ room, owner, guest }) => !room && (owner.hold === hold || guest?.hold === hold));
    },
    forget(id) { offers.delete(id); },
  };
}
