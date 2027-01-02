import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { CircleHelp, LayoutGrid, Map, MessageCircle, Minimize, Swords, Trophy, Volume2, VolumeX } from 'lucide-react';
import { SOLO_MODES } from '../game/modes.js';
import { Dialog } from './ui.jsx';
import { PauseButton, SkytrailQuest, validSkytrailQuest } from './SkytrailQuest.jsx';
import { SkytrailChallenge, SkytrailGameMenu, SkytrailInvites, SkytrailParkRoom, useSkytrailPark } from './SkytrailPark.jsx';
import { PARK_TALK } from '../game/parkTalk.js';
import { SkytrailTalk } from './SkytrailTalk.jsx';
import { SkytrailHall } from './SkytrailHall.jsx';
import { createSkytrailProgress } from './skytrailProgress.js';
import { muteMusic, playVillageSound, wakeVillageSound } from './villageSound.js';
import './chase.css';

const SOUND_KEY = 'sseudam.park.sound';
// Unity가 위치와 함께 보내는 동작 번호
const ACT_SOUNDS = { 1: 'happy', 2: 'spin' };

function loadSound() {
  try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; }
}

const buildRoot = `${import.meta.env.BASE_URL}mochi-chase/`;

// 아이콘만으로는 뜻을 알기 어려워 이름을 함께 보여주고, 마우스를 올리면 하는 일을 설명한다.
function VillageIcon({ icon: Icon, label, caption = label, detail = label, onClick, disabled }) {
  return (
    <button type="button" className="game-display-icon skytrail-labeled-icon"
      aria-label={label} title={detail} disabled={disabled} onClick={onClick}>
      <Icon size={18} aria-hidden="true" />
      <span>{caption}</span>
    </button>
  );
}

