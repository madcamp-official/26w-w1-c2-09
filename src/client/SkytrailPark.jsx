import { useEffect, useEffectEvent, useRef, useState } from 'react';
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
      timer = setTimeout(pulse, 360);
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
  };
}

const roomNames = { duel: '1:1 쓰담 대결', standoff: '1:1 역할 교대전', shared: '한 손 두 집사' };
const peak = {
  'shared-won': '협업 완료',
  won: '대결 승리',
  failed: '도전 실패 · 체력 −30',
  draw: '도전 종료 · 체력 유지',
};

export function SkytrailGameMenu({ park, coins, health, onReserve, onAccepted, onClose, canResume, onResumeMatch }) {
  const [mode, setMode] = useState('duel');
  const [amount, setAmount] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { mine, offers } = park.games;
  const value = Number(amount);
  const valid = amount.trim() !== '' && Number.isSafeInteger(value) && value >= 0 && value <= coins;
  const available = !busy && park.connected && health > 0;

  async function request(work) {
    setBusy(true);
    setError('');
    try { await work(); } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  async function reserveAndConfirm(draft, action) {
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

  return (
    <Dialog title="대결방" kind="skytrail-hall" onClose={onClose}>
      <p>보유 간식 코인 {coins}개</p>
      {mine ? <section className="skytrail-wager" aria-label="내 게임방">
        <strong>{roomNames[mine.mode]} · 1인당 코인 {mine.amount}개</strong>
        <p>{mine.status === 'matched' ? `${mine.host ? mine.guest : mine.name} 님과 매칭됐어요. 두 집사가 퀘스트를 마치면 자동으로 입장해요.`
          : mine.status === 'claimed' ? '상대가 건 코인을 확인하는 중이에요.'
            : mine.status === 'draft' ? '건 코인을 확인하는 중이에요.' : '다른 집사의 수락을 기다리는 중이에요.'}</p>
        <div className="catalog-actions">
          {mine.status === 'matched' && canResume && <button className="button button-primary" type="button" disabled={!available}
            onClick={onResumeMatch}>입장 대기 다시 시작</button>}
          {!mine.started && <button className="button" type="button" disabled={busy || !park.connected}
            onClick={() => request(() => park.game('cancel', { id: mine.id }))}>제안 취소</button>}
        </div>
      </section> : <form className="skytrail-wager" onSubmit={(event) => {
        event.preventDefault();
        if (available && valid) request(async () => {
          await reserveAndConfirm(await park.game('draft', { mode, amount: value }), 'publish');
          onClose();
        });
      }}>
        <label>게임 종류 <select value={mode} onChange={(event) => setMode(event.target.value)} disabled={busy}>
          {Object.entries(roomNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>1인당 걸 코인 <input type="number" min="0" max={coins} step="1" value={amount}
          onChange={(event) => setAmount(event.target.value)} required disabled={busy} /></label>
        <button className="button button-primary" disabled={!available || !valid}>게임방 만들기</button>
      </form>}
      <h3>열린 제안</h3>
      {offers.length ? <ul className="skytrail-hall-list">{offers.map((offer) => <li key={offer.id}>
        <div><strong>{offer.name}</strong><small>{roomNames[offer.mode]} · 1인당 코인 {offer.amount}개</small></div>
        <button className="button" type="button" disabled={!available || Boolean(mine) || coins < offer.amount}
          aria-label={`${offer.name} 님의 제안 수락`} onClick={() => request(async () => {
            await reserveAndConfirm(await park.game('claim', { id: offer.id }), 'accept');
            onAccepted();
          })}>{coins < offer.amount ? '코인 부족' : '수락'}</button>
      </li>)}</ul> : <p>열린 제안이 없어요.</p>}
      {error && <p role="alert">{error}</p>}
      <button className="button" type="button" onClick={onClose}>마을 계속하기</button>
    </Dialog>
  );
}

export function SkytrailParkRoom({ session, Arena, onReturn, onOutcome, paused }) {
  const [room, setRoom] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const seq = useRef(0);
  const sent = useRef(null);
  const phase = useRef(null);
  const localPause = useRef(null);
  const deliver = useEffectEvent(onOutcome);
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

  const outcome = room?.parkOutcome?.outcome;
  return (
    <section className="skytrail-quest" aria-labelledby="park-room-title">
      <header className="skytrail-quest-header">
        <div>
          <h2 id="park-room-title">{roomNames[session.mode]}</h2>
          <p>{session.mode === 'shared' ? '팀 목표 180점'
            : session.mode === 'standoff' ? '고양이와 집사를 번갈아 맡아 더 오래 쓰다듬은 집사가 이겨요.'
            : '상대가 들킨 뒤 상대 점수를 넘거나, 두 집사가 모두 들키면 점수로 승부해요.'}
            {room?.wager && ` · 각자 코인 ${room.wager.amount}개 걸기`}</p>
        </div>
        <button type="button" className="button" onClick={onReturn}>마을로 돌아가기</button>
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
      {room?.phase === 'finished' && (
        <div className="skytrail-quest-result" role="status">
          <strong>{peak[outcome] ?? '도전 종료'}</strong>
          {session.mode === 'shared' && <p>팀 점수 {room.result.score} / {room.teamGoal}점</p>}
          {session.mode === 'duel' && <p>{room.players.map((player) => `${player.name} ${player.score}점`).join(' · ')}</p>}
          {session.mode === 'standoff' && room.match?.first && <p>{[room.match.first, room.result].map(({ sitter, petMs }) =>
            `${room.players.find(({ id }) => id === sitter)?.name} ${(petMs / 1000).toFixed(1)}초`).join(' · ')}</p>}
          {['won', 'shared-won'].includes(outcome) && <p>성공 보상 간식 코인 1개</p>}
          {room.wager && <p>{outcome === 'won' ? `양쪽이 건 코인 ${room.wager.amount * 2}개 획득`
            : outcome === 'failed' ? `건 코인 ${room.wager.amount}개 차감` : `건 코인 ${room.wager.amount}개 반환`}</p>}
        </div>
      )}
    </section>
  );
}
