import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Music, PawPrint, Trophy, VolumeX } from 'lucide-react';
import { playMusic, wakeVillageSound } from './villageSound.js';
import { LiveGame } from './Playfield.jsx';
import { ChuruCatch } from './ChuruCatch.jsx';
import { WaterDodge } from './WaterDodge.jsx';
import { ArcadeGame } from './ArcadeGame.jsx';
import { MochiChase } from './MochiChase.jsx';
import { exitGameFullscreen, GameDisplay, keepFullscreenOutsideGames, requestGameFullscreen, useGameDisplay } from './GameDisplay.jsx';
import { findBackground, loadBackground, saveBackground } from './backgrounds.js';
import { StartScreen } from './StartScreen.jsx';
import { Party, PartyArena } from './Party.jsx';
import { inviteCode } from './partyClient.js';
import { findCharacter } from './characters.js';
import { findParkCat, parkCats } from './parkCats.js';
import { PARTY_MODES, RANKED_PARTY_MODES, RANKED_SOLO_MODES, findPartyMode, findSoloMode } from '../game/modes.js';
import { findRankingMode, rankingUnit } from '../game/rankings.js';
import { GameGuide, ModeGuide } from './GameGuide.jsx';
import { PersonalBest, RankingPreview, Rankings, ResultCard } from './ui.jsx';

const emptyRanking = { list: [], loading: true, error: '' };
const parkCatKey = 'sseudam.park.cat';

function loadParkCat() {
  try { return findParkCat(localStorage.getItem(parkCatKey)).id; } catch { return 'mochi'; }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch('/api' + path, {
      method: options.method || 'GET',
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error('서버에 연결하지 못했어요. 다시 시도해 주세요.');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || '잠시 후 다시 시도해 주세요.');
    error.status = response.status;
    throw error;
  }
  return data;
}

const MUSIC_KEY = 'sseudam.music';
// 쓰담쓰담 마을을 메인으로 쓴다. 사이트를 열면 마을 시작 화면이 나오고, 위쪽 메뉴와 게임 목록은 보이지 않는다.
// VITE_VILLAGE_HOME=0을 두면 예전처럼 게임 목록에서 시작한다.
const VILLAGE_HOME = import.meta.env.VITE_VILLAGE_HOME !== '0';
// 마을에서 시작할 때는 시작 화면도 주소창 없이 전체화면으로 보여 준다.
keepFullscreenOutsideGames(VILLAGE_HOME);