export function MochiChase({ mode, parkAccount, parkBreed, partyArena, onLobby, onHelp, onParkAccessLost, paused, onPause }) {
  const skytrail = mode.id === 'skytrail';
  const [status, setStatus] = useState('loading');
  const questRun = useRef(null);
  const returningQuest = useRef(null);
  const [quest, setQuest] = useState(null);
  const unityFrame = useRef(null);
  const position = useRef(null);
  const [parkReady, setParkReady] = useState(false);
  const [parkRoom, setParkRoom] = useState(null);
  const preparingMatch = useRef(null);
  const enteredMatch = useRef(null);
  const dismissedMatch = useRef(null);
  const parkOutcome = useRef(null);
  const returningFromPark = useRef(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [talkOpen, setTalkOpen] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [progress] = useState(() => parkAccount && createSkytrailProgress(parkAccount, (message, expired) => {
    if (expired) onParkAccessLost(message);
    else setSaveError(message);
  }));
  const [hallOpen, setHallOpen] = useState(false);
  // 게임을 신청하려고 고른 고양이 { id, name }
  const [rival, setRival] = useState(null);
  const wagerAck = useRef(null);
  const park = useSkytrailPark(parkReady ? parkAccount : null, position, ({ players, wagers, greetings, games, drops }) => {
    sendQuestMessage('park-players', { players });
    if (drops) sendQuestMessage('park-drops', { drops });
    if (wagers?.length) sendQuestMessage('park-wagers', { wagers });
    if (greetings?.length) sendQuestMessage('park-greetings', { greetings });
    const match = games?.launch;
    if (match && dismissedMatch.current !== match.id && !enteredMatch.current && !preparingMatch.current
      && !questRun.current && !returningQuest.current && position.current?.inQuest === false) {
      const timeout = setTimeout(() => {
        preparingMatch.current = null;
        releaseMatchPause();
      }, 2500);
      preparingMatch.current = { ...match, timeout };
      sendQuestMessage('park-match-prepare', { id: match.id });
    }
  }, onParkAccessLost);
  const [soundOn, setSoundOn] = useState(loadSound);
  const [act, setAct] = useState(0);
  const [hidden, setHidden] = useState(document.hidden);
  const [health, setHealth] = useState(100);
  const [coins, setCoins] = useState(0);

  function sendQuestMessage(type, fields) {
    unityFrame.current?.contentWindow?.postMessage({ type, ...fields }, window.location.origin);
  }

  useLayoutEffect(() => {
    if (status !== 'ready') return;
    function syncPause() {
      sendQuestMessage('mini-game-pause', { paused });
    }
    const frame = unityFrame.current;
    syncPause();
    frame.addEventListener('load', syncPause);
    return () => frame.removeEventListener('load', syncPause);
  }, [paused, status]);

  const receiveQuest = useEffectEvent((event) => {
    if (event.origin !== window.location.origin || event.source !== unityFrame.current?.contentWindow) return;
    if (event.data?.type === 'park-ready' && progress) {
      sendQuestMessage('park-profile', { id: parkAccount.id, breed: parkBreed,
        hasWallet: Boolean(progress.restored), wallet: progress.restored });
    }
    if (event.data?.type === 'park-progress' && progress && event.data.wallet) {
      progress.save(event.data.wallet);
      setParkReady(true);
    }
    if (event.data?.type === 'park-position') {
      position.current = { ...event.data.position,
        inQuest: event.data.position.inQuest !== false || Boolean(questRun.current || returningQuest.current) };
      setHealth(event.data.position.health ?? (event.data.position.hearts > 0 ? 100 : 0));
      setCoins(event.data.position.coins ?? 0);
      setAct(event.data.position.act ?? 0);
    }
    if (event.data?.type === 'park-wager-ack' && wagerAck.current?.id === event.data.id) {
      wagerAck.current.resolve(event.data.accepted === true);
    }
    if (event.data?.type === 'park-match-ack' && preparingMatch.current?.id === event.data.id) {
      const match = preparingMatch.current;
      clearTimeout(match.timeout);
      preparingMatch.current = null;
      if (event.data.ready) {
        if (!questRun.current && !returningQuest.current) enterParkRoom(match);
        else releaseMatchPause();
      }
    }
    if (event.data?.type === 'park-greet' && parkReady) {
      park.greet(event.data.target, event.data.kind).catch((error) => {
        sendQuestMessage('park-greeting-message', { message: error.message || '연결을 확인한 뒤 다시 인사해 주세요.' });
      });
    }
    if (event.data?.type === 'park-challenge' && villageReady && !gamesOpen && !hallOpen && !catalogOpen && !paused
      && typeof event.data.target === 'string') {
      closeTalk();
      challenge({ id: event.data.target, name: event.data.name });
    }
    if (event.data?.type === 'park-talk-open' && villageReady && !gamesOpen && !hallOpen && !catalogOpen && !paused) setTalkOpen(true);
    if (event.data?.type === 'park-talk-key' && villageReady && !talkOpen && !gamesOpen && !hallOpen && !catalogOpen && !paused
      && Number.isInteger(event.data.number) && event.data.number >= 1 && event.data.number <= 10) {
      say(Object.keys(PARK_TALK)[event.data.number - 1]);
    }
    if (event.data?.type === 'park-attack' && parkReady) {
      park.attack(event.data.target, event.data.damage).catch((error) => {
        sendQuestMessage('park-greeting-message', { message: error.message || '연결을 확인한 뒤 다시 공격해 주세요.' });
      });
    }
    if (event.data?.type === 'park-drop' && parkReady && event.data.drop) {
      // 쓰러진 순간 지갑은 이미 비었으므로 잠깐 연결이 끊겨도 꾸러미를 몇 번 더 보낸다.
      const send = (tries) => park.drop(event.data.drop).catch(() => {
        if (tries > 1) setTimeout(() => send(tries - 1), 1000);
      });
      send(4);
    }
    if (event.data?.type === 'park-pickup' && parkReady) {
      park.pickup(event.data.id)
        .then(({ id, name, loot }) => sendQuestMessage('park-pickup-result', { pickup: { id, name, loot } }))
        .catch((error) => sendQuestMessage('park-pickup-result', { pickup: { id: event.data.id, failed: true,
          message: error.status === 404 ? error.message : '' } }));
    }
    if (event.data?.type === 'skytrail-quest' && !parkRoom && !rival && !gamesOpen && !hallOpen && !catalogOpen && !paused && questRun.current === null
      && validSkytrailQuest(event.data.quest)) {
      questRun.current = { token: event.data.quest.token, score: null };
      if (position.current) position.current = { ...position.current, inQuest: true };
      setQuest(event.data.quest);
    } else if (event.data?.type === 'skytrail-quest' && (parkRoom || rival || gamesOpen || hallOpen || catalogOpen || paused)) {
      sendQuestMessage('skytrail-resume', { token: event.data.quest.token });
    }
  });

  useEffect(() => {
    if (!skytrail) return;
    const handler = (event) => receiveQuest(event);
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [skytrail]);

  useEffect(() => {
    progress?.start();
    return () => {
      progress?.stop();
      clearTimeout(preparingMatch.current?.timeout);
    };
  }, [progress]);

  const releaseMatchPause = useEffectEvent(() => {
    if (!enteredMatch.current && !rival && !gamesOpen && !hallOpen && !catalogOpen) sendQuestMessage('park-pause', { paused: false });
  });

  function toggleGames(open) {
    setGamesOpen(open);
    if (open || (!preparingMatch.current && !enteredMatch.current)) sendQuestMessage('park-pause', { paused: open });
  }

  function challenge(next) {
    setRival(next);
    if (next || (!preparingMatch.current && !enteredMatch.current)) sendQuestMessage('park-pause', { paused: Boolean(next) });
  }

  function enterParkRoom(match) {
    enteredMatch.current = match.id;
    parkOutcome.current = null;
    setGamesOpen(false);
    setRival(null);
    setHallOpen(false);
    setCatalogOpen(false);
    setParkRoom(match.session);
  }

  function reserveWager(wager) {
    if (wagerAck.current) return Promise.resolve(false);
    return new Promise((resolve) => {
      const finish = (accepted) => {
        clearTimeout(timeout);
        wagerAck.current = null;
        resolve(accepted);
      };
      const timeout = setTimeout(() => finish(false), 5000);
      wagerAck.current = { id: wager.id, resolve: finish };
      sendQuestMessage('park-reserve', { wager });
    });
  }

  function toggleHall(open) {
    setHallOpen(open);
    if (parkReady && (open || (!preparingMatch.current && !enteredMatch.current))) sendQuestMessage('park-pause', { paused: open });
  }

  function toggleCatalog(open) {
    setCatalogOpen(open);
    if (parkReady && (open || (!preparingMatch.current && !enteredMatch.current))) sendQuestMessage('park-pause', { paused: open });
  }

  function closeTalk() {
    setTalkOpen(false);
    unityFrame.current?.focus({ preventScroll: true });
  }

  function say(kind) {
    closeTalk();
    park.say(kind).then(() => sendQuestMessage('park-say', { text: PARK_TALK[kind] }), (error) => {
      sendQuestMessage('park-greeting-message', { message: error.message || '연결을 확인한 뒤 다시 말해 주세요.' });
    });
  }

  function finishQuest(token, score, bonus) {
    const run = questRun.current;
    if (!run || run.token !== token || run.score !== null || !Number.isSafeInteger(score) || score < 0) return;
    run.score = score;
    run.bonus = bonus;
    sendQuestMessage('skytrail-result', { token, score, bonus });
    resumeAdventure();
  }

  function resumeAdventure() {
    if (!questRun.current) return;
    returningQuest.current = questRun.current;
    questRun.current = null;
    setQuest(null);
  }

  useLayoutEffect(() => {
    const run = returningQuest.current;
    if (quest || !run) return;
    returningQuest.current = null;
    // 다시 보이는 시점에 결과를 재전송한다. Unity는 같은 퀘스트 결과를 한 번만 기록한다.
    if (run.score !== null) sendQuestMessage('skytrail-result', { token: run.token, score: run.score, bonus: run.bonus });
    sendQuestMessage('skytrail-resume', { token: run.token });
  }, [quest]);

  useLayoutEffect(() => {
    if (parkRoom || !returningFromPark.current) return;
    returningFromPark.current = false;
    const outcome = parkOutcome.current;
    parkOutcome.current = null;
    if (outcome) sendQuestMessage('park-outcome', { outcome });
    sendQuestMessage('park-pause', { paused: false });
  }, [parkRoom]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadBuild() {
      try {
        const response = await fetch(`${buildRoot}build.json`, { signal: controller.signal, cache: 'no-store' });
        const manifest = response.ok ? await response.json() : null;
        const available = manifest?.entry === 'index.html' && (!skytrail || manifest.skytrail === true && manifest.adventure === true && manifest.park === true);
        if (!controller.signal.aborted) setStatus(available ? 'ready' : 'missing');
      } catch {
        if (!controller.signal.aborted) setStatus('missing');
      }
    }
    loadBuild();
    return () => controller.abort();
  }, [skytrail]);

  useEffect(() => {
    if (status === 'ready' && !paused && document.hasFocus()) unityFrame.current?.focus({ preventScroll: true });
  }, [status, paused]);

  const villageReady = parkReady && !quest && !parkRoom;
  const covered = Boolean(quest || parkRoom);
  const sound = villageReady && soundOn && !hidden && !paused && !hallOpen && !gamesOpen && !catalogOpen ? ACT_SOUNDS[act] : undefined;
  useEffect(() => {
    if (sound) {
      playVillageSound(sound);
      return;
    }
    // 걷다가 발이 잠깐 떠도 소리가 끊기지 않게 조금 기다렸다 멈춘다.
    const timer = setTimeout(() => playVillageSound(null), 200);
    return () => clearTimeout(timer);
  }, [sound]);

  useEffect(() => {
    if (!skytrail || status !== 'ready') return;
    const frame = unityFrame.current;
    const wake = () => wakeVillageSound();
    const hush = () => { setHidden(document.hidden); if (document.hidden) playVillageSound(null); };
    const listen = (target) => ['pointerdown', 'touchend', 'keydown'].forEach((type) => target.addEventListener(type, wake, true));
    // 마을 화면은 iframe이라 그 안에서 누른 것도 따로 들어야 한다.
    const listenInside = () => listen(frame.contentWindow);
    wake();
    listen(window);
    listenInside();
    frame.addEventListener('load', listenInside);
    document.addEventListener('visibilitychange', hush);
    return () => {
      ['pointerdown', 'touchend', 'keydown'].forEach((type) => window.removeEventListener(type, wake, true));
      frame.removeEventListener('load', listenInside);
      document.removeEventListener('visibilitychange', hush);
      playVillageSound(null);
    };
  }, [skytrail, status]);

  // 마을에서 소리를 끄면 사이트 배경 음악도 함께 조용해진다.
  useEffect(() => {
    if (!skytrail) return;
    muteMusic(!soundOn);
    return () => muteMusic(false);
  }, [skytrail, soundOn]);

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off'); } catch { /* 이번 접속에서는 그대로 적용된다. */ }
    unityFrame.current?.focus({ preventScroll: true });
  }

  return (
    <section className={`mochi-chase${skytrail ? ' mochi-chase--village' : ''}`} aria-labelledby="chase-title">
      {hallOpen && <SkytrailHall token={parkAccount.token} onClose={() => toggleHall(false)} />}
      {gamesOpen && <SkytrailGameMenu park={park} coins={coins} health={health} onReserve={reserveWager}
        onAccepted={() => toggleGames(false)} onClose={() => toggleGames(false)}
        canResume={dismissedMatch.current === park.games.mine?.id} onResumeMatch={() => {
          dismissedMatch.current = null;
          toggleGames(false);
        }} />}
      {rival && <SkytrailChallenge target={rival} park={park} coins={coins} health={health} onReserve={reserveWager}
        onClose={() => challenge(null)} />}
      {catalogOpen && (
        <Dialog title="게임 목록" onClose={() => toggleCatalog(false)}>
          <ul className="skytrail-catalog">
            {SOLO_MODES.filter(({ id }) => id !== mode.id).map(({ id, name, detail }) => (
              <li key={id}>
                <button type="button" className="text-button" onClick={() => onLobby(id)}>{name}</button>
                <span>{detail}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="button button-primary dialog-confirm" onClick={() => onLobby()}>전체 게임 목록으로</button>
        </Dialog>
      )}
      {skytrail ? (
        <nav className="skytrail-toolbar" aria-label="모찌나가요 마을 메뉴" hidden={covered}>
          <h1 id="chase-title" className="sr-only">{mode.name}</h1>
          <VillageIcon icon={Trophy} label="명예의 전당" detail="마을 퀘스트를 모두 끝낸 고양이들을 봐요" disabled={!villageReady} onClick={() => toggleHall(true)} />
          <VillageIcon icon={Swords} label="대결방" detail="다른 고양이와 대결할 게임을 골라요" disabled={!villageReady} onClick={() => toggleGames(true)} />
          <VillageIcon icon={MessageCircle} label="말하기" detail="다른 고양이에게 말을 걸어요 (T)" disabled={!villageReady || !park.connected}
            onClick={() => talkOpen ? closeTalk() : setTalkOpen(true)} />
          <VillageIcon icon={CircleHelp} label="게임 방법" detail="조작법과 마을에서 할 일을 봐요" onClick={onHelp} />
          <VillageIcon icon={LayoutGrid} label="게임 목록" detail="마을에 들르지 않고 미니게임을 바로 골라요" onClick={() => toggleCatalog(true)} />
          <span className="skytrail-toolbar-status">
            {parkReady && (park.connected ? `마을 고양이 ${park.count}마리` : '마을 연결 중')}
          </span>
          <VillageIcon icon={soundOn ? Volume2 : VolumeX} label={soundOn ? '소리 끄기' : '소리 켜기'} caption="소리" onClick={toggleSound} />
          <VillageIcon icon={Minimize} label="일시정지 및 화면 축소 (Esc)" caption="일시정지" onClick={onPause} />
          <VillageIcon icon={Map} label="지도" detail="지도를 열어 가 본 곳으로 이동해요 (M)" disabled={!villageReady} onClick={() => sendQuestMessage('skytrail-map')} />
        </nav>
      ) : <header className="chase-heading">
        <h1 id="chase-title">{mode.name}</h1>
        <div className="catalog-actions">
          <button type="button" className="button" onClick={onHelp}>게임 방법</button>
          <button type="button" className="button" onClick={() => onLobby()}>게임 목록</button>
        </div>
      </header>}
      {talkOpen && villageReady && !paused && <SkytrailTalk onSay={say} onClose={closeTalk} />}
      {saveError && <p role="alert">{saveError}</p>}
      {status === 'ready' ? (
        <>
          <p id="chase-controls" className={skytrail ? 'sr-only' : undefined} hidden={Boolean(quest || parkRoom)}>
            <span className="chase-keyboard-hint">{skytrail ? '바닥 클릭 / 방향키 / WASD 이동 · Space 점프 · M 지도 · E 상점 · Enter 퀘스트 · I 가방 · F 공격 · G 하트 · R 게임 신청 · T 말하기' : '방향키로 이동 · Shift로 달리기 · Space로 점프 · 모찌에게 닿으면 10점'}</span>
            <span className="chase-touch-hint">{skytrail ? '조이스틱으로 이동 · 화면을 밀어 시점 조절 · 지도와 현장 버튼으로 탐험' : '조이스틱으로 이동 · 점프 버튼으로 점프 · 모찌에게 닿으면 10점'}</span>
          </p>
          {villageReady && !rival && !gamesOpen && !hallOpen && !catalogOpen && !paused && (
            <SkytrailInvites park={park} coins={coins} health={health} onReserve={reserveWager}
              onMessage={(message) => sendQuestMessage('park-greeting-message', { message })} />
          )}
          {villageReady && park.games.mine?.status === 'matched' && (
            <section className="skytrail-park-bar" aria-label="마을 함께하기">
              <span role="status">참가자가 퀘스트를 마치면 자동으로 대결에 입장해요.</span>
            </section>
          )}
          <div inert={Boolean(quest || parkRoom)} className={`chase-frame${skytrail ? ' chase-frame--skytrail' : ''}${quest || parkRoom ? ' chase-frame--covered' : ''}`}>
            <iframe ref={unityFrame} className="chase-unity" src={`${buildRoot}index.html${skytrail ? "?mode=skytrail" : ""}`}
              title={mode.name} aria-describedby="chase-controls" />
          </div>
          {quest && <SkytrailQuest key={quest.token} quest={quest} paused={paused} onPause={onPause}
            onFinish={(score, bonus) => finishQuest(quest.token, score, bonus)} onReturn={resumeAdventure} />}
          {parkRoom && <SkytrailParkRoom session={parkRoom} Arena={partyArena} paused={paused}
            tools={<PauseButton onPause={onPause} />}
            onOutcome={(outcome) => {
              parkOutcome.current = outcome;
              sendQuestMessage('park-outcome', { outcome });
            }}
            onReturn={() => {
              dismissedMatch.current = enteredMatch.current;
              enteredMatch.current = null;
              returningFromPark.current = true;
              setParkRoom(null);
            }} />}
        </>
      ) : (
        status === 'missing' && <p role="status">{`${mode.name} 게임을 실행하려면 최신 Unity Web 빌드가 필요해요.`}</p>
      )}
    </section>
  );
}

export function PartyChaseArena({ room, me, connected, command, sendInput }) {
  const unityFrame = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const cat = room.players.find(({ id }) => id === me)?.role === 'cat';
  const opponent = room.players.find(({ id }) => id !== me);
  const active = connected && !room.paused && room.phase === 'playing';
  const receiveInput = useEffectEvent((data) => {
    if (!active || !Number.isFinite(data.x) || !Number.isFinite(data.z)
      || typeof data.down !== 'boolean' || typeof data.sprint !== 'boolean') return;
    sendInput({ x: data.x, z: data.z, sprint: data.sprint }, data.down);
  });
  const markReady = useEffectEvent(() => command('chase-ready'));

  useEffect(() => {
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== unityFrame.current?.contentWindow) return;
      if (event.data?.type === 'mochi-chase-ready') setLoaded(true);
      if (event.data?.type === 'mochi-chase-error') setFailed(true);
      if (event.data?.type === 'mochi-chase-input') receiveInput(event.data);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);

  const waitingForReady = loaded && connected && room.phase === 'loading' && !room.chase.ready;
  useEffect(() => {
    if (!waitingForReady) return;
    markReady();
    const retry = setInterval(() => markReady(), 1_000);
    return () => clearInterval(retry);
  }, [waitingForReady]);

  useEffect(() => {
    if (loaded && !room.paused && document.hasFocus()) unityFrame.current?.focus({ preventScroll: true });
  }, [loaded, room.paused]);

  useEffect(() => {
    if (!loaded) return;
    const { sitter, cat } = room.chase;
    unityFrame.current?.contentWindow?.postMessage({
      type: 'mochi-chase-state', sitter, cat, active,
      remainingMs: room.remainingMs, countdownMs: room.startedInMs,
    }, window.location.origin);
  }, [room, loaded, active]);

  return (
    <section className="mochi-chase" aria-label="모찌 술래잡기 경기장">
      <p id="chase-party-controls">
        <strong>{room.chaseMatch.heat}/2라운드 · 내 역할 {cat ? '고양이' : '집사'}</strong>
        <span className="chase-keyboard-hint"> · 방향키로 이동 · Shift로 달리기 · Space로 점프</span>
        <span className="chase-touch-hint"> · 조이스틱으로 이동 · 점프 버튼으로 점프</span>
        {!cat && ' · 모찌에게 닿으면 잡아요'}
      </p>
      {failed ? <p role="alert">Unity 게임을 불러오지 못했어요.</p>
        : room.phase === 'loading' && <p role="status">{loaded ? '두 사람의 게임 화면이 준비되면 시작해요.' : '게임 화면을 불러오는 중…'}</p>}
      {!opponent?.connected && <p role="status">상대방의 재접속을 기다리고 있어요.</p>}
      <div className="chase-frame">
        <iframe ref={unityFrame} className="chase-unity" src={`${buildRoot}index.html?party=${cat ? 'cat' : 'sitter'}`}
          title="3D 모찌 술래잡기 경기장" aria-describedby="chase-party-controls" />
      </div>
    </section>
  );
}
