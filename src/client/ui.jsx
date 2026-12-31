import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, CircleAlert, Hand, LogIn, LogOut, PawPrint, RotateCcw, Timer, Trophy, X,
} from 'lucide-react';
import { mochiPortrait } from './Playfield.jsx';

const format = (value) => value.toLocaleString('ko-KR');

export function Dialog({ title, onClose, children, kind }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return (
    <dialog ref={ref} className={`dialog ${kind || ''}`} aria-labelledby="dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="dialog-body">
        <button className="icon-button dialog-close" onClick={onClose} aria-label="닫기"><X size={20} /></button>
        <h2 id="dialog-title">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function Steps({ compact = false }) {
  const steps = [
    [Hand, '길게 누르기', '모찌를 쓰다듬으면 점수가 올라가요.'],
    [CircleAlert, '눈치 보고 손 떼기', '귀와 꼬리를 살펴요. 돌아볼 때 손이 닿아 있으면 끝!'],
    [Timer, '누적 1초 채우기', '안전하게 1초를 채우면 다음 단계로 넘어가요.'],
  ];
  return (
    <ol className={`steps ${compact ? 'steps--compact' : ''}`}>
      {steps.map(([Icon, title, detail]) => (
        <li key={title}>
          <span className="step-icon"><Icon size={17} /></span>
          <span><strong>{title}</strong>{!compact && <span>{detail}</span>}</span>
        </li>
      ))}
    </ol>
  );
}

export function AuthForm({ user, onSubmit, onLogout }) {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setBusy(true);
    try {
      await onSubmit(signup, form);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  if (user) {
    return (
      <div className="account-content">
        <p><strong>{user.nickname}</strong>님의 모찌 최고 기록</p>
        <div className="account-score">{user.bestScore == null ? '—' : format(user.bestScore)}<small> 점</small></div>
        <button className="button button-secondary" onClick={async () => {
          setBusy(true);
          setError('');
          try { await onLogout(); } catch (problem) { setError(problem.message); }
          finally { setBusy(false); }
        }} disabled={busy}><LogOut size={17} />로그아웃</button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <>
      <p className="dialog-description">계정 닉네임으로 시작하면 점수를 계정에 모아 볼 수 있어요.</p>
      <div className="auth-tabs" aria-label="계정 메뉴">
        <button type="button" className={!signup ? 'selected' : ''} aria-pressed={!signup}
          onClick={() => { setSignup(false); setError(''); }} disabled={busy}>로그인</button>
        <button type="button" className={signup ? 'selected' : ''} aria-pressed={signup}
          onClick={() => { setSignup(true); setError(''); }} disabled={busy}>회원가입</button>
      </div>
      <form className="auth-form" onSubmit={submit}>
        {signup && <label>닉네임<input name="nickname" autoComplete="nickname" placeholder="모찌집사" required minLength={2} maxLength={20} /></label>}
        <label>이메일<input name="email" type="email" autoComplete="email" placeholder="mochi@example.com" required maxLength={254} /></label>
        <label>비밀번호<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'}
          placeholder="8자 이상" minLength={8} required /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary" disabled={busy}><LogIn size={17} />
          {busy ? '잠시만요…' : signup ? '가입하고 로그인' : '로그인'}</button>
      </form>
    </>
  );
}

export function PersonalBest({ nickname, best }) {
  return (
    <section className="side-card personal">
      <div className="personal-copy">
        <div className="card-label"><Trophy size={15} /> 내 최고 기록</div>
        <div className="personal-score">{best == null ? '—' : <>{format(best)}<span>점</span></>}</div>
        <div className="personal-caption">{nickname}님의 기록</div>
      </div>
      <img src={mochiPortrait} alt="" className="personal-mochi" />
    </section>
  );
}

export function Rankings({ list, loading, error, onRetry, limit, nickname }) {
  if (loading) return <p className="rank-empty" role="status">랭킹을 불러오는 중…</p>;
  if (error) return <p className="rank-empty" role="status">{error} <button className="text-button" onClick={onRetry}>다시 시도</button></p>;
  if (!list.length) {
    return (
      <div className="rank-empty">
        <span className="empty-trophy"><Trophy size={21} /></span>
        <strong>아직 등록된 기록이 없어요</strong>
        <span>닉네임을 입력하고 첫 기록에 도전해 보세요.</span>
      </div>
    );
  }
  return (
    <ol className="rank-list" aria-label="모찌 랭킹">
      {list.slice(0, limit).map((item) => {
        const mine = item.nickname.toLowerCase() === nickname?.toLowerCase();
        return (
          <li key={item.nickname} className={mine ? 'rank-own' : ''}>
            <span className={`rank-position rank-position--${item.rank}`}>{item.rank}</span>
            <span className="rank-name">{item.nickname}{mine && <span className="rank-me">나</span>}</span>
            <strong>{format(item.score)}<span>점</span></strong>
          </li>
        );
      })}
    </ol>
  );
}

export function RankingPreview({ ranking, nickname, onOpen, limit }) {
  return (
    <section className="side-card ranking-preview">
      <div className="side-card-heading"><h2><Trophy size={19} /> 모찌 랭킹</h2></div>
      <Rankings {...ranking} nickname={nickname} limit={limit} />
      <button className="rank-link" onClick={onOpen}>전체 랭킹 보기 <ArrowRight size={15} /></button>
    </section>
  );
}

export function ResultCard({ record, onRetry, onRank, onLobby, onSave, busy, startError }) {
  return (
    <div className="result-overlay">
      <section className="result-card" aria-label="게임 결과">
        <span className="result-paw"><PawPrint size={24} /></span>
        <h2>모찌한테 들켰어요!</h2>
        <p>{record.nickname}님은 {record.stage}단계까지 도전했어요.</p>
        <dl className="result-scores">
          <div><dt>이번 점수</dt><dd>{format(record.score)}<span>점</span></dd></div>
          <div><dt>내 최고 기록</dt>
            <dd>{record.best == null ? '—' : <>{format(record.best)}<span>점</span></>}</dd></div>
        </dl>
        {record.save === 'saving' && <p role="status" className="result-status">점수를 저장하고 있어요…</p>}
        {record.save === 'saved' && <p role="status" className="result-status">점수를 저장했어요.</p>}
        {record.save === 'failed' && <p role="alert" className="form-error">{record.error} <button className="text-button" onClick={onSave}>저장 다시 시도</button></p>}
        {startError && <p role="alert" className="form-error">{startError}</p>}
        <button className="button button-primary result-retry" onClick={onRetry} disabled={busy}>
          <RotateCcw size={17} /> {busy ? '준비 중…' : '다시 하기'}
        </button>
        <div className="result-links">
          <button className="text-button result-link" onClick={onLobby}>시작 화면</button>
          <button className="text-button result-link" onClick={onRank}>랭킹 보기 <ArrowRight size={15} /></button>
        </div>
      </section>
    </div>
  );
}
