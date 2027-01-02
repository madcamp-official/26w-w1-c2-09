import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { PARK_GAMES } from '../game/modes.js';
import { DUEL_GAMES } from '../minigames/index.js';
import { partyRequest, watchRoom } from './partyClient.js';
import { Dialog } from './ui.jsx';
import { RoomPauseNotice, useRoomPauseCommands } from './GameDisplay.jsx';

async function parkRequest(action, body, token, signal, keepalive = false) {
  const response = await fetch('/api/park/' + action, {
    method: 'POST', signal, keepalive,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.message), { status: response.status, pending: data.pending });
  return data;
}

// 다른 집사 고양이가 늦게 보이지 않도록 응답을 받자마자 짧게 쉬고 다음 위치를 보낸다.
const PULSE_MS = 90;

export function useSkytrailPark(account, position, onSnapshot, onAccessLost) {
  const [count, setCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const [games, setGames] = useState({ mine: null, offers: [] });
  const token = useRef(null);
  const receive = useEffectEvent(onSnapshot);
  const accessLost = useEffectEvent(onAccessLost);

  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    let timer;
    let lastHallState;
    let nextHallTry = 0;
    const signal = controller.signal;

    function leave() {
      const previous = token.current;
      token.current = null;
      if (previous) parkRequest('leave', {}, previous, undefined, true).catch(() => {});
    }

    async function pulse() {
      if (signal.aborted) return;
      try {
        if (!token.current) {
          const session = await parkRequest('enter', {}, account.token, signal);
          if (signal.aborted) return;
          token.current = session.token;
          lastHallState = undefined;
        }
        const snapshot = await parkRequest('pulse', { position: position.current }, token.current, signal);
        if (signal.aborted) return;
        setConnected(true);
        setCount(snapshot.count);
        setGames(snapshot.games);
        receive(snapshot);
        const state = position.current;
        if (Number.isInteger(state?.cleared) && Date.now() >= nextHallTry) {
          const { coat, cleared } = state;
          const signature = `${coat}:${cleared}`;
          if (signature !== lastHallState) {
            try {
              await parkRequest('hall', { coat, cleared }, token.current, signal);
              lastHallState = signature;
            } catch (error) {
              if (error.status === 403) token.current = null;
              nextHallTry = Date.now() + 3000;
            }
          }
        }
      } catch (error) {
        if (signal.aborted) return;
        if (error.status === 401) { accessLost(error.message); return; }
        if (error.status === 403) token.current = null;
        setConnected(false);
        setCount(0);
        receive({ players: [], wagers: [] });
      }
      timer = setTimeout(pulse, PULSE_MS);
    }

    window.addEventListener('pagehide', leave);
    pulse();
    return () => {
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, [account, position]);

  return {
    count, connected, games,
    game: (action, fields) => parkRequest('games', { action, ...fields }, token.current),
    greet: (target, kind) => parkRequest('greet', { target, kind }, token.current),
    say: (kind) => parkRequest('say', { kind }, token.current),
    attack: (target, damage) => parkRequest('attack', { target, damage }, token.current),
    drop: (drop) => parkRequest('drop', drop, token.current),
    pickup: (id) => parkRequest('pickup', { id }, token.current),
  };
}

const roomNames = Object.fromEntries(PARK_GAMES.map(({ id, name }) => [id, name]));
const roomRules = {
  duel: '상대가 들킨 뒤 상대 점수를 넘거나, 두 집사가 모두 들키면 점수로 승부해요.',
  'treat-versus': '30초 동안 간식을 더 많이 받아 점수가 높은 집사가 이겨요.',
  'water-versus': '30초 동안 물에 덜 젖어 점수가 높은 집사가 이겨요.',
  'chase-versus': '고양이와 집사를 번갈아 맡아 모찌를 더 빨리 잡은 집사가 이겨요.',
  standoff: '고양이와 집사를 번갈아 맡아 더 오래 쓰다듬은 집사가 이겨요.',
  shared: '둘이 한 팀! 팀 목표 180점',
  ...Object.fromEntries(DUEL_GAMES.map((game) => [`${game.id}-versus`, `${game.detail} ${game.seconds}초 뒤 점수가 높으면 이겨요.`])),
};
const roomIcons = {
  duel: '🐾', 'treat-versus': '🐟', 'water-versus': '💧', 'chase-versus': '🏃', standoff: '💢', shared: '🤝',
  ...Object.fromEntries(DUEL_GAMES.map((game) => [`${game.id}-versus`, game.icon])),
};

// 코인을 맡긴 뒤 제안을 알리거나 수락한다. 코인을 맡기지 못하면 제안을 거둔다.
async function reserveAndConfirm(park, onReserve, draft, action) {
  try {
    if (draft.amount > 0 && !await onReserve({ id: draft.hold, amount: draft.amount })) {
      throw new Error('걸 코인을 보관하지 못했어요.');
    }
    for (let attempt = 0; attempt < 24; attempt += 1) {
      try { return await park.game(action, { id: draft.id }); }
      catch (reason) {
        if (!reason.pending || attempt === 23) throw reason;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  } catch (reason) {
    await park.game('cancel', { id: draft.id }).catch(() => {});
    throw reason;
  }
}

// 게임과 걸 코인을 고른다. target이 있으면 그 고양이에게 바로 신청한다.
function GameForm({ park, coins, health, onReserve, target, onSent }) {
  const [mode, setMode] = useState(PARK_GAMES[0].id);
  const [amount, setAmount] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const value = Number(amount);
  const valid = amount.trim() !== '' && Number.isSafeInteger(value) && value >= 0 && value <= coins;

  async function submit(event) {
    event.preventDefault();
    if (busy || !valid) return;
    setBusy(true);
    setError('');
    try {
      await reserveAndConfirm(park, onReserve, await park.game('draft', { mode, amount: value, target: target?.id }), 'publish');
      onSent();
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  }

  return (
    <form className="skytrail-wager" onSubmit={submit}>
      <fieldset className="park-games" disabled={busy}>
        <legend>게임 고르기</legend>
        {PARK_GAMES.map(({ id, name }) => (
          <label key={id}>
            <input type="radio" name="park-game" value={id} checked={mode === id} onChange={() => setMode(id)} />
            <span aria-hidden="true">{roomIcons[id]}</span>{name.replace(/ 대결$/, '')}
          </label>
        ))}
      </fieldset>
      <p className="park-game-rule">{roomRules[mode]}</p>
      <label>1인당 걸 코인 <input type="number" min="0" max={coins} step="1" value={amount}
        onChange={(event) => setAmount(event.target.value)} required disabled={busy} /> <small>보유 {coins}개</small></label>
      <button className="button button-primary" disabled={busy || !park.connected || health <= 0 || !valid}>
        {target ? '신청하기' : '게임방 만들기'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

// 마을에서 만난 고양이에게 게임을 신청하는 창
export function SkytrailChallenge({ target, onClose, ...props }) {
  return (
    <Dialog title={`${target.name} 님에게 게임 신청`} kind="skytrail-hall" onClose={onClose}>
      {props.park.games.mine ? <p>이미 기다리는 게임이 있어요. 대결방에서 취소한 뒤 다시 신청해 주세요.</p>
        : <GameForm {...props} target={target} onSent={onClose} />}
    </Dialog>
  );
}

// 받은 신청과 보낸 신청을 마을 화면 위에 띄운다. 마을은 멈추지 않는다.
export function SkytrailInvites({ park, coins, health, onReserve, onMessage }) {
  const [busy, setBusy] = useState(false);
  const { mine, offers } = park.games;
  const invite = mine ? null : offers.find(({ invited }) => invited);
  const waiting = mine?.host && mine.target && mine.status === 'open' ? mine : null;
  const asked = useRef(null);
  const message = useEffectEvent(onMessage);

  // 기다리던 신청이 수락 없이 사라지면 알려 준다. 내가 취소했을 때는 조용히 닫는다.
  useEffect(() => {
    const previous = asked.current;
    asked.current = mine?.host && mine.target ? { id: mine.id, target: mine.target, open: mine.status === 'open' } : null;
    if (previous?.open && park.connected && !mine) message(`${previous.target} 님이 이번에는 게임을 받지 않았어요.`);
  }, [mine?.id, mine?.status, park.connected]);

  async function run(work) {
    setBusy(true);
    try { await work(); } catch (reason) { onMessage(reason.message); }
    finally { setBusy(false); }
  }

  if (invite) {
    const poor = coins < invite.amount;
    return (
      <section className="park-invite" role="alert" aria-label="받은 게임 신청">
        <span className="park-invite-icon" aria-hidden="true">{roomIcons[invite.mode]}</span>
        <p><strong>{invite.name} 님의 게임 신청!</strong>
          {roomNames[invite.mode]}{invite.amount > 0 && ` · 코인 ${invite.amount}개 걸기`}{poor && ' (코인이 모자라요)'}</p>
        <button type="button" className="button button-primary" disabled={busy || poor || health <= 0 || !park.connected}
          onClick={() => run(async () => reserveAndConfirm(park, onReserve, await park.game('claim', { id: invite.id }), 'accept'))}>수락</button>
        <button type="button" className="button" disabled={busy || !park.connected}
          onClick={() => run(() => park.game('decline', { id: invite.id }))}>거절</button>
      </section>
    );
  }
  if (!waiting) return null;
  return (
    <section className="park-invite" role="status" aria-label="보낸 게임 신청">
      <span className="park-invite-icon" aria-hidden="true">{roomIcons[waiting.mode]}</span>
      <p><strong>{waiting.target} 님의 대답을 기다려요</strong>{roomNames[waiting.mode]}</p>
      <button type="button" className="button" disabled={busy || !park.connected}
        onClick={() => { asked.current = null; run(() => park.game('cancel', { id: waiting.id })); }}>신청 취소</button>
    </section>
  );
}

export function SkytrailGameMenu({ park, coins, health, onReserve, onAccepted, onClose, canResume, onResumeMatch }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { mine, offers } = park.games;
  const available = !busy && park.connected && health > 0;

  async function request(work) {
    setBusy(true);
    setError('');
    try { await work(); } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  return (
    <Dialog title="대결방" kind="skytrail-hall" onClose={onClose}>
      {mine ? <section className="skytrail-wager" aria-label="내 게임방">
        <strong>{roomNames[mine.mode]} · 1인당 코인 {mine.amount}개</strong>
        <p>{mine.status === 'matched' ? `${mine.host ? mine.guest : mine.name} 님과 매칭됐어요. 두 집사가 퀘스트를 마치면 자동으로 입장해요.`
          : mine.status === 'claimed' ? '상대가 건 코인을 확인하는 중이에요.'
            : mine.status === 'draft' ? '건 코인을 확인하는 중이에요.' : `${mine.target ? `${mine.target} 님` : '다른 집사'}의 수락을 기다리는 중이에요.`}</p>
        <div className="catalog-actions">
          {mine.status === 'matched' && canResume && <button className="button button-primary" type="button" disabled={!available}
            onClick={onResumeMatch}>입장 대기 다시 시작</button>}
          {!mine.started && <button className="button" type="button" disabled={busy || !park.connected}
            onClick={() => request(() => park.game('cancel', { id: mine.id }))}>제안 취소</button>}
        </div>
      </section> : <GameForm park={park} coins={coins} health={health} onReserve={onReserve} onSent={onClose} />}
      <h3>열린 제안</h3>
      {offers.length ? <ul className="skytrail-hall-list">{offers.map((offer) => <li key={offer.id}>
        <div><strong>{offer.name}</strong><small>{roomNames[offer.mode]} · 1인당 코인 {offer.amount}개</small></div>
        <button className="button" type="button" disabled={!available || Boolean(mine) || coins < offer.amount}
          aria-label={`${offer.name} 님의 제안 수락`} onClick={() => request(async () => {
            await reserveAndConfirm(park, onReserve, await park.game('claim', { id: offer.id }), 'accept');
            onAccepted();
          })}>{coins < offer.amount ? '코인 부족' : '수락'}</button>
      </li>)}</ul> : <p>열린 제안이 없어요.</p>}
      {error && <p role="alert">{error}</p>}
      <button className="button" type="button" onClick={onClose}>마을 계속하기</button>
    </Dialog>
  );
}

export function SkytrailParkRoom({ session, Arena, onReturn, onOutcome, paused, tools }) {
  const [room, setRoom] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const seq = useRef(0);
  const sent = useRef(null);
  const phase = useRef(null);
  const localPause = useRef(null);
  const deliver = useEffectEvent(onOutcome);
  const leaveRoom = useEffectEvent(onReturn);
  const setRoomPaused = useRoomPauseCommands(room, session.playerId, command);

  const syncPause = useEffectEvent(() => {
    if (!connected || !room || ['waiting', 'finished'].includes(room.phase)) return;
    if (paused && localPause.current !== room.roundId) {
      localPause.current = room.roundId;
      setRoomPaused(true);
    } else if (!paused && localPause.current === room.roundId) {
      localPause.current = null;
      setRoomPaused(false);
    }
  });
  useEffect(() => { syncPause(); }, [paused, connected, room?.roundId, room?.phase]);

  useEffect(() => {
    const controller = new AbortController();
    let retry;
    async function connect() {
      try {
        const canRetry = await watchRoom(session, controller.signal, (next) => {
          phase.current = next.phase;
          setRoom(next);
          setConnected(true);
          if (next.parkOutcome && sent.current !== next.parkOutcome.id) {
            sent.current = next.parkOutcome.id;
            deliver(next.parkOutcome);
          }
        });
        if (controller.signal.aborted) return;
        if (!canRetry) {
          setError('방 연결이 끝났어요. 마을로 돌아가 다시 참가해 주세요.');
          setConnected(false);
          return;
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      setConnected(false);
      retry = setTimeout(connect, 700);
    }
    connect();
    return () => {
      controller.abort();
      clearTimeout(retry);
      if (phase.current && !['waiting', 'finished'].includes(phase.current)) {
        partyRequest('/command', { action: 'leave' }, session, true).catch(() => {});
      }
    };
  }, [session]);

  // 결과 화면 없이 마을로 돌아간다. 결과는 마을 화면 가운데와 알림으로 보여준다.
  const finished = room?.phase === 'finished';
  const settled = Boolean(room?.parkOutcome);
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => leaveRoom(), settled ? 0 : 1500);
    return () => clearTimeout(timer);
  }, [finished, settled]);

  async function command(action, extra = {}) {
    try {
      setError('');
      await partyRequest('/command', { action, roundId: room?.roundId, ...extra }, session);
    } catch (reason) {
      setError(reason.message);
    }
  }

  function sendInput(point, down) {
    if (connected && room && !room.paused && !paused) {
      partyRequest('/input', { ...point, down, seq: ++seq.current, roundId: room.roundId, pauseVersion: room.pauseVersion }, session).catch(() => {});
    }
  }

  return (
    <section className="skytrail-quest" aria-labelledby="park-room-title">
      <header className="skytrail-quest-header">
        <div>
          <h2 id="park-room-title">{roomNames[session.mode]}</h2>
          <p>{roomRules[session.mode]}
            {room?.wager && ` · 각자 코인 ${room.wager.amount}개 걸기`}</p>
        </div>
        <div className="skytrail-quest-tools">
          <button type="button" className="button" onClick={onReturn}>마을로 돌아가기</button>
          {tools}
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {!connected && <p role="status">방에 연결하는 중이에요.</p>}
      {room && <RoomPauseNotice room={room} me={session.playerId} connected={connected} onResume={() => setRoomPaused(false)} />}
      {room?.phase === 'waiting' && (
        <div className="skytrail-quest-result">
          <p>참가자 {room.players.filter((player) => player.connected).length} / 2명</p>
          <ul>{room.players.map((player) => <li key={player.id}>{player.name}</li>)}</ul>
          <p>두 집사가 연결되면 대결이 자동으로 시작돼요.</p>
        </div>
      )}
      {room && room.phase !== 'waiting' && room.phase !== 'finished' && (
        <div className="arcade-board party-board"><Arena key={room.roundId} room={room} me={session.playerId}
          sendInput={sendInput} command={command} connected={connected} /></div>
      )}
    </section>
  );
}
