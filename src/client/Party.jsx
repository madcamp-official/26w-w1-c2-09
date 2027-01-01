import { catArrows } from './catControls.js';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CircleHelp, Copy, Hand, PawPrint, RotateCcw, Zap } from 'lucide-react';
import { AUDIENCE_EFFECTS, CHASE_VERSUS, HAND_COLORS, PARTY_MODES, findPartyMode } from '../game/modes.js';
import { findBackground } from './backgrounds.js';
import { usesTouch } from './device.js';
import { findCharacter } from './characters.js';
import { RestingSprites, WalkingSprites } from './CatSprites.jsx';
import { GameCatalog } from './GameCatalog.jsx';
import { ModeGuide } from './GameGuide.jsx';
import { GameIntro } from './GameIntro.jsx';
import { GamePreferences } from './GamePreferences.jsx';
import { PartyChaseArena } from './MochiChase.jsx';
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

// 술래잡기는 Unity 화면에서 진행해서 배경을 고르지 않는다.
const CHASE_BACKGROUND = 'white-bedroom';

function PartyEntry({
  nickname, onNickname, background, onBackgroundChange,
  onEnter, notice, initialMode, invited, onRank, onHelp,
}) {
  const [modeId, setModeId] = useState(() => findPartyMode(initialMode)?.id ?? null);
  const [code, setCode] = useState(inviteCode);
  const [joining, setJoining] = useState(() => invited && Boolean(inviteCode()));
  const [spectate, setSpectate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const working = useRef(false);
  const mode = findPartyMode(modeId);
  const chase = modeId === CHASE_VERSUS;

  async function enter(event) {
    event.preventDefault();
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
        ? await partyRequest('/' + encodeURIComponent(code) + '/join', { nickname: name, spectator: spectate })
        : await partyRequest('', { nickname: name, mode: modeId, background: chase ? CHASE_BACKGROUND : background });
      onEnter(session);
    } catch (error) {
      setError(error.message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function open(id, join = false) {
    setModeId(id);
    setJoining(join);
    setError('');
    window.scrollTo({ top: 0 });
  }

  if (!mode && !joining) {
    return (
      <>
        {notice && <p role="alert" className="form-error party-notice">{notice}</p>}
        <GameCatalog title="함께하기" id="party-catalog" modes={PARTY_MODES} onSelect={open}
          action={<div className="catalog-actions">
            <button type="button" className="button catalog-secondary" onClick={() => onHelp()}>
              게임 방법
            </button>
            <button type="button" className="button catalog-secondary" onClick={() => open(null, true)}>
              코드로 참가
            </button>
          </div>} />
      </>
    );
  }

  return (
    <GameIntro {...(joining ? { title: '코드로 참가' } : { mode, background: chase ? CHASE_BACKGROUND : background })}
      onBack={() => open(null)} busy={busy}
      setup={<form className="intro-setup lobby-form" onSubmit={enter}>
        <div className="catalog-field">
          <label htmlFor="party-nickname">닉네임</label>
          <input id="party-nickname" value={nickname} required minLength={2} maxLength={20} autoComplete="nickname"
            onChange={(event) => { onNickname(event.target.value); setError(''); }}
            disabled={busy} placeholder="닉네임" />
        </div>
        {joining ? (
          <>
            <div className="catalog-field">
              <label htmlFor="party-code">방 코드</label>
              <input id="party-code" value={code} required minLength={6} maxLength={6} pattern="[A-Z2-9]{6}"
                onChange={(event) => { setCode(event.target.value.toUpperCase().replace(/[^A-Z2-9]/g, '')); setError(''); }}
                spellCheck={false} autoComplete="off" placeholder="6자리 코드" disabled={busy} />
            </div>
            {PARTY_MODES.some(({ spectatorMin }) => spectatorMin) && <label className="party-spectator-choice">
              <input type="checkbox" checked={spectate} onChange={(event) => setSpectate(event.target.checked)} disabled={busy} />
              관객으로 참가 · 관객 난입 모드
            </label>}
          </>
        ) : !chase && <GamePreferences backgroundId={background} onBackgroundChange={onBackgroundChange} />}
        {(error || notice) && <p role="alert" className="form-error">{error || notice}</p>}
        <div className="intro-buttons">
          <button className="intro-start" disabled={busy}>
            {busy ? '연결 중…' : joining ? '방 참가' : '방 만들기'}
          </button>
          {!joining && mode.ranked !== false && <button type="button" className="intro-link" disabled={busy} onClick={() => onRank(modeId)}>랭킹</button>}
        </div>
      </form>}
    />
  );
}

const roleNames = { cat: '고양이', guide: '손 이동', press: '쓰다듬기', spectator: '관객' };

function PlayerList({ players, me, hostId, active, showScores = false }) {
  return (
    <ul className="party-roster" aria-label={showScores ? '실시간 점수' : '참가자 목록'}>
      {players.map((player) => (
        <li key={player.id} className={player.survived ? '' : 'party-player--out'} style={colorStyle(player.color)}>
          {player.role === 'cat' ? <PawPrint size={16} /> : <i className="party-color" />}
          <strong>{player.name}</strong>
          <span className="party-player-note">
            {player.id === me ? '나 · ' : ''}{!player.connected ? '연결 끊김'
              : active === player.id ? '쓰다듬는 차례' : !player.survived ? '탈락'
                : roleNames[player.role] ?? (player.id === hostId ? '방장' : '집사')}
          </span>
          {showScores && player.role !== 'spectator' && <b className="party-player-score">{player.score}{player.role === 'cat' ? '명' : '점'}</b>}
        </li>
      ))}
    </ul>
  );
}

function PartyWaiting({ room, me, canAct, command, onHelp }) {
  const [copied, setCopied] = useState(false);
  const link = useRef(null);
  const rules = findPartyMode(room.mode);
  const host = room.hostId === me;
  const audienceCount = room.players.filter(({ role }) => role === 'spectator').length;
  const playerCount = room.players.length - audienceCount;
  const allPresent = playerCount >= rules.min && audienceCount >= (rules.spectatorMin ?? 0)
    && room.players.every(({ connected }) => connected);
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
      {mine?.role === 'sitter' && room.mode !== CHASE_VERSUS && (
        <fieldset className="party-palette" disabled={!canAct}>
          <legend>손 색</legend>
          {HAND_COLORS.map(({ name }, index) => (
            <button key={name} aria-label={name} aria-pressed={mine.color === index} style={colorStyle(index)}
              disabled={room.players.some((player) => player.id !== me && player.color === index)}
              onClick={() => command('color', { color: index })} />
          ))}
        </fieldset>
      )}
      <p className="party-setup">{rules.spectatorMin ? `집사 ${playerCount}명 · 관객 ${audienceCount}명`
        : `${room.players.length}/${rules.max}명`} · {rules.detail}</p>
      <button type="button" className="text-button party-guide" onClick={onHelp}>
        <CircleHelp size={16} /> 이 게임 방법 보기
      </button>
      {rules.spectatorMin && !allPresent && <p className="party-setup">집사 2명과 관객 1명이 모이면 시작할 수 있어요.</p>}
      {host ? <button className="button button-primary" disabled={!canAct || !allPresent} onClick={() => command('start')}>대결 시작</button>
        : <p className="party-setup">방장이 시작할 때까지 기다려 주세요.</p>}
    </div>
  );
}

function SharedPress({ enabled, sendInput }) {
  const input = useRef(null);
  const send = useRef(sendInput);
  send.current = sendInput;
  const [held, setHeld] = useState(false);
  const point = { x: 0, y: 0 };

  function end() {
    if (input.current === null) return;
    input.current = null;
    setHeld(false);
    send.current(point, false);
  }

  useEffect(() => {
    if (!enabled) return;
    const keepAlive = setInterval(() => {
      if (input.current !== null) send.current(point, true);
    }, 120);
    window.addEventListener('blur', end);
    document.addEventListener('visibilitychange', end);
    return () => {
      clearInterval(keepAlive);
      window.removeEventListener('blur', end);
      document.removeEventListener('visibilitychange', end);
      end();
    };
  }, [enabled]);

  function start(id) {
    if (!enabled || input.current !== null) return;
    input.current = id;
    setHeld(true);
    send.current(point, true);
  }

  return <button type="button" className="button button-primary shared-press" disabled={!enabled} aria-pressed={held}
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      start(event.pointerId);
    }}
    onPointerUp={(event) => { if (input.current === event.pointerId) end(); }}
    onPointerCancel={end} onLostPointerCapture={end} onBlur={end}
    onKeyDown={(event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      start(event.key);
    }}
    onKeyUp={(event) => {
      if (input.current !== event.key) return;
      event.preventDefault();
      end();
    }}>
    <Hand size={18} /> 길게 눌러 쓰다듬기
  </button>;
}

