import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Hand, PawPrint, Play, RotateCcw, Users, Zap } from 'lucide-react';
import { HAND_COLORS, PARTY_MODES, findPartyMode } from '../game/modes.js';
import { findBackground } from './backgrounds.js';
import { findCharacter } from './characters.js';
import { inviteCode, partyRequest, rememberRoom, savedRoom, watchRoom } from './partyClient.js';
import handAsset from '../assets/hand-back.webp';

const pointIn = (element, x, y) => {
  const rect = element.getBoundingClientRect();
  const unit = (value, start, span) => Math.max(0, Math.min(1, (value - start) / span));
  return { x: unit(x, rect.left, rect.width), y: unit(y, rect.top, rect.height) };
};

const colorStyle = (color) => ({
  '--hand-color': HAND_COLORS[color].hex,
  '--hand-angle': HAND_COLORS[color].angle + 'deg',
});

function PartyEntry({ nickname, onNickname, character, background, onEnter, notice }) {
  const [mode, setMode] = useState(PARTY_MODES[0].id);
  const [code, setCode] = useState(inviteCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const working = useRef(false);

  async function enter(joining) {
    if (working.current) return;
    const name = nickname.normalize('NFKC').trim();
    if (name.length < 2 || name.length > 20) {
      setError('닉네임은 2~20자로 입력해 주세요.');
      return;
    }
    working.current = true;
    setBusy(true);
    setError('');
    try {
      const session = joining
        ? await partyRequest('/' + encodeURIComponent(code) + '/join', { nickname: name })
        : await partyRequest('', { nickname: name, mode, character, background });
      onEnter(session);
    } catch (error) {
      setError(error.message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="party-content">
      <h1><Users aria-hidden="true" /> 함께하기</h1>
      <div className="party-nickname">
        <label htmlFor="party-nickname">닉네임</label>
        <input id="party-nickname" value={nickname} minLength={2} maxLength={20} autoComplete="nickname"
          onChange={(event) => onNickname(event.target.value)} disabled={busy} placeholder="예: 모찌집사" />
      </div>
      <div className="party-entry-grid">
        <section className="party-panel">
          <h2>방 만들기</h2>
          <fieldset className="mode-list" disabled={busy}>
            <legend className="sr-only">대결 모드</legend>
            {PARTY_MODES.map(({ id, name, detail, min, max }) => (
              <label className="mode-option" key={id}>
                <input type="radio" name="party-mode" value={id} checked={mode === id} onChange={() => setMode(id)} />
                <span><strong>{name} <small>{min === max ? max : min + '–' + max}인</small></strong><span>{detail}</span></span>
              </label>
            ))}
          </fieldset>
          <p className="party-setup">고양이 {findCharacter(character).name} · 배경 {findBackground(background).name}</p>
          <button className="button button-primary" type="button" onClick={() => enter(false)} disabled={busy}><Play size={17} /> 방 만들기</button>
        </section>
        <form className="party-panel" onSubmit={(event) => { event.preventDefault(); enter(true); }}>
          <h2>초대 코드로 참가</h2>
          <label htmlFor="party-code">방 코드</label>
          <input id="party-code" value={code} required minLength={6} maxLength={6} pattern="[A-Z2-9]{6}"
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ''))}
            spellCheck={false} autoComplete="off" placeholder="6자리 코드" disabled={busy} />
          <button className="button button-primary" disabled={busy}>방 참가</button>
        </form>
      </div>
      {(error || notice) && <p role="alert" className="form-error">{error || notice}</p>}
    </div>
  );
}

function PlayerList({ players, me, hostId, showScores = false }) {
  return (
    <ul className="party-roster" aria-label={showScores ? '실시간 점수' : '참가자 목록'}>
      {players.map((player) => (
        <li key={player.id} className={player.survived ? '' : 'party-player--out'} style={colorStyle(player.color)}>
          {player.role === 'cat' ? <PawPrint size={16} /> : <i className="party-color" />}
          <strong>{player.name}</strong>
          <span className="party-player-note">
            {player.id === me ? '나 · ' : ''}{!player.connected ? '연결 끊김' : player.role === 'cat' ? '고양이'
              : !player.survived ? '탈락' : player.id === hostId ? '방장' : '집사'}
          </span>
          {showScores && <b className="party-player-score">{player.score}{player.role === 'cat' ? '명' : '점'}</b>}
        </li>
      ))}
    </ul>
  );
}

