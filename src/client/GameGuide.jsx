import { useState } from 'react';
import { ChevronDown, CircleAlert, Hand, KeyRound, Move, Play, Timer, Users } from 'lucide-react';
import { BONUS_NOTE, MODE_GUIDE } from '../game/guide.js';
import { PARTY_MODES, SOLO_MODES } from '../game/modes.js';
import { CatalogArtwork } from './CatalogArtwork.jsx';
import { modeCapacity } from './GameCatalog.jsx';
import { Dialog } from './ui.jsx';

const sections = {
  solo: {
    label: '혼자 하기',
    modes: SOLO_MODES,
    steps: [
      [Hand, '길게 누르기', '고양이를 쓰다듬으면 점수가 올라가요.'],
      [Move, '따라가기', '고양이가 움직여요. 손이 벗어나면 점수가 오르지 않아요.'],
      [CircleAlert, '눈치 보고 손 떼기', '💢가 뜨면 점수가 2배지만 곧 돌아봐요. 돌아볼 때 손이 닿아 있으면 들켜요.'],
      [Timer, '누적 1초 채우기', '들키지 않고 1초를 채우면 다음 단계로 넘어가요.'],
    ],
  },
  party: {
    label: '함께하기',
    modes: PARTY_MODES,
    steps: [
      [Users, '방 만들기', '게임 카드를 고르고 방을 만들어요.'],
      [KeyRound, '친구 부르기', '초대 링크나 6자리 코드를 보내요. 받은 사람은 코드로 참가를 눌러요.'],
      [Play, '시작하기', '인원이 모이면 방장이 시작해요.'],
      [Hand, '눈치 보고 손 떼기', '고양이를 쓰다듬다가 💢가 뜨면 돌아보기 전에 손을 떼요.'],
    ],
  },
};

function ModeRules({ mode }) {
  return (
    <ul>
      {(MODE_GUIDE[mode.id] ?? [mode.detail]).map((rule) => <li key={rule}>{rule}</li>)}
    </ul>
  );
}

export function GameGuide({ modeId, section, onClose }) {
  const [tab, setTab] = useState(section);
  const selected = sections[section].modes.find((mode) => mode.id === modeId);
  if (selected) {
    return (
      <Dialog title={`${selected.name} 게임 방법`} kind="dialog-guide" onClose={onClose}>
        <div className="guide-modes"><ModeRules mode={selected} /></div>
        <button className="button button-primary dialog-confirm" onClick={onClose}>확인</button>
      </Dialog>
    );
  }

  const { modes, steps } = sections[tab];
  return (
    <Dialog title="게임 방법" kind="dialog-guide" onClose={onClose}>
      <div className="guide-tabs" role="group" aria-label="게임 종류">
        {Object.entries(sections).map(([id, { label, modes: list }]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label} <span>{list.length}</span>
          </button>
        ))}
      </div>
      <h3 className="guide-heading">기본 방법</h3>
      <ol className="steps">
        {steps.map(([Icon, title, detail]) => (
          <li key={title}>
            <span className="step-icon"><Icon size={17} /></span>
            <span><strong>{title}</strong><span>{detail}</span></span>
          </li>
        ))}
      </ol>
      <p className="help-note">{BONUS_NOTE[tab]}</p>
      <h3 className="guide-heading">게임별 규칙</h3>
      <div className="guide-modes" key={tab}>
        {modes.map((mode) => (
          <details key={mode.id} name="guide-mode">
            <summary>
              <span className="guide-cover"><CatalogArtwork modeId={mode.id} /></span>
              <strong>{mode.name}</strong>
              {mode.max && <span className="guide-capacity">{modeCapacity(mode)}</span>}
              <ChevronDown size={17} aria-hidden="true" />
            </summary>
            <ModeRules mode={mode} />
          </details>
        ))}
      </div>
      <button className="button button-primary dialog-confirm" onClick={onClose}>확인</button>
    </Dialog>
  );
}
