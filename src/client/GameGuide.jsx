import { useEffect, useRef, useState } from 'react';
import { ChevronDown, CircleAlert, Hand, KeyRound, Move, Play, Timer, Users } from 'lucide-react';
import { BONUS_NOTE, GUIDE_BASICS, MODE_GUIDE } from '../game/guide.js';
import { CHASE_VERSUS, PARTY_MODES, SOLO_MODES, findPartyMode, findSoloMode } from '../game/modes.js';
import { CatalogArtwork } from './CatalogArtwork.jsx';
import { modeCapacity } from './GameCatalog.jsx';
import { rulesForDevice } from './device.js';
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

// 쓰다듬기 규칙이 없는 게임. 나머지는 기본 규칙을 먼저 보여준다.
const WITHOUT_BASICS = ['treat', 'treat-timed', 'water', 'water-timed', 'chase', 'skytrail', CHASE_VERSUS, 'treat-versus', 'water-versus', 'standoff'];

// *별표*는 할 일과 점수, *!별표*는 위험으로 강조한다.
const emphasize = (text) => text.split('*').map((part, i) => {
  if (i % 2 === 0) return part;
  const danger = part.startsWith('!');
  return <strong key={i} className={danger ? 'rule-danger' : undefined}>{danger ? part.slice(1) : part}</strong>;
});

// 규칙 목록. 첫 문장은 크게, 나머지 설명은 작게 보여준다.
function Rules({ rules, className }) {
  return (
    <ul role="list" className={className}>
      {rulesForDevice(rules).map((rule) => {
        const [, main, more] = rule.match(/^(.*?요\*?\.) (.+)$/) ?? [null, rule];
        return <li key={rule}>{emphasize(main)}{more && <small>{emphasize(more)}</small>}</li>;
      })}
    </ul>
  );
}

// 고른 게임 하나의 방법만 보여주는 팝업. onStart를 주면 시작 버튼이 게임으로 이어진다.
export function ModeGuide({ modeId, onClose, onStart, inVillage = false }) {
  const confirm = useRef(null);
  const mode = findPartyMode(modeId) ?? findSoloMode(modeId);
  // 쓰다듬기 공통 규칙은 쓰다듬기 계열에만 보여 준다. 미니게임은 각자 규칙만 보인다.
  const basics = WITHOUT_BASICS.includes(mode.id) || mode.arcade ? [] : GUIDE_BASICS;
  // 닉네임에서 엔터로 넘어온 뒤 한 번 더 누르면 바로 시작되게 한다.
  useEffect(() => {
    if (!inVillage) confirm.current.focus();
  }, [inVillage]);
  return (
    <Dialog title={`${mode.name} ${inVillage ? '게임 방법' : '방법'}`}
      kind={inVillage ? 'dialog-mode dialog-village-guide' : 'dialog-mode'} onClose={onClose}>
      {!inVillage && <span className="mode-guide-cover"><CatalogArtwork modeId={mode.id} /></span>}
      {basics.length > 0 && <Rules className="mode-guide-basics" rules={basics} />}
      <Rules className="mode-guide-rules" rules={MODE_GUIDE[mode.id] ?? [mode.detail]} />
      <p className="dialog-description">{rulesForDevice([{
        keyboard: '전체화면에서 Esc를 누르면 화면이 작아지면서 게임이 멈춰요. 계속하기를 누르면 이어서 플레이해요.',
        touch: '상단의 화면 축소 아이콘을 누르면 게임이 멈춰요. 계속하기를 누르면 이어서 플레이해요.',
      }])[0]}</p>
      <button ref={confirm} type="button" className="intro-start mode-guide-confirm" onClick={onStart ?? onClose}>
        {onStart ? '시작' : '확인'}
      </button>
    </Dialog>
  );
}

// 게임 목록에서 여는 전체 안내
export function GameGuide({ section, onClose }) {
  const [tab, setTab] = useState(section);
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
            <Rules rules={MODE_GUIDE[mode.id] ?? [mode.detail]} />
          </details>
        ))}
      </div>
      <button className="button button-primary dialog-confirm" onClick={onClose}>확인</button>
    </Dialog>
  );
}