function PartyWaiting({ room, me, canAct, command }) {
  const [copied, setCopied] = useState(false);
  const link = useRef(null);
  const rules = findPartyMode(room.mode);
  const host = room.hostId === me;
  const allPresent = room.players.length >= rules.min && room.players.every(({ connected }) => connected);
  const mine = room.players.find(({ id }) => id === me);
  const invite = new URL(window.location.origin + window.location.pathname);
  invite.searchParams.set('room', room.code);
  return (
    <div className="party-wait">
      <div className="party-invite">
        <span>초대 코드</span>
        <strong>{room.code}</strong>
        <div>
          <input ref={link} readOnly value={invite.href} aria-label="초대 링크" onFocus={(event) => event.currentTarget.select()} />
          <button className="button" type="button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite.href);
              setCopied(true);
            } catch { link.current?.select(); }
          }}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? '복사됨' : '복사'}</button>
        </div>
      </div>
      <PlayerList players={room.players} me={me} hostId={room.hostId} />
      {host && rules.hasCatPlayer && room.players.length > 1 && (
        <label className="party-transfer">고양이 역할 넘기기
          <select value="" disabled={!canAct} onChange={(event) => command('host', { playerId: event.target.value })}>
            <option value="" disabled>참가자 선택</option>
            {room.players.filter(({ id, connected }) => id !== me && connected)
              .map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
          </select>
        </label>
      )}
      {mine?.role === 'sitter' && (
        <fieldset className="party-palette" disabled={!canAct}>
          <legend>손 색</legend>
          {HAND_COLORS.map(({ name }, index) => (
            <button key={name} aria-label={name} aria-pressed={mine.color === index} style={colorStyle(index)}
              disabled={room.players.some((player) => player.id !== me && player.color === index)}
              onClick={() => command('color', { color: index })} />
          ))}
        </fieldset>
      )}
      <p className="party-setup">{room.players.length}/{rules.max}명 · {rules.detail}</p>
      {host ? <button className="button button-primary" disabled={!canAct || !allPresent} onClick={() => command('start')}>대결 시작</button>
        : <p className="party-setup">방장이 시작할 때까지 기다려 주세요.</p>}
    </div>
  );
}

