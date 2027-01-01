import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gamepad2, PawPrint, Trophy, Users } from 'lucide-react';
import { LiveGame } from './Playfield.jsx';
import { LullabyGame } from './Lullaby.jsx';
import { ChuruCatch } from './ChuruCatch.jsx';
import { MochiChase } from './MochiChase.jsx';
import { findBackground, loadBackground, saveBackground } from './backgrounds.js';
import { StartScreen } from './StartScreen.jsx';
import { Party } from './Party.jsx';
import { inviteCode } from './partyClient.js';
import { findCharacter } from './characters.js';
import { PARTY_MODES, RANKED_PARTY_MODES, RANKED_SOLO_MODES, findPartyMode, findSoloMode } from '../game/modes.js';
import { findRankingMode, rankingUnit } from '../game/rankings.js';
import { GameGuide } from './GameGuide.jsx';
import { PersonalBest, RankingPreview, Rankings, ResultCard } from './ui.jsx';

const emptyRanking = { list: [], loading: true, error: '' };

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

export function App() {
  const [screen, setScreen] = useState(() => PARTY_MODES.length > 0 && inviteCode() ? 'party' : 'play');
  const [guideMode, setGuideMode] = useState(null);
  const [checking, setChecking] = useState(true);
  const [nickname, setNickname] = useState('');
  const [nicknameProfile, setNicknameProfile] = useState(null);
  const [ranking, setRanking] = useState(emptyRanking);
  const [rankingMode, setRankingMode] = useState('classic');
  const [rankingDivision, setRankingDivision] = useState('sitter');
  const [partyMode, setPartyMode] = useState(null);
  const [run, setRun] = useState(null);
  const [record, setRecord] = useState(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const [characterId, setCharacterId] = useState('mochi');
  const [modeId, setModeId] = useState('classic');
  const [backgroundId, setBackgroundId] = useState(loadBackground);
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

  function returnToLobby() {
    if (startingRef.current) return;
    setRun(null);
    setRecord(null);
    setStartError('');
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
      setPartyMode(rankingMode);
      openScreen('party');
    } else {
      setModeId(rankingMode);
      returnToLobby();
    }
  }

  function selectSoloMode(id) {
    const mode = findSoloMode(id);
    if (mode.direct) openScreen(mode.id);
    else {
      setModeId(mode.id);
      setStartError('');
    }
  }

  async function startGame(value = nickname, selectedMode = modeId, selectedCat = characterId) {
    if (startingRef.current || checking) return;
    const name = value.normalize('NFKC').trim();
    setStartError('');
    if (name.length < 2 || name.length > 20) {
      setStartError('닉네임은 2~20자로 입력해 주세요.');
      return;
    }
    const settings = { mode: findSoloMode(selectedMode), character: findCharacter(selectedCat) };
    startingRef.current = true;
    setStarting(true);
    try {
      const game = await request('/nickname/games', { method: 'POST', body: { nickname: name, mode: settings.mode.id } });
      setNicknameProfile({ nickname: name, modeId: settings.mode.id, bestScore: game.bestScore });
      setNickname(name);
      setRecord(null);
      setRun({ key: ++runCounter.current, gameId: game.gameId, ticket: game.ticket, nickname: name, best: game.bestScore, ...settings });
      setScreen('play');
    } catch (error) {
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
          score: result.score, stage: result.mode.targetStage ? result.mode.targetStage + 1 : result.stage ?? 1,
          elapsedMs: result.mode.targetStage ? Math.round(result.elapsed) : undefined, ticket: result.ticket,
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
    const eligible = !run.mode.targetStage || score.reason === 'clear';
    const result = { ...run, ...score, save: eligible ? 'saving' : 'ineligible' };
    setRecord(result);
    if (eligible) saveRanking(result);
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
  const chasing = screen === 'chase';
  function changeBackground(id) {
    setBackgroundId(id);
    saveBackground(id);
  }

  const Game = run?.mode.id === 'treat' ? ChuruCatch : run?.mode.id === 'lullaby' ? LullabyGame : LiveGame;
  const showingStart = playing && !run;
  const pageClass = (showingStart || party) ? 'page page--arcade' : (playing || chasing) ? 'page page--game' : 'page';
  return (
    <div className={playing || chasing || party ? 'app app--arcade' : 'app'}>
      <header className="site-header">
        <div className="header-inner">
          <button className="wordmark" onClick={returnToLobby} aria-label="쓰담쓰담 시작 화면으로">
            <span className="brand-icon"><PawPrint size={22} strokeWidth={2.4} /></span>
            <span>쓰담쓰담</span>
          </button>
          <nav className="site-nav" aria-label="주요 메뉴">
            <button aria-current={playing || chasing ? 'page' : undefined} onClick={returnToLobby}>
              <Gamepad2 size={17} /> 혼자 하기
            </button>
            {PARTY_MODES.length > 0 && <button aria-current={party ? 'page' : undefined} onClick={() => { setPartyMode(null); openScreen('party'); }}>
              <Users size={17} /> 함께하기
            </button>}
            <button aria-current={screen === 'ranking' ? 'page' : undefined} onClick={() => openRankings(screen === 'party' ? modeId : visibleMode)}>
              <Trophy size={16} /> 랭킹
            </button>
          </nav>
        </div>
      </header>

      <main className={pageClass}>
        {party ? (
          <Party nickname={nickname} onNickname={setNickname} character={characterId} onCharacterChange={setCharacterId}
            background={backgroundId} onBackgroundChange={changeBackground} onRank={openRankings} initialMode={partyMode} onHelp={setGuideMode} />
        ) : chasing ? (
          <MochiChase onLobby={returnToLobby} onHelp={() => setGuideMode('chase')} />
        ) : showingStart ? (
          <StartScreen backgroundId={backgroundId} onBackgroundChange={changeBackground}
            characterId={characterId} onCharacterChange={setCharacterId}
            mode={findSoloMode(modeId)} onModeChange={selectSoloMode}
            nickname={nickname} onNicknameChange={(value) => { setNickname(value); setStartError(''); }}
            onStart={startGame} onHelp={() => setGuideMode(modeId)} busy={starting || checking} error={startError}>
            <RankingPreview ranking={rankingsProps} nickname={rankingNickname} limit={5}
              onOpen={() => openRankings()} />
            {personalBest != null && <PersonalBest nickname={activeNickname} best={personalBest} mode={visibleMode} />}
          </StartScreen>
        ) : playing ? (
          <div className="stack">
            <aside className="top-records" aria-label="랭킹과 내 기록">
              <RankingPreview ranking={rankingsProps} nickname={rankingNickname} limit={3}
                onOpen={() => openRankings()} />
              <PersonalBest nickname={activeNickname} best={personalBest} mode={visibleMode} />
            </aside>
            <div className="arcade-board arcade-board--game">
              <Game key={run.key} background={findBackground(backgroundId)} character={run.character} mode={run.mode} onFinish={finishGame}>
                {record && <ResultCard record={record} onRetry={() => startGame(record.nickname, record.mode.id, record.character.id)} busy={starting}
                  onRank={() => openRankings(record.mode.id)} onLobby={returnToLobby}
                  onSave={() => saveRanking(record)} startError={startError} />}
              </Game>
            </div>
          </div>
        ) : (
          <section className="ranking-page">
            <button className="text-button back-link" onClick={() => openScreen('play')}><ArrowLeft size={17} /> 플레이로 돌아가기</button>
            <div className="ranking-page-head">
              <div>
                <h1><Trophy size={38} /> 미니게임 랭킹</h1>
                <p>{modeInfo.id === 'sprint' ? '가장 빠른 완주 시간 20개를 보여줘요.'
                  : modeInfo.id === 'standoff' ? '두 라운드를 완료한 집사의 쓰다듬기 시간 상위 20개를 보여줘요.'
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

      {guideMode && <GameGuide modeId={guideMode} onClose={() => setGuideMode(null)} />}
    </div>
  );
}
