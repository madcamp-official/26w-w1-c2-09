import { randomInt, randomUUID } from 'node:crypto';
import { BACKGROUND_IDS, CHASE_VERSUS, HAND_COLORS, findPartyMode } from '../game/modes.js';
import { applyRoundInput, clearRoundInput, createRound, moveCat, roundPhase, stepRound, stopPlayer, warnCat } from '../game/party.js';
import {
  applyChaseInput, chaseMatchWinner, chasePhase, chaseRoundResult, chaseSnapshot, createChaseRound, readyChasePlayer, stepChaseRound,
} from '../game/partyChase.js';
import { teamScore } from '../game/partyCoop.js';
import { applyRaceScore, createRaceRound, leaveRace, racePhase, stepRace } from '../game/partyRace.js';
import { canEscape, rescueState } from '../game/partyRescue.js';
import { standoffState, standoffWarning, playStandoffSkill } from '../game/partyStandoff.js';
import { installPark } from './park.js';
import { createParkOffers } from './parkOffers.js';

const ROOM_CODES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS = 80;
const TICK_MS = 50;
const DISCONNECT_MS = 12_000;
const ROOM_IDLE_MS = 30 * 60_000;

export function installRooms(api, normalizeNickname, saveRanking, hall, wagers, accounts) {
  const rooms = new Map();

  function codeForRoom() {
    let code;
    do {
      code = Array.from({ length: 6 }, () => ROOM_CODES[randomInt(ROOM_CODES.length)]).join('');
    } while (rooms.has(code));
    return code;
  }

  function fail(res, status, message) {
    return res.status(status).json({ message });
  }

  function identity(room, player) {
    return { code: room.code, playerId: player.id, token: player.token };
  }

  function standoffMatch(room) {
    if (!room.round?.rules.targetPetMs) return null;
    const first = room.firstHeat;
    const last = room.round.result;
    let winners = null;
    if (first && last) {
      if (first.winners[0] === last.winners[0]) winners = first.winners;
      // 1승 1패면 더 오래 쓰다듬은 집사가, 둘 다 다 채웠으면 더 빨리 채운 집사가 이긴다.
      else {
        const lead = first.petMs - last.petMs || last.tookMs - first.tookMs;
        winners = lead === 0 ? [first.sitter, last.sitter] : [lead > 0 ? first.sitter : last.sitter];
      }
    }
    return { heat: first ? 2 : 1, first, winners };
  }

  function chaseMatchState(room, viewer) {
    const first = room.firstHeat;
    const last = room.round.result && chaseRoundResult(room.round);
    const complete = Boolean(first && last?.winnerId);
    return {
      heat: first ? 2 : 1,
      rounds: [first, last].filter(Boolean),
      complete,
      winnerId: complete ? chaseMatchWinner(first, last) : null,
      replayReady: room.chaseReplay.has(viewer.id),
      replayCount: room.chaseReplay.size,
    };
  }

  const raceMode = (room) => Boolean(findPartyMode(room.mode).race);

  function matchWinners(room) {
    if (room.mode === CHASE_VERSUS) {
      const last = chaseRoundResult(room.round);
      const winner = room.firstHeat && last.winnerId ? chaseMatchWinner(room.firstHeat, last) : null;
      return winner ? [winner] : [];
    }
    return standoffMatch(room)?.winners ?? room.round.result.winners;
  }

  function coopState(round, now) {
    if (!round?.coop) return null;
    const { aim, pressAt, touching, lives } = round.coop;
    return { aim, pressed: pressAt !== null && now - pressAt < 950, touching, lives, score: teamScore(round) };
  }

  function roundTime(room, wallTime) {
    return (room.pausedAt ?? wallTime) - (room.pausedMs ?? 0);
  }

  function resumeRoom(room, now) {
    room.pausedMs += now - room.pausedAt;
    room.pausedAt = null;
    room.pausedBy = null;
    room.pauseVersion++;
  }

  function roomState(room, wallTime, viewer) {
    const now = roundTime(room, wallTime);
    const round = room.round;
    const catViewer = round?.players.some(({ role, id }) => role === 'cat' && id === viewer.id);
    const hideHands = catViewer && round.rules.targetPetMs;
    const chase = room.mode === CHASE_VERSUS;
    const phase = round ? (chase ? chasePhase : raceMode(room) ? racePhase : roundPhase)(round, now) : 'waiting';
    const rules = findPartyMode(room.mode);
    return {
      code: room.code, mode: room.mode, character: room.character, background: room.background,
      hostId: room.hostId, phase, roundId: room.roundId,
      paused: room.pausedAt != null, pausedBy: room.pausedBy ?? null, pauseVersion: room.pauseVersion ?? 0,
      startedInMs: phase === 'countdown' ? Math.max(0, round.startedAt - now) : 0,
      remainingMs: round?.deadline === Infinity ? null
        : round?.deadline != null ? Math.max(0, round.deadline - Math.max(now, round.startedAt)) : 0,
      cooldownMs: round?.cooldownUntil != null ? Math.max(0, round.cooldownUntil - now) : 0,
      cat: round?.cat ?? null, result: round?.result ?? null, rankingSave: round?.rankingSave ?? null,
      ...(chase && round ? {
        chase: { ...chaseSnapshot(round), ready: round.ready.has(viewer.id) },
        chaseMatch: chaseMatchState(room, viewer),
      } : {}),
      ...(round?.rules.race ? { race: { seed: round.seed } } : {}),
      match: standoffMatch(room), petGoal: round?.petGoal ?? null,
      standoff: standoffState(round, now), rescue: rescueState(round?.rescue, now),
      ...(room.wager ? { wager: { id: room.wager.id, amount: room.wager.amount } } : {}),
      ...(room.park && round ? {
        elapsedMs: Math.max(0, (round.result?.endedAt ?? now) - round.startedAt),
        teamGoal: round.rules.teamGoal ?? null, parkOutcome: round.parkOutcomes?.get(viewer.id) ?? null,
      } : {}),
      coop: coopState(round, now),
      players: Array.from(room.players.values(), (member) => {
        const player = round?.players.find(({ id }) => id === member.id);
        const hand = player?.hand;
        return {
          id: member.id, name: member.name, color: member.color, connected: Boolean(member.stream),
          role: player?.role ?? (rules.hasCatPlayer && member.id === room.hostId ? 'cat'
            : room.mode === 'shared' ? (member.id === room.hostId ? 'guide' : 'press') : 'sitter'),
          score: Math.floor((player?.score ?? 0) + 0.00001),
          done: player?.done ?? false, survived: player?.survived ?? true, stopped: player?.stopped ?? '',
          touching: !hideHands && (player?.touching ?? false),
          petMs: !player ? 0 : Math.floor(hideHands && standoffWarning(round, now) ? round.standoff.shownPetMs : player.totalHeldMs),
          hand: !hideHands && hand?.down && now - hand.at < 950 && phase !== 'finished'
            ? { x: hand.x, y: hand.y } : null,
        };
      }),
    };
  }

  function broadcast(room, now = performance.now()) {
    for (const player of room.players.values()) {
      if (player.stream && !player.stream.destroyed && !player.stream.writableEnded && player.stream.writableLength < 32_768) {
        player.stream.write(JSON.stringify(roomState(room, now, player)) + '\n');
      }
    }
  }

  function electHost(room) {
    if (room.players.has(room.hostId)) return;
    room.hostId = room.players.keys().next().value;
  }

  function dropWaitingPlayer(room, player) {
    room.wager = null;
    room.players.delete(player.id);
    if (!room.players.size) rooms.delete(room.code);
    else electHost(room);
  }

  function electActiveHost(room) {
    const host = room.players.get(room.hostId);
    if (host?.stream && !host.left) return;
    room.hostId = Array.from(room.players.values()).find(({ stream, left }) => stream && !left)?.id ?? room.hostId;
  }

  function beginRound(room, members, catId, now) {
    room.roundId += 1;
    room.pausedAt = null;
    room.pausedBy = null;
    room.pausedMs = 0;
    room.pauseVersion = 0;
    const players = members.map(({ id }, index) => ({
      id, role: room.mode === 'shared' ? (index === 0 ? 'guide' : 'press') : id === catId ? 'cat' : 'sitter',
    }));
    const rules = findPartyMode(room.mode);
    room.round = room.mode === CHASE_VERSUS ? createChaseRound(rules, players, now)
      : rules.race ? createRaceRound(rules, players, now, randomInt(2 ** 32))
        : createRound(room.mode, players, now);
    if (room.park && room.mode !== CHASE_VERSUS && !rules.race) {
      room.round.deadline = Infinity;
      if (room.mode === 'shared') room.round.rules = { ...room.round.rules, teamGoal: 180 };
    }
    if (room.mode === CHASE_VERSUS) room.chaseReplay = new Set();
    room.round.rankingId = randomUUID();
    for (const member of members) member.seq = -1;
  }

  function completedEntries(room, round) {
    const { rules, result, players } = round;
    const participant = (id) => room.players.get(id)?.name;
    if (result.reason === 'left' || result.reason === 'cat-left' || players.some(({ stopped }) => stopped === 'left')) {
      return [];
    }
    if (rules.targetPetMs) {
      if (!room.firstHeat || ['left', 'cat-left'].includes(room.firstHeat.reason)) return [];
      return [room.firstHeat, result].map(({ sitter, petMs }) =>
        ({ key: sitter, division: 'all', name: participant(sitter), score: petMs }));
    }
    return players.map(({ id, role, score }) => ({
      key: id, division: rules.hasCatPlayer ? role : 'all',
      name: participant(id), score: Math.floor(score + 0.00001),
    }));
  }

  function persistRanking(room, round) {
    const entries = completedEntries(room, round);
    if (!entries.length) {
      round.rankingSave = 'skipped';
      return;
    }
    round.rankingSave = 'saving';
    const record = {
      id: round.rankingId, mode: room.mode, entries,
      durationMs: Math.max(0, Math.round(round.result.endedAt - round.startedAt)),
    };
    async function publish(attempt) {
      try {
        await saveRanking(record);
        round.rankingSave = 'saved';
      } catch (error) {
        if (attempt < 3) {
          setTimeout(() => publish(attempt + 1), 500 * attempt).unref();
          return;
        }
        round.rankingSave = 'failed';
        console.error('Party ranking save failed', error.code || error.name);
      }
      if (room.round === round) broadcast(room);
    }
    publish(1);
  }

  function publishWager(room, now) {
    const bet = room.wager;
    if (!bet?.verdicts || bet.saved || bet.saving || now < (bet.retryAt ?? 0)) return;
    bet.saving = true;
    Promise.all(bet.verdicts.map(({ hold, verdict }) => wagers.save(hold, verdict))).then(() => {
      bet.saved = true;
    }).catch((error) => {
      console.error('Park wager settlement failed', error.code || error.name);
      bet.retryAt = performance.now() + 1_000;
    }).finally(() => { bet.saving = false; });
  }

  function settleParkQuest(room, now) {
    const round = room.round;
    const { reason } = round.result;
    const winners = matchWinners(room);
    const members = round.players.filter(({ id, stopped }) => {
      const member = room.players.get(id);
      return member && !member.left && stopped !== 'left';
    });
    if (room.wager) {
      room.wager.verdicts = round.players.map(({ id }) => ({
        hold: room.players.get(id).parkHold,
        verdict: members.length < 2 ? 'refund' : room.mode === 'shared' ? (reason === 'target' ? 'won' : 'lost')
          : winners.length !== 1 ? 'refund' : winners.includes(id) ? 'pot' : 'lost',
      }));
      publishWager(room, now);
    }
    round.parkOutcomes = new Map();
    for (const { id } of members) {
      let outcome = 'draw';
      if (room.mode === 'shared') {
        if (members.length === 2 && reason === 'target') outcome = 'shared-won';
        else if (members.length === 2) outcome = 'failed';
      } else if (members.length === 2 && winners.length === 1) {
        outcome = winners.includes(id) ? 'won' : 'failed';
      }
      round.parkOutcomes.set(id, { id: round.rankingId, outcome, staked: Boolean(room.wager) });
    }
  }

  function tickRoom(room, wallTime) {
    if (!room.round) {
      if (room.park) {
        const members = [...room.players.values()];
        if (members.length === 2 && members.every(({ stream, left }) => stream && !left)) {
          beginRound(room, members, findPartyMode(room.mode).hasCatPlayer ? room.hostId : null, wallTime);
          broadcast(room, wallTime);
        }
        return;
      }
      let changed = false;
      for (const player of room.players.values()) {
        if (!player.stream && wallTime - player.lastSeen > DISCONNECT_MS) {
          dropWaitingPlayer(room, player);
          changed = true;
        }
      }
      if (changed) broadcast(room, wallTime);
      return;
    }

    if (room.round.result) {
      publishWager(room, wallTime);
      const host = room.players.get(room.hostId);
      if (host?.left || (!host?.stream && wallTime - host?.lastSeen > DISCONNECT_MS)) electActiveHost(room);
      return;
    }
    const chase = room.mode === CHASE_VERSUS;
    const race = raceMode(room);
    const gone = room.round.players.filter((state) => {
      const member = room.players.get(state.id);
      return state.stopped !== 'left' && (member.left || (!member.stream && wallTime - member.lastSeen > DISCONNECT_MS));
    });
    if (room.pausedAt !== null) {
      if (!gone.length) return;
      resumeRoom(room, wallTime);
    }
    const now = roundTime(room, wallTime);
    for (const state of gone) {
      if (chase) Object.assign(state, { survived: false, stopped: 'left' });
      else if (race) leaveRace(state);
      else stopPlayer(room.round, state, now, 'left');
    }
    if (chase) stepChaseRound(room.round, now);
    else if (race) stepRace(room.round, now);
    else stepRound(room.round, now);
    if (room.round.result) {
      if (room.park && room.round.rules.targetPetMs && !room.firstHeat
          && room.round.players.every(({ stopped }) => stopped !== 'left')) {
        room.firstHeat = room.round.result;
        beginRound(room, [...room.players.values()], room.firstHeat.sitter, wallTime);
      } else if (room.park && chase && !room.firstHeat && room.round.result.winner) {
        room.firstHeat = chaseRoundResult(room.round);
        beginRound(room, [...room.players.values()], room.firstHeat.sitterId, wallTime);
      } else if (room.park) settleParkQuest(room, wallTime);
      else if (room.round.rules.ranked !== false) persistRanking(room, room.round);
      if (room.players.get(room.hostId)?.left) electActiveHost(room);
    }
  }

  const timer = setInterval(() => {
    const now = performance.now();
    parkGames.prune(now);
    for (const room of rooms.values()) {
      if (now - room.lastActive > ROOM_IDLE_MS) {
        if (room.park) parkGames.forget(room.offer);
        for (const player of room.players.values()) player.stream?.end();
        rooms.delete(room.code);
        continue;
      }
      const live = room.round && !room.round.result;
      tickRoom(room, now);
      if (live || now - room.lastHeartbeat >= 10_000) {
        room.lastHeartbeat = now;
        broadcast(room, now);
      }
    }
  }, TICK_MS);
  timer.unref();

  function addPlayer(room, name) {
    const used = new Set(Array.from(room.players.values(), ({ color }) => color));
    const color = HAND_COLORS.findIndex((_, index) => !used.has(index));
    const player = { id: randomUUID(), token: randomUUID(), name, color, stream: null, lastSeen: performance.now(), seq: -1, left: false };
    room.players.set(player.id, player);
    return player;
  }

  function roomAuth(req, res, next) {
    const room = rooms.get(req.params.code?.toUpperCase());
    if (!room) return fail(res, 404, '방을 찾지 못했어요. 초대 코드를 확인해 주세요.');
    const auth = req.get('authorization');
    const player = Array.from(room.players.values()).find(({ token, left }) => !left && auth === 'Bearer ' + token);
    if (!player) return fail(res, 403, '이 방에 다시 참가해 주세요.');
    room.lastActive = performance.now();
    res.locals.room = room;
    res.locals.player = player;
    next();
  }

  function createRoom(mode, background, park = false) {
    const now = performance.now();
    const room = {
      code: codeForRoom(), mode, character: findPartyMode(mode).cat, background, players: new Map(),
      round: null, roundId: 0, firstHeat: null, lastActive: now, lastHeartbeat: now, park,
    };
    rooms.set(room.code, room);
    return room;
  }

  function cancelParkRoom(room) {
    rooms.delete(room.code);
    for (const player of room.players.values()) player.stream?.end();
  }

  const parkGames = createParkOffers(accounts, (offer) => {
    if (rooms.size >= MAX_ROOMS) return null;
    const room = createRoom(offer.mode, 'woods', true);
    room.offer = offer.id;
    room.wager = offer.amount > 0 ? { id: offer.id, amount: offer.amount } : null;
    for (const account of [offer.owner, offer.guest]) {
      const player = addPlayer(room, account.name);
      player.parkOwner = account.id;
      player.parkHold = account.hold;
      room.hostId ??= player.id;
    }
    return room;
  }, (room, owner) => {
    const player = [...room.players.values()].find(({ parkOwner }) => parkOwner === owner);
    return { ...identity(room, player), mode: room.mode };
  }, cancelParkRoom);

  installPark(api, accounts, parkGames, hall, wagers && ((ids) => {
    const pending = new Set([...rooms.values()].filter(({ wager }) => wager && !wager.saved)
      .flatMap(({ players }) => [...players.values()].map(({ parkHold }) => parkHold)));
    return wagers.resolve(ids, (id) => pending.has(id) || parkGames.pending(id));
  }));

  api.post('/api/rooms', (req, res) => {
    const { mode, background } = req.body ?? {};
    const name = normalizeNickname(req.body?.nickname);
    if (!name) return fail(res, 400, '닉네임은 2~20자로 입력해 주세요.');
    if (!findPartyMode(mode) || findPartyMode(mode).parkOnly || !BACKGROUND_IDS.includes(background)) {
      return fail(res, 400, '모드와 배경을 골라 주세요.');
    }
    if (rooms.size >= MAX_ROOMS) return fail(res, 503, '지금은 방이 가득 찼어요. 잠시 후 다시 시도해 주세요.');

    const room = createRoom(mode, background);
    const player = addPlayer(room, name);
    room.hostId = player.id;
    res.status(201).json(identity(room, player));
  });

  api.post('/api/rooms/:code/join', (req, res) => {
    const room = rooms.get(req.params.code.toUpperCase());
    if (!room || room.park) return fail(res, 404, '방을 찾지 못했어요. 초대 코드를 확인해 주세요.');
    const rules = findPartyMode(room.mode);
    if (room.round) {
      return fail(res, 409, '이미 시작한 방이에요. 방이 대기 상태가 되면 참가할 수 있어요.');
    }
    const name = normalizeNickname(req.body?.nickname);
    if (!name) return fail(res, 400, '닉네임은 2~20자로 입력해 주세요.');
    if (room.players.size >= rules.max) return fail(res, 409, '방이 가득 찼어요.');
    if (Array.from(room.players.values()).some((member) => member.name.toLowerCase() === name.toLowerCase())) {
      return fail(res, 409, '이 방에서 이미 쓰는 닉네임이에요.');
    }
    const player = addPlayer(room, name);
    room.lastActive = performance.now();
    res.status(201).json(identity(room, player));
    broadcast(room);
  });

  api.get('/api/rooms/:code/events', roomAuth, (_req, res) => {
    const { room, player } = res.locals;
    const previous = player.stream;
    player.stream = res;
    const state = room.round?.players.find(({ id }) => id === player.id);
    if (state) state.connected = true;
    previous?.end();
    res.set({ 'Content-Type': 'application/x-ndjson', 'X-Accel-Buffering': 'no', 'Cache-Control': 'no-store, no-transform' });
    res.flushHeaders();
    res.on('close', () => {
      if (player.stream !== res) return;
      player.stream = null;
      player.lastSeen = performance.now();
      const state = room.round?.players.find(({ id }) => id === player.id);
      if (state) {
        state.connected = false;
        if (room.mode === CHASE_VERSUS) {
          state.chaseInput = null;
          room.chaseReplay.delete(player.id);
          if (room.round.startedAt === null) room.round.ready.delete(player.id);
        } else clearRoundInput(room.round, state);
      }
      broadcast(room);
    });
    broadcast(room);
  });

  api.post('/api/rooms/:code/command', roomAuth, (req, res) => {
    const { room, player } = res.locals;
    const now = performance.now();
    const { action, color, roundId } = req.body ?? {};
    const host = room.hostId === player.id;
    if (action === 'leave') {
      player.left = true;
      player.stream?.end();
      if (!room.round && room.park) {
        parkGames.forget(room.offer);
        cancelParkRoom(room);
      } else if (!room.round) dropWaitingPlayer(room, player);
      else tickRoom(room, now);
    } else if (action === 'color' && !room.round && room.mode !== CHASE_VERSUS) {
      if (!HAND_COLORS[color] || !Number.isInteger(color)
          || Array.from(room.players.values()).some((member) => member !== player && member.color === color)) {
        return fail(res, 409, '다른 손 색을 골라 주세요.');
      }
      player.color = color;
    } else if (action === 'host' && host && !room.round && findPartyMode(room.mode).hasCatPlayer) {
      const next = room.players.get(req.body.playerId);
      if (!next?.stream) return fail(res, 409, '접속한 참가자에게 고양이 역할을 넘겨 주세요.');
      room.hostId = next.id;
    } else if ((action === 'pause' || action === 'resume') && roundId === room.roundId
        && player.stream && room.round && !room.round.result) {
      if (action === 'pause' && room.pausedAt === null) {
        tickRoom(room, now);
        if (roundId === room.roundId && !room.round.result) {
          room.pausedAt = now;
          room.pausedBy = player.id;
          room.pauseVersion++;
          for (const state of room.round.players) {
            if (room.mode === CHASE_VERSUS) state.chaseInput = null;
            else clearRoundInput(room.round, state);
          }
        }
      } else if (action === 'resume' && room.pausedBy === player.id) resumeRoom(room, now);
    } else if (room.pausedAt != null && action !== 'chase-ready') {
      return fail(res, 409, '경기를 먼저 계속해 주세요.');
    } else if (action === 'cat-move' && room.mode !== CHASE_VERSUS && !raceMode(room) && roundId === room.roundId && player.stream && room.round) {
      const { x, y } = req.body;
      const actor = room.round.players.find(({ id }) => id === player.id);
      if (!actor?.survived || (room.round.rules.hasCatPlayer && actor.role !== 'cat')
        || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 1 || y > 1) {
        return fail(res, 409, '지금은 고양이를 이동시킬 수 없어요.');
      }
      tickRoom(room, now);
      moveCat(room.round, x, y, roundTime(room, now), true);
    } else if (action === 'start' && !room.park && host && !room.round) {
      const rules = findPartyMode(room.mode);
      const connected = Array.from(room.players.values()).filter((member) => member.stream);
      if (connected.length < rules.min || connected.length !== room.players.size) {
        return fail(res, 409, room.mode === CHASE_VERSUS ? '고양이와 집사가 모두 접속해야 시작할 수 있어요.'
          : '시작하려면 필요한 사람이 모두 접속해야 해요.');
      }
      beginRound(room, connected, rules.hasCatPlayer ? room.hostId : null, now);
    } else if (action === 'chase-ready' && room.mode === CHASE_VERSUS && roundId === room.roundId && player.stream
        && room.round && !room.round.result) {
      tickRoom(room, now);
      if (!room.round.result) readyChasePlayer(room.round, player.id, roundTime(room, now));
    } else if ((action === 'chase-next' || action === 'chase-replay') && !room.park && room.mode === CHASE_VERSUS && player.stream) {
      if (roundId !== room.roundId) return res.status(204).end();
      if (!room.round?.result?.winner || Boolean(room.firstHeat) !== (action === 'chase-replay')) {
        return fail(res, 409, '지금은 다음 경기를 시작할 수 없어요.');
      }
      const members = Array.from(room.players.values()).filter(({ stream, left }) => stream && !left);
      if (members.length !== 2) return fail(res, 409, '두 사람이 모두 접속해야 다음 경기를 시작할 수 있어요.');
      const result = chaseRoundResult(room.round);
      if (action === 'chase-next') {
        room.firstHeat = result;
        beginRound(room, members, result.sitterId, now);
      } else {
        room.chaseReplay.add(player.id);
        if (members.every(({ id }) => room.chaseReplay.has(id))) {
          room.firstHeat = null;
          beginRound(room, members, result.catId, now);
        }
      }
    } else if (action === 'next' && host && room.round?.result && room.round.rules.targetPetMs && !room.firstHeat) {
      const connected = Array.from(room.players.values()).filter((member) => member.stream && !member.left);
      if (connected.length !== 2) return fail(res, 409, '두 명이 모두 접속해야 역할을 교대할 수 있어요.');
      room.firstHeat = room.round.result;
      beginRound(room, connected, room.firstHeat.sitter, now);
    } else if (action === 'rematch' && !room.park && host && room.round?.result) {
      room.round = null;
      room.firstHeat = null;
      for (const member of room.players.values()) {
        if (member.left || !member.stream) dropWaitingPlayer(room, member);
      }
    } else if (['warn', 'turn', 'dash', 'treat'].includes(action) && room.round?.standoff && roundId === room.roundId && player.stream) {
      tickRoom(room, now);
      const state = room.round.players.find(({ id }) => id === player.id);
      if (!state || !playStandoffSkill(room.round, state, action, roundTime(room, now))) return fail(res, 409, '지금은 쓸 수 없어요.');
      // 돌아보기는 누른 순간의 손 위치로 바로 판정한다.
      if (action === 'turn') tickRoom(room, now);
    } else if (action === 'warn' && room.mode !== CHASE_VERSUS && roundId === room.roundId
        && room.round?.players.some(({ id, role }) => role === 'cat' && id === player.id)) {
      tickRoom(room, now);
      if (!warnCat(room.round, roundTime(room, now))) return fail(res, 409, '지금은 이 신호를 사용할 수 없어요.');
    } else {
      return fail(res, 409, '지금은 할 수 없는 동작이에요.');
    }
    broadcast(room, now);
    res.status(204).end();
  });

  api.post('/api/rooms/:code/input', roomAuth, (req, res) => {
    const { room, player } = res.locals;
    const { x, y, z, score, seq, down, sprint, roundId, pauseVersion = 0 } = req.body ?? {};
    const race = raceMode(room);
    const chase = room.mode === CHASE_VERSUS;
    const validPoint = chase ? Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) <= 1 && Math.abs(z) <= 1 && typeof sprint === 'boolean'
      : race ? Number.isSafeInteger(score) && score >= 0
        : Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1;
    if (!validPoint
        || !Number.isSafeInteger(seq) || seq < 0 || typeof down !== 'boolean') {
      return fail(res, 400, chase ? '이동 입력을 확인해 주세요.' : race ? '점수를 확인해 주세요.' : '손 위치를 확인해 주세요.');
    }
    const now = performance.now();
    const round = room.round;
    const at = roundTime(room, now);
    if (round && !round.result && room.pausedAt === null && pauseVersion === room.pauseVersion
        && round.startedAt !== null && at >= round.startedAt
        && roundId === room.roundId && seq > player.seq && player.stream) {
      tickRoom(room, now);
      if (round.result) broadcast(room, now);
      player.seq = seq;
      const state = round.players.find(({ id }) => id === player.id);
      if ((state?.survived || canEscape(round, state)) && !round.result) {
        if (chase) applyChaseInput(state, { x, z, down, sprint }, at);
        else if (race) applyRaceScore(round, state, score, down, at);
        else applyRoundInput(round, state, { x, y }, down, at);
      }
    }
    res.status(204).end();
  });
}
