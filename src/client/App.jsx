import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Gamepad2, LogIn, PawPrint, Trophy, UserRound } from 'lucide-react';
import { LiveGame } from './Playfield.jsx';
import { StartScreen } from './StartScreen.jsx';
import { AuthForm, Dialog, PersonalBest, RankingPreview, Rankings, ResultCard, Steps } from './ui.jsx';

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
  const [screen, setScreen] = useState('play');
  const [dialog, setDialog] = useState(null);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [nickname, setNickname] = useState('');
  const [nicknameProfile, setNicknameProfile] = useState(null);
  const [ranking, setRanking] = useState(emptyRanking);
  const [run, setRun] = useState(null);
  const [record, setRecord] = useState(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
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
    Promise.allSettled([request('/users/me'), request('/nickname/me')]).then(([account, player]) => {
      if (!active) return;
      const accountProfile = account.status === 'fulfilled' ? account.value : null;
      const playerProfile = player.status === 'fulfilled' ? player.value : null;
      setUser(accountProfile);
      setNicknameProfile(playerProfile);
      setNickname(accountProfile?.nickname || playerProfile?.nickname || '');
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

  async function startGame(value = nickname) {
    if (startingRef.current || checking) return;
    const name = value.normalize('NFKC').trim();
    setStartError('');
    if (name.length < 2 || name.length > 20) {
      setStartError('닉네임은 2~20자로 입력해 주세요.');
      return;
    }
    startingRef.current = true;
    setStarting(true);
    try {
      const useAccount = user?.nickname === name;
      const game = useAccount
        ? await request('/games', { method: 'POST', body: { catId: 1, spaceId: 1 } })
        : await request('/nickname/games', { method: 'POST', body: { nickname: name } });
      const best = useAccount ? user.bestScore : game.bestScore;
      if (!useAccount) setNicknameProfile({ nickname: name, bestScore: best });
      setNickname(name);
      setRecord(null);
      setRun({ key: ++runCounter.current, gameId: game.gameId, ticket: game.ticket,
        userId: useAccount ? user.id : null, nickname: name, best });
      setScreen('play');
    } catch (error) {
      setStartError(error.status === 401 ? '로그인 상태를 확인한 뒤 다시 시도해 주세요.' : error.message);
      if (error.status === 401) {
        setUser(null);
        setDialog('account');
      }
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }

  async function saveRanking(result) {
    setRecord((current) => current?.key === result.key
      ? { ...current, save: 'saving', error: '' } : current);
    try {
      const endpoint = result.ticket ? '/nickname/games/' : '/games/';
      const { bestScore } = await request(endpoint + result.gameId, {
        method: 'PUT',
        body: { score: result.score, stage: result.stage, ticket: result.ticket },
      });
      setRecord((current) => current?.key === result.key
        ? { ...current, best: bestScore, save: 'saved' } : current);
      if (result.ticket) {
        setNicknameProfile((current) => current?.nickname === result.nickname
          ? { ...current, bestScore: Math.max(current.bestScore ?? 0, bestScore ?? 0) } : current);
      } else {
        setUser((current) => current?.id === result.userId
          ? { ...current, bestScore: Math.max(current.bestScore ?? 0, bestScore ?? 0) } : current);
      }
      reloadRankings();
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

  async function submitAuth(signup, body) {
    const profile = await request(signup ? '/auth/signup' : '/auth/login', { method: 'POST', body });
    setUser(profile);
    setNickname(profile.nickname);
    setDialog(null);
    setStartError('');
  }

  async function logout() {
    await request('/auth/logout', { method: 'POST' });
    setUser(null);
    setRun(null);
    setRecord(null);
    setDialog(null);
  }

  const rankingsProps = { ...ranking, onRetry: reloadRankings };
  const activeNickname = run?.nickname || nickname.normalize('NFKC').trim();
  const accountRecord = run ? Boolean(run.userId) : activeNickname === user?.nickname;
  const profile = accountRecord ? user : nicknameProfile;
  const personalBest = profile?.nickname === activeNickname ? profile.bestScore : run?.best;
  const rankingNickname = run?.nickname || (accountRecord ? user?.nickname : nicknameProfile?.nickname);
  const playing = screen === 'play';
  const showingStart = playing && !run;
  const pageClass = showingStart ? 'page page--arcade' : playing ? 'page page--game' : 'page';
  return (
    <div className={playing ? 'app app--arcade' : 'app'}>
      <header className="site-header">
        <div className="header-inner">
          <button className="wordmark" onClick={() => openScreen('play')} aria-label="쓰담쓰담 플레이">
            <span className="brand-icon"><PawPrint size={22} strokeWidth={2.4} /></span>
            <span>쓰담쓰담</span>
          </button>
          <nav className="site-nav" aria-label="주요 메뉴">
            <button aria-current={screen === 'play' ? 'page' : undefined} onClick={() => openScreen('play')}>
              <Gamepad2 size={17} /> 플레이
            </button>
            <button aria-current={screen === 'ranking' ? 'page' : undefined} onClick={() => openScreen('ranking')}>
              <Trophy size={16} /> 랭킹
            </button>
          </nav>
          <button className="button account-button" onClick={() => setDialog('account')} disabled={checking}>
            {user ? <UserRound size={16} /> : <LogIn size={16} />}
            <span>{user?.nickname || '로그인'}</span>
          </button>
        </div>
      </header>

      <main className={pageClass}>
        {showingStart ? (
          <StartScreen nickname={nickname} onNicknameChange={(value) => { setNickname(value); setStartError(''); }}
            onStart={startGame} onHelp={() => setDialog('help')} busy={starting || checking} error={startError}>
            <RankingPreview ranking={rankingsProps} nickname={rankingNickname} limit={5}
              onOpen={() => openScreen('ranking')} />
            {personalBest != null && <PersonalBest nickname={activeNickname} best={personalBest} />}
          </StartScreen>
        ) : playing ? (
          <div className="arcade-board arcade-board--game">
            <LiveGame key={run.key} onFinish={finishGame}>
              {record && <ResultCard record={record} onRetry={() => startGame(record.nickname)} busy={starting}
                onRank={() => openScreen('ranking')} onLobby={returnToLobby}
                onSave={() => saveRanking(record)} startError={startError} />}
            </LiveGame>
            <aside className="arcade-records game-records" aria-label="기록과 게임 안내">
              <PersonalBest nickname={activeNickname} best={personalBest} />
              <RankingPreview ranking={rankingsProps} nickname={rankingNickname} limit={3}
                onOpen={() => openScreen('ranking')} />
              <section className="side-card tutorial-preview">
                <button className="tutorial-heading" onClick={() => setDialog('help')}>
                  <span><PawPrint size={17} /> 쓰다듬는 법</span><ChevronRight size={17} />
                </button>
                <Steps compact />
              </section>
            </aside>
          </div>
        ) : (
          <section className="ranking-page">
            <button className="text-button back-link" onClick={() => openScreen('play')}><ArrowLeft size={17} /> 플레이로 돌아가기</button>
            <div className="ranking-page-head">
              <div>
                <h1><Trophy size={38} /> 모찌 랭킹</h1>
                <p>닉네임별 최고 점수 20개를 보여줘요.</p>
              </div>
              <button className="button button-primary" onClick={returnToLobby} disabled={starting || checking}>
                <PawPrint size={18} /> 랭킹 도전
              </button>
            </div>
            {startError && <p className="form-error" role="alert">{startError}</p>}
            <div className="ranking-panel">
              <div className="ranking-panel-heading"><span>순위 · 닉네임</span><span>최고 점수</span></div>
              <Rankings {...rankingsProps} limit={20} nickname={rankingNickname} />
            </div>
          </section>
        )}
      </main>

      {dialog === 'help' && (
        <Dialog title="게임 방법" onClose={() => setDialog(null)}>
          <Steps />
          <p className="help-note">누적 1초 전에 손을 떼고 살아남으면 같은 단계를 다시 해요. 1초를 채우고 모찌가 돌아보기 직전 0.3초 안에 손을 떼면 최대 40점의 아슬아슬 보너스를 받아요.</p>
          <button className="button button-primary dialog-confirm" onClick={() => setDialog(null)}>확인</button>
        </Dialog>
      )}
      {dialog === 'account' && (
        <Dialog title={user ? '내 계정' : '계정으로 플레이'} onClose={() => setDialog(null)}>
          <AuthForm user={user} onSubmit={submitAuth} onLogout={logout} />
        </Dialog>
      )}
    </div>
  );
}
