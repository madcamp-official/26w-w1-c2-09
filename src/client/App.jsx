import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gamepad2, PawPrint, Trophy, Users } from 'lucide-react';
import { LiveGame } from './Playfield.jsx';
import { LullabyGame } from './Lullaby.jsx';
import { ChuruCatch } from './ChuruCatch.jsx';
import { findBackground, loadBackground, saveBackground } from './backgrounds.js';
import { StartScreen } from './StartScreen.jsx';
import { Party } from './Party.jsx';
import { inviteCode } from './partyClient.js';
import { findCharacter } from './characters.js';
import { PARTY_MODES, findSoloMode } from '../game/modes.js';
import { Dialog, PersonalBest, RankingPreview, Rankings, ResultCard, Steps } from './ui.jsx';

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
  const [dialog, setDialog] = useState(null);
  const [checking, setChecking] = useState(true);
  const [nickname, setNickname] = useState('');
  const [nicknameProfile, setNicknameProfile] = useState(null);
  const [ranking, setRanking] = useState(emptyRanking);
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

  const reloadRankings = useCallback(async () => {
    const sequence = ++rankingsRequest.current;
    setRanking((previous) => ({ ...previous, loading: true, error: '' }));
    try {
      const list = await request('/rankings?catId=1');
      if (sequence === rankingsRequest.current) setRanking({ list, loading: false, error: '' });
    } catch (error) {
      if (sequence === rankingsRequest.current) setRanking({ list: [], loading: false, error: error.message });
    }
  }, []);

  useEffect(() => {
    let active = true;
    request('/nickname/me').catch(() => null).then((playerProfile) => {
      if (!active) return;
      setNicknameProfile(playerProfile);
      if (playerProfile?.nickname) setNickname((current) => current || playerProfile.nickname);
      setChecking(false);
    });
    reloadRankings();
    return () => { active = false; };
  }, [reloadRankings]);

  function openScreen(next) {
    if (startingRef.current) return;
    if (next !== screen) {
      setRun(null);
      setRecord(null);
      setStartError('');
      setScreen(next);
      if (next === 'ranking') reloadRankings();
    }
    window.scrollTo({ top: 0 });
  }

  function returnToLobby() {
    if (startingRef.current) return;
    setRun(null);
    setRecord(null);
    setStartError('');
    setScreen('play');
    reloadRankings();
    window.scrollTo({ top: 0 });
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
    const ranked = settings.mode.id === 'classic' && settings.character.id === 'mochi';
    if (!ranked) {
      setNickname(name);
      setRecord(null);
      setRun({ key: ++runCounter.current, nickname: name, ...settings, ranked });
      setScreen('play');
      return;
    }
    startingRef.current = true;
    setStarting(true);
    try {
      const game = await request('/nickname/games', { method: 'POST', body: { nickname: name } });
      setNicknameProfile({ nickname: name, bestScore: game.bestScore });
      setNickname(name);
      setRecord(null);
      setRun({ key: ++runCounter.current, gameId: game.gameId, ticket: game.ticket, nickname: name, best: game.bestScore, ...settings, ranked });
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
        body: { score: result.score, stage: result.stage, ticket: result.ticket },
      });
      setRecord((current) => current?.key === result.key
        ? { ...current, best: bestScore, save: 'saved' } : current);
      setNicknameProfile((current) => current?.nickname === result.nickname
        ? { ...current, bestScore: Math.max(current.bestScore ?? 0, bestScore ?? 0) } : current);
      reloadRankings();
    } catch (error) {
      setRecord((current) => current?.key === result.key
        ? { ...current, save: 'failed', error: error.message } : current);
    }
  }

  function finishGame(score) {
    const result = { ...run, ...score, save: run.ranked ? 'saving' : null };
    setRecord(result);
    if (run.ranked) saveRanking(result);
  }

  const rankingsProps = { ...ranking, onRetry: reloadRankings };
  const activeNickname = run?.nickname || nickname.normalize('NFKC').trim();
  const personalBest = nicknameProfile?.nickname === activeNickname ? nicknameProfile.bestScore : run?.best;
  const rankingNickname = run?.nickname || nicknameProfile?.nickname;
  const playing = screen === 'play';
  const party = screen === 'party';
  const Game = run?.mode.id === 'treat' ? ChuruCatch : run?.mode.id === 'lullaby' ? LullabyGame : LiveGame;
  const showingStart = playing && !run;
  const pageClass = (showingStart || party) ? 'page page--arcade' : playing ? 'page page--game' : 'page';
  return (
    <div className={playing || party ? 'app app--arcade' : 'app'}>
      <header className="site-header">
        <div className="header-inner">
          <button className="wordmark" onClick={returnToLobby} aria-label="쓰담쓰담 시작 화면으로">
            <span className="brand-icon"><PawPrint size={22} strokeWidth={2.4} /></span>
            <span>쓰담쓰담</span>
          </button>
          <nav className="site-nav" aria-label="주요 메뉴">
            <button aria-current={screen === 'play' ? 'page' : undefined} onClick={returnToLobby}>
              <Gamepad2 size={17} /> 플레이
            </button>
            {PARTY_MODES.length > 0 && <button aria-current={party ? 'page' : undefined} onClick={() => openScreen('party')}>
              <Users size={17} /> 함께하기
            </button>}
            <button aria-current={screen === 'ranking' ? 'page' : undefined} onClick={() => openScreen('ranking')}>
              <Trophy size={16} /> 랭킹
            </button>
          </nav>
        </div>
      </header>

      <main className={pageClass}>
        {party ? (
          <Party nickname={nickname} onNickname={setNickname} character={characterId}
            background={backgroundId} onBack={returnToLobby} />
        ) : showingStart ? (
          <StartScreen backgroundId={backgroundId}
            onBackgroundChange={(id) => { setBackgroundId(id); saveBackground(id); }}
            characterId={characterId} onCharacterChange={setCharacterId}
            mode={findSoloMode(modeId)} onModeChange={setModeId} onParty={PARTY_MODES.length > 0 ? () => openScreen('party') : null}
            nickname={nickname} onNicknameChange={(value) => { setNickname(value); setStartError(''); }}
            onStart={startGame} onHelp={() => setDialog('help')} busy={starting || checking} error={startError}>
            <RankingPreview ranking={rankingsProps} nickname={rankingNickname} limit={5}
              onOpen={() => openScreen('ranking')} />
            {personalBest != null && <PersonalBest nickname={activeNickname} best={personalBest} />}
          </StartScreen>
        ) : playing ? (
          <div className="stack">
            {run.ranked ? <aside className="top-records" aria-label="랭킹과 내 기록">
              <RankingPreview ranking={rankingsProps} nickname={rankingNickname} limit={3}
                onOpen={() => openScreen('ranking')} />
              <PersonalBest nickname={activeNickname} best={personalBest} />
            </aside> : <div className="practice-heading">
              <button className="text-button" onClick={returnToLobby}><ArrowLeft size={17} /> 시작 화면</button>
              <strong>{run.mode.name}{run.mode.id === 'classic' ? ' · 비랭킹' : ''}</strong>
            </div>}
            <div className="arcade-board arcade-board--game">
              <Game key={run.key} background={findBackground(backgroundId)} character={run.character} mode={run.mode} onFinish={finishGame}>
                {record && <ResultCard record={record} onRetry={() => startGame(record.nickname, record.mode.id, record.character.id)} busy={starting}
                  onRank={() => openScreen('ranking')} onLobby={returnToLobby}
                  onSave={() => saveRanking(record)} startError={startError} />}
              </Game>
            </div>
          </div>
        ) : (
          <section className="ranking-page">
            <button className="text-button back-link" onClick={() => openScreen('play')}><ArrowLeft size={17} /> 플레이로 돌아가기</button>
            <div className="ranking-page-head">
              <div>
                <h1><Trophy size={38} /> 모찌 랭킹</h1>
                <p>가장 높은 기록 20개를 닉네임과 날짜·시간으로 보여줘요.</p>
              </div>
              <button className="button button-primary" onClick={() => { setModeId('classic'); setCharacterId('mochi'); returnToLobby(); }} disabled={starting || checking}>
                <PawPrint size={18} /> 랭킹 도전
              </button>
            </div>
            {startError && <p className="form-error" role="alert">{startError}</p>}
            <div className="ranking-panel">
              <div className="ranking-panel-heading"><span>순위 · 닉네임 · 날짜</span><span>점수</span></div>
              <Rankings {...rankingsProps} limit={20} nickname={rankingNickname} />
            </div>
          </section>
        )}
      </main>

      {dialog === 'help' && (
        <Dialog title="게임 방법" onClose={() => setDialog(null)}>
          <Steps />
          <p className="help-note">모찌는 이리저리 움직여요. 손이 모찌에서 벗어나면 점수가 오르지 않아요. 💢 신호부터 돌아보기까지는 1단계 1초이고, 다음 단계마다 직전보다 10% 짧아져요. 1초를 채우고 돌아보기 직전 0.3초 안에 손을 떼면 최대 40점의 아슬아슬 보너스를 받아요. 공식 랭킹에는 모찌의 클래식 기록이 올라가요.</p>
          <button className="button button-primary dialog-confirm" onClick={() => setDialog(null)}>확인</button>
        </Dialog>
      )}
    </div>
  );
}