function CoopStatus({ room, self, connected, command }) {
  const { coop } = room;
  if (!coop) return null;
  const goal = room.teamGoal ?? findPartyMode(room.mode).teamGoal;
  const shared = room.mode === 'shared';
  const runner = room.players.find(({ id }) => id === coop.active);
  return (
    <section className="party-coop" aria-label="협동 현황">
      <div><strong>팀 점수</strong><b>{coop.score} / {goal}점</b></div>
      <progress aria-label="팀 점수 목표" value={coop.score} max={goal} />
      {shared ? <p>내 역할 <strong>{roleNames[self?.role]}</strong> · 남은 기회 <strong>{coop.lives}회</strong></p>
        : <>
          <p>현재 차례 <strong>{runner?.name ?? '—'}</strong> · {Math.ceil(coop.turnMs / 1_000)}초 · 배율 <strong>×{coop.multiplier}</strong></p>
          {coop.receiveMs > 0 && <p className="relay-receive">이어받기 {Math.ceil(coop.receiveMs / 1_000)}초</p>}
          <button type="button" className="button button-primary relay-pass"
            onClick={() => command('pass')}
            disabled={!connected || self?.id !== coop.active || !coop.passReady || Boolean(self?.hand)}>
            차례 넘기기
          </button>
        </>}
    </section>
  );
}

