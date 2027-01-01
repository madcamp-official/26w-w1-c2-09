import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CircleAlert, Hand, Move, PawPrint, RotateCcw, Timer, Trophy, X } from 'lucide-react';
import { mochiPortrait } from './characters.js';
import { formatRankScore, rankingUnit } from '../game/rankings.js';

const format = (value) => value.toLocaleString('ko-KR');
const pad = (value) => String(value).padStart(2, '0');

function formatPlayedAt(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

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

export function Steps() {
  const steps = [
    [Hand, '길게 누르기', '모찌를 쓰다듬으면 점수가 올라가요.'],
    [Move, '모찌 따라가기', '모찌가 움직여요. 손이 벗어나면 점수가 오르지 않아요.'],
    [CircleAlert, '눈치 보고 손 떼기', '💢가 뜨면 곧 돌아봐요. 돌아볼 때 손이 닿아 있으면 끝!'],
    [Timer, '누적 1초 채우기', '안전하게 1초를 채우면 다음 단계로 넘어가요.'],
  ];
  return (
    <ol className="steps">
      {steps.map(([Icon, title, detail]) => (
        <li key={title}>
          <span className="step-icon"><Icon size={17} /></span>
          <span><strong>{title}</strong><span>{detail}</span></span>
        </li>
      ))}
    </ol>
  );
}

export function PersonalBest({ nickname, best, mode }) {
  return (
    <section className="side-card personal">
      <div className="personal-copy">
        <div className="card-label"><Trophy size={15} /> 내 최고 기록</div>
        <div className="personal-score">{best == null ? '—' : <>{formatRankScore(best, mode)}<span>{rankingUnit(mode)}</span></>}</div>
        <div className="personal-caption">{nickname}님의 기록</div>
      </div>
      <img src={mochiPortrait} alt="" className="personal-mochi" />
    </section>
  );
}

export function Rankings({ list, loading, error, onRetry, limit, nickname, mode, division, title }) {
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
    <ol className="rank-list" aria-label={`${title} 랭킹`}>
      {list.slice(0, limit).map((item) => {
        const mine = item.nickname.toLowerCase() === nickname?.toLowerCase();
        return (
          <li key={item.id} className={mine ? 'rank-own' : ''}>
            <span className={`rank-position rank-position--${item.rank}`}>{item.rank}</span>
            <span className="rank-entry">
              <span className="rank-name">{item.nickname}{mine && <span className="rank-me">나</span>}</span>
              <time className="rank-time" dateTime={item.endedAt}>{formatPlayedAt(item.endedAt)}</time>
            </span>
            <strong>{formatRankScore(item.score, mode)}<span>{rankingUnit(mode, division)}</span></strong>
          </li>
        );
      })}
    </ol>
  );
}

export function RankingPreview({ ranking, nickname, onOpen, limit }) {
  return (
    <section className="side-card ranking-preview">
      <div className="side-card-heading"><h2><Trophy size={19} /> {ranking.title} 랭킹</h2></div>
      <Rankings {...ranking} nickname={nickname} limit={limit} />
      <button className="rank-link" onClick={onOpen}>전체 랭킹 보기 <ArrowRight size={15} /></button>
    </section>
  );
}

export function ResultCard({ record, onRetry, onRank, onLobby, onSave, busy, startError }) {
  const nap = record.mode.id === 'lullaby';
  const churu = record.mode.id === 'treat';
  const napTitle = record.reason === 'asleep' ? '고양이가 잠들었어요!' : '낮잠 시간이 끝났어요';
  const title = nap ? napTitle : churu ? '츄르를 놓쳤어요!' : record.reason === 'time' ? '30초가 끝났어요!'
    : record.reason === 'tiger' ? '호랑이에게 닿았어요!'
      : record.reason === 'clear' ? '5단계 통과!' : `${record.character.name}한테 들켰어요!`;
  return (
    <div className="result-overlay">
      <section className="result-card" aria-label="게임 결과">
        <span className="result-paw"><PawPrint size={24} /></span>
        <h2>{title}</h2>
        <p>{nap ? `${record.character.name}의 낮잠 도전` : churu ? '츄르가 바닥에 닿았어요.' : `${record.nickname}님은 ${record.stage}단계까지 도전했어요.`}</p>
        <dl className="result-scores">
          <div><dt>{nap ? '최고 잠들기' : '이번 점수'}</dt><dd>{format(record.score)}<span>{nap ? '%' : '점'}</span></dd></div>
          <div><dt>내 최고 기록</dt>
            <dd>{record.best == null ? '—' : <>{formatRankScore(record.best, record.mode.id)}<span>{rankingUnit(record.mode.id)}</span></>}</dd></div>
          {(record.mode.targetStage || nap) && <div><dt>걸린 시간</dt><dd>{(record.elapsed / 1_000).toFixed(2)}<span>초</span></dd></div>}
          {churu && <div><dt>잡은 츄르</dt><dd>{record.treats}<span>개</span></dd></div>}
        </dl>
        {record.save === 'saving' && <p role="status" className="result-status">점수를 저장하고 있어요…</p>}
        {record.save === 'saved' && <p role="status" className="result-status">기록을 저장했어요.</p>}
        {record.save === 'ineligible' && <p className="result-status">5단계를 통과하면 완주 시간이 랭킹에 올라가요.</p>}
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