function MusicToggle({ on, onToggle, floating = false }) {
  const label = on ? '배경 음악 끄기' : '배경 음악 켜기';
  return (
    <button type="button" className={`music-toggle${floating ? ' music-toggle--floating' : ''}`} onClick={onToggle}
      aria-pressed={on} aria-label={label} title={label}>
      {on ? <Music size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
    </button>
  );
}

export function App() {
  const [screen, setScreen] = useState(() => PARTY_MODES.length > 0 && inviteCode() ? 'party' : 'play');
  // 열려 있는 게임 방법 창. modeId가 있으면 그 게임만, 없으면 전체를 보여준다. starting이면 확인한 뒤 게임을 시작한다.
  const [guide, setGuide] = useState(null);
  const [checking, setChecking] = useState(true);
  const [nickname, setNickname] = useState('');
  const [parkPin, setParkPin] = useState('');
  const [parkCat, setParkCat] = useState(loadParkCat);
  const [parkAccount, setParkAccount] = useState(null);
  const [nicknameProfile, setNicknameProfile] = useState(null);
  const [ranking, setRanking] = useState(emptyRanking);
  const [rankingMode, setRankingMode] = useState('classic');
  const [rankingDivision, setRankingDivision] = useState('sitter');
  const [partyMode, setPartyMode] = useState(null);
  const [partyVisit, setPartyVisit] = useState(0);
  const [musicOn, setMusicOn] = useState(() => {
    try { return localStorage.getItem(MUSIC_KEY) !== 'off'; } catch { return true; }
  });
  // 처음 누르거나 키를 칠 때 소리를 깨워서, 메인 화면부터 사이트를 나갈 때까지 배경 음악이 이어진다.
  useEffect(() => {
    const wake = () => wakeVillageSound();
    const events = ['pointerdown', 'keydown', 'touchend'];
    events.forEach((type) => window.addEventListener(type, wake, true));
    return () => events.forEach((type) => window.removeEventListener(type, wake, true));
  }, []);
  useEffect(() => {
    playMusic(musicOn);
  }, [musicOn]);
  function toggleMusic() {
    const next = !musicOn;
    setMusicOn(next);
    try { localStorage.setItem(MUSIC_KEY, next ? 'on' : 'off'); } catch { /* 이번 접속에서는 그대로 적용된다. */ }
  }
  const [run, setRun] = useState(null);
  const [record, setRecord] = useState(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const [modeId, setModeId] = useState('classic');
  // 타이틀 화면을 열어 둔 게임. 없으면 게임 목록을 보여준다.
  const [introId, setIntroId] = useState(VILLAGE_HOME ? 'skytrail' : null);
  const [backgroundId, setBackgroundId] = useState(loadBackground);
  const board = useRef(null);
  const runCounter = useRef(0);
  const rankingsRequest = useRef(0);
  const startingRef = useRef(false);

  const visibleMode = screen === 'ranking' ? rankingMode : (run?.mode.id ?? modeId);
  const modeInfo = findRankingMode(visibleMode);
  const roleBoard = modeInfo?.hasCatPlayer && !modeInfo.targetPetMs;
  const division = roleBoard ? rankingDivision : 'all';
  const visibleBoard = `${visibleMode}:${division}`;
  const currentBoard = useRef(visibleBoard);
  currentBoard.current = visibleBoard;

  const reloadRankings = useCallback(async (mode, role = 'all') => {
    const board = `${mode}:${role}`;
    if (currentBoard.current !== board) return;
    const sequence = ++rankingsRequest.current;
    setRanking({ ...emptyRanking, board });
    try {
      const list = await request(`/rankings?mode=${encodeURIComponent(mode)}&division=${role}`);
      if (sequence === rankingsRequest.current) setRanking({ board, list, loading: false, error: '' });
    } catch (error) {
      if (sequence === rankingsRequest.current) setRanking({ board, list: [], loading: false, error: error.message });
    }
  }, []);

  useEffect(() => {
    if (screen === 'play' || screen === 'ranking') reloadRankings(visibleMode, division);
  }, [screen, visibleMode, division, reloadRankings]);

  useEffect(() => {
    let active = true;
    request(`/nickname/me?mode=${encodeURIComponent(modeId)}`).catch(() => null).then((playerProfile) => {
      if (!active) return;
      setNicknameProfile(playerProfile && { ...playerProfile, modeId });
      if (playerProfile?.nickname) setNickname((current) => current || playerProfile.nickname);
      setChecking(false);
    });
    return () => { active = false; };
  }, [modeId]);

  // 휴대폰에서 게임판이 기록 카드 아래로 밀려나 있으면 시작할 때 화면에 맞춘다.
  useLayoutEffect(() => {
    const cabinet = board.current?.querySelector('.game-cabinet');
    if (!cabinet) return;
    const { top, bottom } = cabinet.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) cabinet.scrollIntoView({ block: 'start' });
  }, [run?.key]);

  function openScreen(next) {
    if (startingRef.current) return;
    if (next !== screen) {
      setRun(null);
      setRecord(null);
      setStartError('');
      setScreen(next);
    }
    window.scrollTo({ top: 0 });
  }

  function returnToLobby(intro = null) {
    if (startingRef.current) return;
    setIntroId(intro ?? (VILLAGE_HOME ? 'skytrail' : null));
    setRun(null);
    setRecord(null);
    setStartError('');
    setParkPin('');
    setParkAccount(null);
    setScreen('play');
    window.scrollTo({ top: 0 });
  }

  function openRankings(mode = visibleMode, role = 'sitter') {
    setRankingMode(mode);
    setRankingDivision(role);
    openScreen('ranking');
  }

  function challengeRanking() {
    if (findPartyMode(rankingMode)) {
      openParty(rankingMode);
    } else {
      openIntro(rankingMode);
    }
  }

  function openParty(mode = null) {
    setPartyMode(mode);
    setPartyVisit((visit) => visit + 1);
    openScreen('party');
  }

  function openIntro(id) {
    if (!findSoloMode(id).direct) setModeId(id);
    returnToLobby(id);
  }

  // 시작 화면 안에서 모드만 바꾼다. 보던 위치는 그대로 둔다.
  function changeMode(id) {
    setModeId(id);
    setIntroId(id);
    setStartError('');
  }

  function validNickname(value) {
    const name = value.normalize('NFKC').trim();
    const valid = name.length >= 2 && name.length <= 20;
    setStartError(valid ? '' : '닉네임은 2~20자로 입력해 주세요.');
    return valid ? name : null;
  }

  // 게임 화면으로 넘어가기 전에 그 게임의 방법을 먼저 띄운다.
  function showGuideBeforeStart(action) {
    if (introId === 'skytrail' && !validNickname(nickname)) return;
    if (introId && (findSoloMode(introId).direct || validNickname(nickname))) setGuide({ modeId: introId, starting: true, action });
  }

  function startFromGuide() {
    const { modeId: id, action } = guide;
    setGuide(null);
    if (id === 'skytrail') startPark(action);
    else if (findSoloMode(id).direct) {
      void requestGameFullscreen();
      openScreen(id);
    }
    else startGame(nickname, id);
  }

  async function startPark(action) {
    if (startingRef.current) return;
    const name = validNickname(nickname);
    if (!name || !/^[0-9]{4}$/.test(parkPin)) {
      if (name) setStartError('확인번호는 숫자 네 자리로 입력해 주세요.');
      return;
    }
    startingRef.current = true;
    setStarting(true);
    const fullscreen = requestGameFullscreen();
    try {
      const account = await request('/park/access', { method: 'POST', body: { action, nickname: name, pin: parkPin } });
      setParkAccount(account);
      setNickname(account.nickname);
      setParkPin('');
      setScreen('skytrail');
      window.scrollTo({ top: 0 });
    } catch (error) {
      void fullscreen.then(() => exitGameFullscreen(true));
      setStartError(error.message);
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }

  async function startGame(value = nickname, selectedMode = modeId) {
    if (startingRef.current || checking) return;
    const name = validNickname(value);
    if (!name) return;
    const mode = findSoloMode(selectedMode);
    const settings = { mode, character: findCharacter(mode.cat) };
    startingRef.current = true;
    setStarting(true);
    const fullscreen = requestGameFullscreen();
    try {
      const game = await request('/nickname/games', { method: 'POST', body: { nickname: name, mode: settings.mode.id } });
      setNicknameProfile({ nickname: name, modeId: settings.mode.id, bestScore: game.bestScore });
      setNickname(name);
      setRecord(null);
      setRun({ key: ++runCounter.current, gameId: game.gameId, ticket: game.ticket, nickname: name, best: game.bestScore, ...settings });
      setScreen('play');
    } catch (error) {
      if (!run) void fullscreen.then(() => exitGameFullscreen(true));
      setStartError(error.message);
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }

  async function saveRanking(result) {
    setRecord((current) => current?.key === result.key
      ? { ...current, save: 'saving', error: '' } : current);
    try {
      const { bestScore } = await request('/nickname/games/' + result.gameId, {
        method: 'PUT',
        body: {
          score: result.score, stage: result.stage ?? 1, ticket: result.ticket,
        },
      });
      setRecord((current) => current?.key === result.key
        ? { ...current, best: bestScore, save: 'saved' } : current);
      setNicknameProfile((current) => current?.nickname === result.nickname && current.modeId === result.mode.id
        ? { ...current, bestScore } : current);
      reloadRankings(result.mode.id);
    } catch (error) {
      setRecord((current) => current?.key === result.key
        ? { ...current, save: 'failed', error: error.message } : current);
    }
  }

  function finishGame(score) {
    const result = { ...run, ...score, save: 'saving' };
    setRecord(result);
    saveRanking(result);
  }

  const rankingsProps = {
    ...(ranking.board === visibleBoard ? ranking : emptyRanking),
    mode: visibleMode, title: modeInfo.name, division, onRetry: () => reloadRankings(visibleMode, division),
  };
  const activeNickname = run?.nickname || nickname.normalize('NFKC').trim();
  const personalBest = nicknameProfile?.nickname === activeNickname && nicknameProfile.modeId === visibleMode ? nicknameProfile.bestScore : run?.best;
  const rankingNickname = run?.nickname || nicknameProfile?.nickname;
  const playing = screen === 'play';
  const party = screen === 'party';
  const unityMode = screen === 'chase' || screen === 'skytrail';
  const village = screen === 'skytrail';
  const villageGuideOpen = village && guide?.modeId === 'skytrail';
  const display = useGameDisplay(Boolean(run) || unityMode);
  const openModeGuide = () => setGuide({ modeId: screen });
  const closeGuide = () => setGuide(null);
  function changeBackground(id) {
    setBackgroundId(id);
    saveBackground(id);
  }

  function changeParkCat(id) {
    setParkCat(id);
    try { localStorage.setItem(parkCatKey, id); } catch { /* The active selection still applies. */ }
  }

  const Game = run?.mode.arcade ? ArcadeGame : { treat: ChuruCatch, water: WaterDodge }[run?.mode.group] ?? LiveGame;
  const showingStart = playing && !run;
  // 브라우저는 사용자가 누르기 전에는 전체화면을 허락하지 않으므로, 시작 화면에서 처음 누르거나 키를 칠 때 바꾼다.
  useEffect(() => {
    if (!VILLAGE_HOME || !showingStart) return;
    function enter(event) {
      if (document.fullscreenElement || event.key === 'Escape') return;
      void requestGameFullscreen();
    }
    window.addEventListener('pointerdown', enter, true);
    window.addEventListener('keydown', enter, true);
    return () => {
      window.removeEventListener('pointerdown', enter, true);
      window.removeEventListener('keydown', enter, true);
    };
  }, [showingStart]);
  const introMode = introId && findSoloMode(introId);
  const pageClass = (showingStart || party) ? 'page page--arcade' : (playing || unityMode) ? 'page page--game' : 'page';
  return (
    <div className={playing || unityMode || party ? 'app app--arcade' : 'app'}>
      {VILLAGE_HOME ? showingStart && <MusicToggle on={musicOn} onToggle={toggleMusic} floating /> : <header className="site-header">
        <div className="header-inner">
          <button className="wordmark" onClick={() => returnToLobby()} aria-label="쓰담쓰담 시작 화면으로">
            <span className="brand-icon"><PawPrint size={22} strokeWidth={2.4} /></span>
            <span>쓰담쓰담</span>
          </button>
          <nav className="site-nav" aria-label="주요 메뉴">
            <button aria-current={playing || unityMode ? 'page' : undefined} onClick={() => returnToLobby()}>
              혼자 하기
            </button>
            {PARTY_MODES.length > 0 && <button aria-current={party ? 'page' : undefined} onClick={() => openParty()}>
              함께하기
            </button>}
            <button aria-current={screen === 'ranking' ? 'page' : undefined} onClick={() => openRankings(screen === 'party' ? modeId : visibleMode)}>
              랭킹
            </button>
          </nav>
          <MusicToggle on={musicOn} onToggle={toggleMusic} />
        </div>
      </header>}

      <main className={pageClass}>
        {party ? (
          <Party nickname={nickname} onNickname={setNickname} background={backgroundId} onBackgroundChange={changeBackground} onRank={openRankings} initialMode={partyMode} visit={partyVisit}
            onHelp={() => setGuide({ section: 'party' })} />
        ) : unityMode ? (
          <GameDisplay display={display} controls={!village}
            pausedActions={village && <button type="button" className="button" onClick={openModeGuide}>게임 방법</button>}
            dialog={villageGuideOpen && <ModeGuide modeId="skytrail" onClose={closeGuide} inVillage />}>
            <MochiChase mode={findSoloMode(screen)} parkAccount={parkAccount} partyArena={PartyArena}
              parkBreed={parkCats.findIndex(({ id }) => id === parkCat)}
              paused={display.paused} onPause={display.pause} onLobby={(id) => id ? openIntro(id) : returnToLobby()}
              onParkAccessLost={(message) => { returnToLobby('skytrail'); setStartError(message); }}
              onHelp={openModeGuide} />
          </GameDisplay>
        ) : showingStart ? (
          <StartScreen backgroundId={backgroundId} onBackgroundChange={changeBackground}
            mode={introMode} onOpen={openIntro} onModeChange={changeMode} onBack={VILLAGE_HOME && introMode?.id === 'skytrail' ? undefined : () => returnToLobby()}
            backLabel={VILLAGE_HOME ? '← 쓰담쓰담 마을' : undefined}
            nickname={nickname} onNicknameChange={(value) => { setNickname(value); setStartError(''); }}
            parkPin={parkPin} onParkPinChange={(value) => { setParkPin(value); setStartError(''); }}
            parkCat={parkCat} onParkCatChange={changeParkCat}
            onStart={showGuideBeforeStart}
            onHelp={() => setGuide({ section: 'solo' })} busy={starting || checking} error={startError}>
            {introMode && !introMode.direct && <>
              <RankingPreview ranking={rankingsProps} nickname={rankingNickname} limit={5}
                onOpen={() => openRankings()} />
              {personalBest != null && <PersonalBest nickname={activeNickname} best={personalBest} mode={visibleMode} />}
            </>}
          </StartScreen>
        ) : playing ? (
          <div className="stack">
            <aside className="top-records" aria-label="랭킹과 내 기록">
              <RankingPreview ranking={rankingsProps} nickname={rankingNickname} limit={3}
                onOpen={() => openRankings()} />
              <PersonalBest nickname={activeNickname} best={personalBest} mode={visibleMode} />
            </aside>
            <GameDisplay display={display}>
              <div className="arcade-board arcade-board--game" ref={board}>
                <Game key={run.key} background={findBackground(backgroundId)} character={run.character} mode={run.mode}
                  paused={display.paused} onFinish={finishGame}>
                  {record && <ResultCard record={record} onRetry={() => startGame(record.nickname, record.mode.id)} busy={starting}
                    onRank={() => openRankings(record.mode.id)} onLobby={() => openIntro(record.mode.id)}
                    onSave={() => saveRanking(record)} startError={startError} />}
                </Game>
              </div>
            </GameDisplay>
          </div>
        ) : (
          <section className="ranking-page">
            <button className="text-button back-link" onClick={() => openScreen('play')}><ArrowLeft size={17} /> 플레이로 돌아가기</button>
            <div className="ranking-page-head">
              <div>
                <h1><Trophy size={38} /> 미니게임 랭킹</h1>
                <p>{modeInfo.id === 'standoff' ? '두 라운드를 완료한 집사가 쓰다듬은 시간 상위 20개를 보여줘요.'
                  : '선택한 미니게임의 상위 기록 20개를 보여줘요.'}</p>
              </div>
              <button className="button button-primary" onClick={challengeRanking} disabled={starting || checking}>
                <PawPrint size={18} /> 랭킹 도전
              </button>
            </div>
            {startError && <p className="form-error" role="alert">{startError}</p>}
            <div className="ranking-filters">
              <div className="ranking-filter">
                <label htmlFor="rank-mode">미니게임</label>
                <select id="rank-mode" value={rankingMode} onChange={(event) => {
                  setRankingMode(event.target.value);
                  setRankingDivision('sitter');
                }}>
                  <optgroup label="혼자 하기">{RANKED_SOLO_MODES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</optgroup>
                  {RANKED_PARTY_MODES.length > 0 && <optgroup label="함께하기">
                    {RANKED_PARTY_MODES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </optgroup>}
                </select>
              </div>
              {roleBoard && <div className="ranking-filter">
                <label htmlFor="rank-division">역할</label>
                <select id="rank-division" value={rankingDivision} onChange={(event) => setRankingDivision(event.target.value)}>
                  <option value="sitter">집사</option><option value="cat">고양이</option>
                </select>
              </div>}
            </div>
            <div className="ranking-panel">
              <div className="ranking-panel-heading"><span>순위 · 닉네임 · 날짜</span>
                <span>{({ '초': '시간', '%': '잠들기', '회': '잡은 횟수' })[rankingUnit(visibleMode, division)] ?? '점수'}</span>
              </div>
              <Rankings {...rankingsProps} limit={20} nickname={rankingNickname} />
            </div>
          </section>
        )}
      </main>

      {guide && !villageGuideOpen && (guide.modeId
        ? <ModeGuide modeId={guide.modeId} onClose={closeGuide} onStart={guide.starting ? startFromGuide : undefined} />
        : <GameGuide section={guide.section} onClose={closeGuide} />)}
    </div>
  );
}
