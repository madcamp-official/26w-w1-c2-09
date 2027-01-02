import { useEffect, useRef } from 'react';
import { Heart, Wind, Zap } from 'lucide-react';
import churu from '../assets/churu-packet.webp';
import { STANDOFF } from '../game/partyStandoff.js';
import { usesTouch } from './device.js';
import './standoff.css';

const eventTexts = {
  caught: { cat: '잡았다!', sitter: `들켰다! -${STANDOFF.penaltyMs / 1_000}초` },
  dodged: { cat: '빈손이네…', sitter: '피했다!' },
  treat: { cat: '츄르다! 못 참아', sitter: '츄르 작전 성공!' },
  dash: { cat: '우다다!', sitter: '우다다! 따라가요' },
};

// 집사의 목숨과 쓰다듬은 시간. 고양이에게는 💢가 떠 있는 동안 시간이 멈춰 보인다.
export function StandoffGauge({ room, sitter, goal }) {
  const { lives } = room.standoff;
  return (
    <div className="party-goal standoff-gauge">
      <span>
        {room.match.heat}/2라운드 · {sitter.name} <strong>{(sitter.petMs / 1_000).toFixed(1)} / {goal / 1_000}초</strong>
        <span className="standoff-lives" role="img" aria-label={`남은 목숨 ${lives}개`}>
          {Array.from({ length: STANDOFF.lives }, (_, index) => (
            <Heart key={index} size={18} fill={index < lives ? 'currentColor' : 'none'} aria-hidden="true" />
          ))}
        </span>
      </span>
      <progress max={goal} value={sitter.petMs} aria-label={`${goal / 1_000}초 쓰다듬기 목표`} />
    </div>
  );
}

// 경기장 위에 뜨는 결과 글자와 츄르
export function StandoffEffects({ room, role, petting }) {
  const { event, treatMs, warnMs } = room.standoff;
  const { cat } = room;
  return (
    <>
      {treatMs > 0 && <img className="standoff-treat" src={churu} alt="" draggable="false"
        style={{ left: `${(cat.x + cat.direction * 0.1) * 100}%`, top: `${(cat.y - 0.02) * 100}%` }} />}
      {role === 'sitter' && petting && warnMs > 0 && <span className="standoff-double"
        style={{ left: `${cat.x * 100}%`, top: `${(cat.y - 0.24) * 100}%` }}>×{STANDOFF.riskRate}</span>}
      {event && <span key={event.id} className={`standoff-pop standoff-pop--${event.type}`} role="status">{eventTexts[event.type][role]}</span>}
    </>
  );
}

export function standoffHint({ standoff, phase }, role) {
  if (role === 'cat') {
    if (standoff.treatMs > 0) return '츄르를 먹느라 움직일 수 없어요.';
    if (standoff.warnMs > 0) return '지금 돌아볼까, 그냥 속일까?';
    return usesTouch() ? '바닥을 눌러 도망 다니세요.' : '바닥을 누르거나 방향키로 도망 다니세요.';
  }
  if (standoff.stunMs > 0) return '할퀴였어요! 잠깐 쓰다듬을 수 없어요.';
  if (standoff.treatMs > 0) return '지금은 안전해요. 마음껏 쓰다듬으세요!';
  if (phase === 'looking') return '보고 있어요. 기다리세요.';
  if (standoff.warnMs > 0) return `💢 버티면 시간이 ${STANDOFF.riskRate}배! 들키면 -${STANDOFF.penaltyMs / 1_000}초`;
  return '고양이를 길게 눌러 쓰다듬으세요.';
}

export function StandoffControls({ room, role, playing, command }) {
  const { standoff, cooldownMs, phase } = room;
  const { dashes, treats, warnMs, turnReadyMs, dashMs, treatMs } = standoff;
  const free = playing && phase !== 'looking' && treatMs === 0;
  const warning = warnMs > 0;
  const keyHint = usesTouch() ? null : <kbd>Space</kbd>;
  const main = role === 'cat'
    ? { action: warning ? 'turn' : 'warn', enabled: free && (warning ? turnReadyMs === 0 : cooldownMs === 0) }
    : { action: 'treat', enabled: free && treats > 0 };
  const press = useRef(null);
  press.current = () => { if (main.enabled) command(main.action); };

  useEffect(() => {
    if (!playing) return;
    function onKey(event) {
      if (event.key !== ' ' || event.target.closest?.('input, select, a')) return;
      event.preventDefault();
      if (!event.repeat) press.current();
    }
    // 버튼에 포커스가 있을 때 Space가 두 번 눌리지 않게 한다.
    const swallow = (event) => { if (event.key === ' ') event.preventDefault(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', swallow);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', swallow);
    };
  }, [playing]);

  if (role === 'sitter') {
    return (
      <div className="party-turn standoff-controls">
        <button type="button" className="button button-primary" disabled={!main.enabled} onClick={() => press.current()}>
          <img src={churu} alt="" draggable="false" /> 츄르 주기 ({treats}) {keyHint}
        </button>
      </div>
    );
  }
  return (
    <div className="party-turn standoff-controls">
      <button type="button" className={`button button-primary ${warning ? 'standoff-turn' : ''}`} disabled={!main.enabled}
        onClick={() => press.current()}>
        <Zap size={19} aria-hidden="true" /> {warning ? '지금 돌아보기!' : cooldownMs > 0 ? `💢 ${(cooldownMs / 1_000).toFixed(1)}초` : '💢 눈치 주기'} {keyHint}
        {warning && <i style={{ width: `${warnMs / STANDOFF.warnMs * 100}%` }} />}
      </button>
      <button type="button" className="button" disabled={!free || !dashes || dashMs > 0} onClick={() => command('dash')}>
        <Wind size={18} aria-hidden="true" /> 우다다 ({dashes})
      </button>
    </div>
  );
}