function PartyArena({ room, me, sendInput, command, connected }) {
  const [held, setHeld] = useState(null);
  const pointer = useRef(null);
  const self = room.players.find(({ id }) => id === me);
  const isCat = self?.role === 'cat';
  const playing = connected && self?.survived && room.phase !== 'countdown' && room.phase !== 'finished';
  const character = findCharacter(room.character);
  const background = findBackground(room.background);
  const warning = room.phase === 'warning';
  const looking = room.phase === 'looking';
  const cat = room.cat;
  const pose = looking || warning ? character.turn
    : cat.walking ? character.walk[Math.floor(room.remainingMs / 125) % character.walk.length]
      : character.idle;
  const send = useRef(sendInput);
  send.current = sendInput;

  useEffect(() => {
    const timer = setInterval(() => {
      if (playing && pointer.current && !isCat) send.current(pointer.current.point, true);
    }, 120);
    function clear() {
      if (pointer.current) send.current(pointer.current.point, false);
      pointer.current = null;
      setHeld(null);
    }
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      clearInterval(timer);
      clear();
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, [playing, isCat, room.roundId]);

  const lastMove = useRef(0);
  function aim(event, opening) {
    if (!playing) return;
    const target = event.currentTarget;
    if (opening) {
      if (event.button !== 0 || pointer.current) return;
      target.setPointerCapture(event.pointerId);
      event.preventDefault();
    } else if (pointer.current?.id !== event.pointerId) return;
    const point = pointIn(target, event.clientX, event.clientY);
    pointer.current = { id: event.pointerId, point };
    if (!isCat) setHeld(point);
    if (opening || performance.now() - lastMove.current >= 45) {
      sendInput(point, true);
      lastMove.current = performance.now();
    }
  }

  function release(event) {
    const input = pointer.current;
    if (input?.id !== event.pointerId) return;
    pointer.current = null;
    setHeld(null);
    sendInput(input.point, isCat);
  }

  const nudge = (event) => {
    if (!playing || !isCat || !event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const x = cat.x + (event.key === 'ArrowLeft' ? -0.13 : event.key === 'ArrowRight' ? 0.13 : 0);
    const y = cat.y + (event.key === 'ArrowUp' ? -0.10 : event.key === 'ArrowDown' ? 0.10 : 0);
    sendInput({ x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) }, true);
  };
  const time = Math.ceil(room.remainingMs / 1_000);
  const sitter = room.match && room.players.find(({ role }) => role === 'sitter');
  const hands = room.players.filter((player) => player.role === 'sitter'
    && (player.id === me ? held && playing : player.hand));
  return (
    <div className="party-round">
      <div className="party-hud">
        <h2>{character.name}의 {background.name}</h2>
        <span>남은 시간 <strong>{time}초</strong></span>
      </div>
      {sitter && <div className="party-goal">
        <span>{room.match.heat}/2라운드 · 쓰다듬은 시간 <strong>{Math.min(20, sitter.petMs / 1_000).toFixed(1)} / 20초</strong></span>
        <progress max={20_000} value={sitter.petMs} aria-label="20초 쓰다듬기 목표" />
      </div>}
      <div className={`scene party-scene ${warning ? 'scene--warning' : ''}`}
        tabIndex={0} aria-label={isCat ? '고양이 이동 영역. 화살표로도 움직일 수 있어요.' : '대결 경기장'}
        onKeyDown={nudge} onPointerDown={(event) => aim(event, true)} onPointerMove={(event) => aim(event, false)}
        onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
        onContextMenu={(event) => event.preventDefault()}>
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <div className={`party-cat ${cat.walking && !looking ? 'party-cat--walking' : ''}`}
          style={{ left: `${cat.x * 100}%`, top: `${cat.y * 100}%`, '--direction': cat.direction }}>
          <img src={pose} alt={character.name} draggable="false" />
          {warning && <span className="party-warning" role="status">💢</span>}
        </div>
        {hands.map((player) => {
          const hand = player.id === me ? held : player.hand;
          return <span key={player.id} className={`party-hand ${player.touching ? 'party-hand--pet' : ''}`}
            style={{ ...colorStyle(player.color), left: `${hand.x * 100}%`, top: `${hand.y * 100}%` }}>
            <img src={handAsset} alt="" draggable="false" /><b>{player.name}</b>
          </span>;
        })}
        {room.phase === 'countdown' && <div className="party-countdown" aria-live="polite">{Math.max(1, Math.ceil(room.startedInMs / 1_000))}</div>}
        <span className="party-hint">
          {!self?.survived ? '탈락했어요. 남은 집사들을 지켜보세요.'
            : warning ? (isCat ? '돌아볼 준비 중!' : '곧 돌아봐요. 손을 떼세요!')
              : isCat ? '바닥을 누르거나 방향키로 움직이세요.' : '고양이를 길게 눌러 쓰다듬으세요.'}
        </span>
      </div>
      {isCat && (
        <div className="party-turn">
          <button className="button button-primary" disabled={!playing || room.cooldownMs > 0 || room.turnsLeft === 0} onClick={() => command('warn')}>
            <Zap size={19} />{room.cooldownMs > 0 ? `다시 신호까지 ${(room.cooldownMs / 1_000).toFixed(1)}초`
              : room.turnsLeft === null ? '💢 돌아보기' : `💢 돌아보기 (${room.turnsLeft})`}
          </button>
          {room.fakesLeft !== null && <button className="button" disabled={!playing || room.cooldownMs > 0 || !room.fakesLeft}
            onClick={() => command('fake')}>가짜 신호 ({room.fakesLeft})</button>}
        </div>
      )}
      <PlayerList players={room.players} me={me} hostId={room.hostId} showScores />
    </div>
  );
}

function PartyResult({ room, me, command, connected, leave }) {
  const ordered = [...room.players].sort((a, b) => Number(a.role === 'cat') - Number(b.role === 'cat') || b.score - a.score);
  const names = (ids) => ids.map((id) => room.players.find((player) => player.id === id)?.name).filter(Boolean).join(', ');
  const { winners, survivors, last, reason } = room.result;
  const hunt = room.mode === 'hunt';
  const match = room.match;
  const nextHeat = match?.heat === 1 && room.players.every(({ connected }) => connected);
  const showMatchWinners = match?.winners?.length > 1 ? '최종 무승부' : `최종 승리 · ${names(match?.winners ?? [])}`;
  return (
    <div className="party-result">
      <span className="result-paw"><PawPrint size={26} /></span>
      <h2>대결 결과</h2>
      <p className="party-winner">{winners.length === 0 ? '대결 종료'
        : match ? (match.winners ? showMatchWinners : `1라운드 승리 · ${names(winners)}`)
          : hunt ? (reason === 'caught' ? `고양이 승리 · ${names(winners)}` : `집사 승리 · ${names(winners)}`)
          : (winners.length > 1 ? `공동 1위 · ${names(winners)}` : `승리 · ${names(winners)}`)}</p>
      {hunt && <p className="party-last">마지막까지 살아남은 집사 <strong>{names(last) || '없음'}</strong>
        {!survivors.length && last.length > 0 && <small>전원 탈락 · 마지막 탈락 기준</small>}</p>}
      {match && <p className="party-last">
        {match.first && <span>1라운드 집사 {names([match.first.sitter])} · {(match.first.petMs / 1_000).toFixed(2)}초</span>}
        <span>{match.heat}라운드 집사 {names([room.result.sitter])} · {(room.result.petMs / 1_000).toFixed(2)}초</span>
      </p>}
      <h3>최종 점수</h3>
      <PlayerList players={ordered} me={me} hostId={room.hostId} showScores />
      <div className="party-result-actions">
        {room.hostId === me && nextHeat && <button className="button button-primary" disabled={!connected}
          onClick={() => command('next')}><RotateCcw size={16} /> 역할 교대하기</button>}
        {room.hostId === me && !nextHeat && <button className="button button-primary" disabled={!connected}
          onClick={() => command('rematch')}><RotateCcw size={16} /> 다시 대기실</button>}
        <button className="button" onClick={leave}>방 나가기</button>
      </div>
    </div>
  );
}

export function Party({ nickname, onNickname, character, background, onBack }) {
  const [session, setSession] = useState(() => savedRoom(inviteCode()));
  const [room, setRoom] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const sequence = useRef(Date.now() * 1_000);

  useEffect(() => {
    if (!session) return;
    const abort = new AbortController();
    let retry;
    async function connect() {
      try {
        const canRetry = await watchRoom(session, abort.signal, (next) => {
          setRoom(next);
          setConnected(true);
        });
        if (abort.signal.aborted) return;
        if (!canRetry) {
          rememberRoom(null, session.code);
          setSession(null);
          setRoom(null);
          setConnected(false);
          setError('방 연결이 종료됐어요. 초대 코드가 있으면 다시 참가해 주세요.');
          return;
        }
      } catch {
        if (abort.signal.aborted) return;
      }
      setConnected(false);
      retry = setTimeout(connect, 700);
    }
    connect();
    return () => { abort.abort(); clearTimeout(retry); };
  }, [session]);

  async function command(action, extra = {}) {
    setError('');
    try {
      await partyRequest('/command', { action, roundId: room?.roundId, ...extra }, session, action === 'leave');
    } catch (error) {
      setError(error.message);
    }
  }

  function leave() {
    command('leave');
    rememberRoom(null, session.code);
    setSession(null);
    setRoom(null);
    setConnected(false);
  }

  function sendInput(point, down) {
    if (!connected || !room) return;
    partyRequest('/input', { ...point, down, seq: ++sequence.current, roundId: room.roundId }, session).catch(() => {});
  }

  return (
    <div className="arcade-board party-board">
      <div className="party-shell">
        <button className="text-button party-back" onClick={() => { if (session) leave(); else onBack(); }}>
          <ArrowLeft size={17} />{session ? '방 나가기' : '시작 화면'}
        </button>
        {!session ? (
          <PartyEntry nickname={nickname} onNickname={onNickname} character={character} background={background} notice={error}
            onEnter={(next) => { rememberRoom(next); setError(''); setSession(next); }} />
        ) : (
          <div className="party-content">
            <h1><Hand aria-hidden="true" />{room ? findPartyMode(room.mode).name : '방에 연결 중'}</h1>
            {!connected && <p role="status" className="party-setup">연결을 기다리고 있어요…</p>}
            {error && <p role="alert" className="form-error">{error}</p>}
            {room?.phase === 'waiting' && <PartyWaiting room={room} me={session.playerId} canAct={connected} command={command} />}
            {room && room.phase !== 'waiting' && room.phase !== 'finished' && (
              <PartyArena room={room} me={session.playerId} sendInput={sendInput} command={command} connected={connected} />
            )}
            {room?.phase === 'finished' && <PartyResult room={room} me={session.playerId} command={command} connected={connected} leave={leave} />}
          </div>
        )}
      </div>
    </div>
  );
}