const effectName = (effect) => AUDIENCE_EFFECTS.find(({ id }) => id === effect)?.name ?? '기본 규칙';

function AudienceVote({ audience, spectator, connected, command, countdown }) {
  return (
    <section className="party-ballot" aria-label="관객 투표">
      <div><strong>{audience.heat}/3라운드</strong> · 적용 효과 <b>{effectName(audience.effect)}</b></div>
      {audience.heat < 3 && <>
        <p>{countdown ? '첫 라운드가 시작되면 관객 투표가 열려요.'
          : `다음 라운드 투표 · ${Math.ceil(audience.votingMs / 1_000)}초`}</p>
        <div className="party-ballot-options">
          {AUDIENCE_EFFECTS.map(({ id, name, detail }) => (
            <button key={id} type="button" className="button" title={detail}
              aria-pressed={audience.vote === id} disabled={!spectator || !connected || audience.votingMs === 0}
              onClick={() => command('vote', { effect: id, heat: audience.heat })}>
              {name} <span>{audience.votes[id]}표</span>
            </button>
          ))}
        </div>
      </>}
    </section>
  );
}

export function PartyArena({ room, me, sendInput, command, connected }) {
  const [held, setHeld] = useState(null);
  const [catClickMode, setCatClickMode] = useState(false);
  const arena = useRef(null);
  const pointer = useRef(null);
  const self = room.players.find(({ id }) => id === me);
  const isCat = self?.role === 'cat';
  const guide = self?.role === 'guide';
  const press = self?.role === 'press';
  const spectator = self?.role === 'spectator';
  const relay = room.mode === 'relay';
  const shared = room.mode === 'shared';
  const playing = connected && self?.survived && room.phase !== 'countdown' && room.phase !== 'finished';
  const canAim = playing && !press && !spectator && (!relay || room.coop.active === me);
  const canMove = playing && !spectator && (isCat || !findPartyMode(room.mode).hasCatPlayer);
  useEffect(() => { arena.current?.focus({ preventScroll: true }); }, [room.roundId]);
  const character = findCharacter(room.character);
  const background = findBackground(room.background);
  const warning = room.phase === 'warning';
  const looking = room.phase === 'looking';
  const cat = room.cat;
  const walkStep = Math.floor((room.remainingMs ?? room.elapsedMs) / 125) % character.walk.length;
  const walking = cat.walking && !looking && !warning;
  const alert = looking || warning;
  const rigPose = character.rig && alert ? (looking ? 'turn' : 'warning') : null;
  const send = useRef(sendInput);
  send.current = sendInput;

  useEffect(() => {
    const timer = setInterval(() => {
      if (canAim && pointer.current && !isCat) send.current(pointer.current.point, true);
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
  }, [canAim, isCat, room.roundId]);

  const lastMove = useRef(0);
  function aim(event, opening) {
    const target = event.currentTarget;
    if (catClickMode && !isCat && canMove) {
      if (opening && event.button === 0) {
        target.focus({ preventScroll: true });
        command('cat-move', pointIn(target, event.clientX, event.clientY));
      }
      return;
    }
    if (!canAim) return;
    if (guide && !opening && !pointer.current && event.pointerType === 'mouse') {
      if (performance.now() - lastMove.current >= 45) {
        sendInput(pointIn(target, event.clientX, event.clientY), true);
        lastMove.current = performance.now();
      }
      return;
    }
    if (opening) {
      if (event.button !== 0 || pointer.current) return;
      target.setPointerCapture(event.pointerId);
      event.preventDefault();
    } else if (pointer.current?.id !== event.pointerId) return;
    const point = pointIn(target, event.clientX, event.clientY);
    pointer.current = { id: event.pointerId, point };
    if (self?.role === 'sitter') setHeld(point);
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
    sendInput(input.point, isCat || guide);
  }

  const lastNudge = useRef(0);
  const nudge = (event) => {
    if (!Object.hasOwn(catArrows, event.key) || !canMove) return;
    event.preventDefault();
    const now = performance.now();
    if (event.repeat && now - lastNudge.current < 140) return;
    lastNudge.current = now;
    const moveHand = guide && event.shiftKey;
    const position = moveHand ? room.coop.aim : cat;
    const [dx, dy] = catArrows[event.key];
    const point = { x: Math.min(1, Math.max(0, position.x + dx * .13)),
      y: Math.min(1, Math.max(0, position.y + dy * .10)) };
    if (isCat || moveHand) sendInput(point, true);
    else command('cat-move', point);
  };
  const sitter = room.match && room.players.find(({ role }) => role === 'sitter');
  const { rescue, audience } = room;
  const revival = rescue?.notice && room.players.find(({ id }) => id === rescue.notice.revived);
  const hands = room.players.filter((player) => player.role === 'sitter'
    && (player.id === me ? held && playing : player.hand));
  return (
    <div className="party-round">
      <div className="party-hud">
        <h2>{character.name}의 {background.name}</h2>
        {room.remainingMs !== null && <span>남은 시간 <strong>{Math.ceil(room.remainingMs / 1_000)}초</strong></span>}
      </div>
      <CoopStatus room={room} self={self} connected={connected} command={command} />
      {rescue && <div className="party-coop rescue-strip" aria-label="구출 현황">
        <div><strong>남은 구출 {rescue.charges}회</strong><b>구출 성공 {rescue.total}회</b></div>
        {revival ? <p role="status">{revival.name}님이 돌아왔어요! 구출 보너스 +15점</p>
          : rescue.mark && <p>살아 있는 집사가 발자국을 0.8초 누르면 친구가 돌아와요.</p>}
      </div>}
      {audience && <AudienceVote audience={audience} spectator={spectator} connected={connected} command={command}
        countdown={room.phase === 'countdown'} />}
      {sitter && <div className="party-goal">
        <span>{room.match.heat}/2라운드 · 쓰다듬은 시간 <strong>{Math.min(20, sitter.petMs / 1_000).toFixed(1)} / 20초</strong></span>
        <progress max={20_000} value={sitter.petMs} aria-label="20초 쓰다듬기 목표" />
      </div>}
      {canMove && !isCat && (
        <button type="button" className="button party-cat-control" aria-pressed={catClickMode}
          onClick={() => {
            setCatClickMode(!catClickMode);
            arena.current?.focus({ preventScroll: true });
          }}>
          {catClickMode ? '고양이 이동 중 · 쓰다듬기로 전환' : '클릭으로 고양이 이동'}
        </button>
      )}
      <div ref={arena} className={`scene party-scene ${warning ? 'scene--warning' : ''} ${audience?.effect === 'dark' ? 'party-scene--dark' : ''}`}
        tabIndex={0} aria-label={isCat ? '고양이 이동 영역. 화살표로도 움직일 수 있어요.'
          : guide ? '방향키로 고양이 이동, Shift와 방향키로 공용 손 이동' : '대결 경기장'}
        onKeyDown={nudge} onPointerDown={(event) => aim(event, true)} onPointerMove={(event) => aim(event, false)}
        onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
        onContextMenu={(event) => event.preventDefault()}>
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <div className={`party-cat ${walking ? 'party-cat--walking' : ''}`}
          style={{ left: `${cat.x * 100}%`, top: `${cat.y * 100}%`, '--direction': cat.direction }}>
          {walking ? <span className="party-walk" role="img" aria-label={character.name}>
            <span className="party-walk-square"><WalkingSprites character={character} step={walkStep} /></span>
          </span> : alert && !character.rig && <img src={character.turn} alt={character.name} draggable="false" />}
          <span className={`party-walk ${walking || (alert && !character.rig) ? 'party-walk--hidden' : ''}`} role="img" aria-label={character.name}>
            <span className="party-walk-square"><RestingSprites character={character} pose={rigPose ?? cat.pose ?? 'sit'} /></span>
          </span>
          {warning && <span className="party-warning" role="status">💢</span>}
        </div>
        {rescue?.mark && <div className="rescue-mark" aria-label="구출 발자국"
          style={{ left: `${rescue.mark.x * 100}%`, top: `${rescue.mark.y * 100}%` }}>
          <PawPrint size={23} aria-hidden="true" />
          <span>구출</span>
          <progress aria-label="발자국 누른 시간" max={1} value={rescue.progress} />
        </div>}
        {shared && <span className={`party-hand party-hand--shared ${room.coop.touching ? 'party-hand--pet' : ''}`}
          style={{ ...colorStyle(2), left: `${room.coop.aim.x * 100}%`, top: `${room.coop.aim.y * 100}%` }}>
          <img src={handAsset} alt="" draggable="false" /><b>{room.coop.pressed ? '누르는 중' : '공용 손'}</b>
        </span>}
        {hands.map((player) => {
          const hand = player.id === me ? held : player.hand;
          return <span key={player.id} className={`party-hand ${player.touching ? 'party-hand--pet' : ''}`}
            style={{ ...colorStyle(player.color), left: `${hand.x * 100}%`, top: `${hand.y * 100}%` }}>
            <img src={handAsset} alt="" draggable="false" /><b>{player.name}</b>
          </span>;
        })}
        {room.phase === 'countdown' && <div className="party-countdown" aria-live="polite">{Math.max(1, Math.ceil(room.startedInMs / 1_000))}</div>}
        <span className="party-hint">
          {spectator ? '경기를 보면서 다음 라운드에 투표하세요.'
            : !self?.survived ? (rescue?.charges ? '다른 집사가 발자국을 누르면 돌아올 수 있어요.'
              : audience && audience.heat < 3 ? '다음 라운드에서 다시 쓰다듬을 수 있어요.' : '탈락했어요. 남은 집사들을 지켜보세요.')
            : warning ? (isCat ? '돌아볼 준비 중!' : '곧 돌아봐요. 손을 떼세요!')
              : catClickMode && canMove ? '바닥을 누르거나 방향키로 고양이를 옮기세요.'
              : guide ? (usesTouch() ? '화면을 밀어 공용 손을 옮기세요.' : '포인터나 Shift와 방향키로 공용 손을 옮기세요.')
                : press ? '손이 고양이에 닿으면 아래 버튼을 길게 누르세요.'
                  : relay && !canAim ? '앞사람이 넘기면 고양이를 눌러 이어받으세요.'
                    : isCat ? (usesTouch() ? '바닥을 눌러 움직이세요.' : '바닥을 누르거나 방향키로 움직이세요.') : '고양이를 길게 눌러 쓰다듬으세요.'}
        </span>
      </div>
      {press && <SharedPress enabled={playing} sendInput={sendInput} />}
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
      <PlayerList players={room.players} me={me} hostId={room.hostId} active={room.coop?.active} showScores={!shared} />
    </div>
  );
}

function ChaseResult({ room, me, command, connected, leave }) {
  const { heat, rounds, complete, winnerId, replayReady, replayCount } = room.chaseMatch;
  const { reason, winner } = room.result;
  const playerName = (id) => room.players.find((player) => player.id === id)?.name;
  const everyoneConnected = connected && room.players.every((player) => player.connected);
  const roundWinner = rounds.at(-1).winnerId;

  return (
    <div className="party-result">
      <span className="result-paw"><PawPrint size={26} /></span>
      <h2>{complete ? '술래잡기 최종 결과' : `${heat}라운드 결과`}</h2>
      {reason === 'left' && <p>한 명이 나가서 경기가 종료됐어요.</p>}
      {reason === 'load-timeout' && <p>두 사람의 게임 화면이 제시간에 준비되지 않았어요.</p>}
      {complete ? <p className="party-winner">{winnerId ? `최종 승리 · ${playerName(winnerId)}` : '무승부'}</p>
        : roundWinner && <p className="party-winner">{winner === 'cat' ? '고양이 승리' : '집사 승리'} · {playerName(roundWinner)}</p>}
      {rounds.map(({ sitterId, caughtMs, winnerId: roundWinnerId }, index) => (
        <p className="party-last" key={index}>
          {index + 1}라운드 집사 {playerName(sitterId)} · {caughtMs !== null ? `${(caughtMs / 1_000).toFixed(3)}초 만에 잡음`
            : roundWinnerId ? '60초 동안 잡지 못함' : '경기 중단'}
        </p>
      ))}
      <PlayerList players={room.players} me={me} hostId={room.hostId} />
      <div className="party-result-actions">
        {complete && <button className="button button-primary" disabled={!everyoneConnected || replayReady}
          onClick={() => command('chase-replay')}><RotateCcw size={16} /> 재대결 ({replayCount}/2)</button>}
        {!complete && roundWinner && <button className="button button-primary" disabled={!everyoneConnected}
          onClick={() => command('chase-next')}><RotateCcw size={16} /> 역할 바꿔 2라운드 시작</button>}
        {room.hostId === me && (complete || !roundWinner || !everyoneConnected) && <button className="button" disabled={!connected}
          onClick={() => command('rematch')}>다시 대기실</button>}
        <button className="button" onClick={leave}>방 나가기</button>
      </div>
      {replayReady && <p role="status" className="party-setup">상대가 재대결을 선택하면 시작해요.</p>}
    </div>
  );
}

function PartyResult({ room, me, command, connected, leave, onRank }) {
  if (room.mode === CHASE_VERSUS) {
    return <ChaseResult room={room} me={me} command={command} connected={connected} leave={leave} />;
  }
  const ordered = [...room.players].sort((a, b) => Number(a.role === 'cat') - Number(b.role === 'cat') || b.score - a.score);
  const names = (ids) => ids.map((id) => room.players.find((player) => player.id === id)?.name).filter(Boolean).join(', ');
  const { winners, survivors, last, reason } = room.result;
  const coop = room.coop;
  const hunt = room.mode === 'hunt' || room.mode === 'rescue';
  const match = room.match;
  const nextHeat = match?.heat === 1 && room.players.every(({ connected }) => connected);
  const showMatchWinners = match?.winners?.length > 1 ? '최종 무승부' : `최종 승리 · ${names(match?.winners ?? [])}`;
  return (
    <div className="party-result">
      <span className="result-paw"><PawPrint size={26} /></span>
      <h2>대결 결과</h2>
      <p className="party-winner">{coop ? (reason === 'target' ? '팀 목표 달성!' : '협동 종료')
        : winners.length === 0 ? '대결 종료'
        : match ? (match.winners ? showMatchWinners : `1라운드 승리 · ${names(winners)}`)
          : hunt ? (reason === 'caught' ? `고양이 승리 · ${names(winners)}` : `집사 승리 · ${names(winners)}`)
          : (winners.length > 1 ? `공동 1위 · ${names(winners)}` : `승리 · ${names(winners)}`)}</p>
      {hunt && <p className="party-last">마지막까지 살아남은 집사 <strong>{names(last) || '없음'}</strong>
        {!survivors.length && last.length > 0 && <small>전원 탈락 · 마지막 탈락 기준</small>}</p>}
      {room.result.rescues != null && <p className="party-last">구출 성공 <strong>{room.result.rescues}회</strong></p>}
      {room.audience && <p className="party-last">{room.audience.applied.map(({ heat, effect, votes }) => (
        <span key={heat}>{heat}라운드 · {effectName(effect)}{votes ? ` (${votes}표)` : ''}</span>
      ))}</p>}
      {match && <p className="party-last">
        {match.first && <span>1라운드 집사 {names([match.first.sitter])} · {(match.first.petMs / 1_000).toFixed(2)}초</span>}
        <span>{match.heat}라운드 집사 {names([room.result.sitter])} · {(room.result.petMs / 1_000).toFixed(2)}초</span>
      </p>}
      {coop && <p className="party-last">팀 최종 점수 <strong>{room.result.score}점</strong>
        {room.mode === 'relay' && <span>이어받기 {coop.passes}회 · 최장 연속 {coop.bestStreak}회</span>}
      </p>}
      <h3>{room.mode === 'shared' ? '참가자' : '최종 점수'}</h3>
      <PlayerList players={ordered} me={me} hostId={room.hostId} showScores={room.mode !== 'shared'} />
      {room.rankingSave === 'saving' && <p role="status" className="party-setup">랭킹 기록을 저장하고 있어요…</p>}
      {room.rankingSave === 'failed' && <p role="alert" className="form-error">랭킹 기록을 저장하지 못했어요.</p>}
      <div className="party-result-actions">
        <button className="button" disabled={room.rankingSave === 'saving'} onClick={() =>
          onRank(room.mode, room.players.find(({ id }) => id === me)?.role === 'cat' ? 'cat' : 'sitter')}>랭킹 보기</button>
        {room.hostId === me && nextHeat && <button className="button button-primary" disabled={!connected}
          onClick={() => command('next')}><RotateCcw size={16} /> 역할 교대하기</button>}
        {room.hostId === me && !nextHeat && <button className="button button-primary" disabled={!connected}
          onClick={() => command('rematch')}><RotateCcw size={16} /> 다시 대기실</button>}
        <button className="button" onClick={leave}>방 나가기</button>
      </div>
    </div>
  );
}

export function Party({
  nickname, onNickname, background, onBackgroundChange, onRank, initialMode, visit, onHelp,
}) {
  const [session, setSession] = useState(() => savedRoom(inviteCode()));
  const [room, setRoom] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  // 방에 들어오면 대기실에서 그 게임의 방법을 한 번 띄운다. 게임이 시작되면 저절로 닫힌다.
  const [guideOpen, setGuideOpen] = useState(false);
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

  const started = Boolean(room) && room.phase !== 'waiting';
  useEffect(() => { if (started) setGuideOpen(false); }, [started]);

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

  if (!session) {
    return (
      <PartyEntry key={visit} initialMode={initialMode} invited={visit === 0} nickname={nickname} onNickname={onNickname}
        background={background}
        onBackgroundChange={onBackgroundChange} notice={error} onRank={onRank} onHelp={onHelp}
        onEnter={(next) => { rememberRoom(next); setError(''); setGuideOpen(true); setSession(next); }} />
    );
  }

  return (
    <div className="arcade-board party-board">
      <div className="party-shell">
        <button className="text-button party-back" onClick={leave}><ArrowLeft size={17} /> 방 나가기</button>
        <div className="party-content">
          <h1><Hand aria-hidden="true" />{room ? findPartyMode(room.mode).name : '방에 연결 중'}</h1>
          {!connected && <p role="status" className="party-setup">연결을 기다리고 있어요…</p>}
          {error && <p role="alert" className="form-error">{error}</p>}
          {room?.phase === 'waiting' && <PartyWaiting room={room} me={session.playerId} canAct={connected} command={command} onHelp={() => setGuideOpen(true)} />}
          {room && room.phase !== 'waiting' && room.phase !== 'finished' && (
            room.mode === CHASE_VERSUS
              ? <PartyChaseArena key={room.roundId} room={room} me={session.playerId}
                sendInput={sendInput} command={command} connected={connected} />
              : <PartyArena room={room} me={session.playerId} sendInput={sendInput} command={command} connected={connected} />
          )}
          {room?.phase === 'finished' && <PartyResult onRank={onRank} room={room} me={session.playerId} command={command}
            connected={connected} leave={leave} />}
        </div>
      </div>
      {guideOpen && room?.phase === 'waiting' && <ModeGuide modeId={room.mode} onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
