import { useState } from 'react';
import { Minimize } from 'lucide-react';
import { ChuruCatch } from './ChuruCatch.jsx';
import { LiveGame } from './Playfield.jsx';
import { WaterDodge } from './WaterDodge.jsx';
import { ArcadeGame } from './ArcadeGame.jsx';
import { ChaseQuestGame } from './ChaseQuest.jsx';
import { ARCADE_GAMES, ARCADE_SOLO_MODES, arcadeFirstGoal, arcadeModeId } from '../minigames/index.js';
import { ControlHint } from './GuideSheet.jsx';
import { MODE_GUIDE } from '../game/guide.js';
import { findBackground } from './backgrounds.js';
import { gameCharacter, usePlayerCat } from './playerCat.js';
import { findSoloMode } from '../game/modes.js';
import { LAST_QUEST_LEVEL, QUEST_LEVEL_SECONDS, levelCoins, questLevel } from '../game/questLevels.js';

const variants = {
  treat: { game: ChuruCatch, mode: { ...findSoloMode('treat-timed'), fallScale: 0.65 } },
  'treat-fast': { game: ChuruCatch, mode: { ...findSoloMode('treat-timed'), fallScale: 0.78 } },
  water: { game: WaterDodge, mode: findSoloMode('water-timed') },
  pet: { game: LiveGame, mode: findSoloMode('timed') },
  // 거실 술래잡기 60초 라운드 한 판으로 끝낸다. 이어 하는 레벨은 없다.
  chase: { game: ChaseQuestGame, mode: findSoloMode('chase'), single: true },
  // 미니게임은 모드 id(arcade-레이저 등)로 바로 퀘스트가 된다. 마을 안내소에서 이 id를 보내면 된다.
  ...Object.fromEntries(ARCADE_SOLO_MODES.map((mode) => [mode.id, { game: ArcadeGame, mode }])),
};

export function validSkytrailQuest(quest) {
  return quest && Number.isSafeInteger(quest.token) && quest.token > 0
    && (Object.hasOwn(variants, quest.mode) || quest.mode === ARCADE_HALL)
    && typeof quest.title === 'string' && quest.title.length > 0
    && typeof quest.background === 'string'
    && Number.isInteger(quest.goal) && quest.goal > 0
    && Number.isInteger(quest.reward) && quest.reward >= 0;
}

// 퀘스트를 깨면 코인을 받고 끝낼지, 더 어려운 레벨에 도전할지 고른다.
// 도전하다 실패하면 모은 코인은 사라지고 처음 보상만 받는다. 마지막 결과는 마을 화면 가운데에 띄운다.
// 마을 안내소가 이 모드를 보내면 미니게임 오락실이 되어, 먼저 할 미니게임을 고른다.
export const ARCADE_HALL = 'arcade';

export function SkytrailQuest(props) {
  const { quest, onFinish, onReturn, onPause } = props;
  const [picked, setPicked] = useState(null);
  if (quest.mode !== ARCADE_HALL) return <QuestRun {...props} />;
  if (!picked) return <ArcadePicker quest={quest} onPick={setPicked} onReturn={onReturn} onPause={onPause} />;
  // 고른 게임의 목표로 퀘스트를 하고, 마을에는 성공하면 안내소 목표 점수를 돌려줘 보상을 받게 한다.
  const chosen = { ...quest, mode: arcadeModeId(picked), goal: arcadeFirstGoal(picked, quest.blessed), title: `${quest.title} · ${picked.name}` };
  const report = (points, bonus) => onFinish(points >= chosen.goal ? quest.goal : Math.min(points, quest.goal - 1), bonus);
  return <QuestRun {...props} quest={chosen} onFinish={report} />;
}

function ArcadePicker({ quest, onPick, onReturn, onPause }) {
  return (
    <section className="skytrail-quest" aria-labelledby="arcade-picker-title">
      <header className="skytrail-quest-header">
        <div>
          <h2 id="arcade-picker-title">{quest.title}</h2>
          <p>할 미니게임을 골라요 · 목표를 채우면 간식 코인 {quest.reward}개{quest.blessed && ' · 츄르 응원권 적용'}</p>
        </div>
        <div className="skytrail-quest-tools">
          <button type="button" className="button" onClick={onReturn}>퀘스트 중단</button>
          <PauseButton onPause={onPause} />
        </div>
      </header>
      <ul className="arcade-picker" aria-label="미니게임 고르기">
        {ARCADE_GAMES.map((game, index) => (
          <li key={game.id}>
            <button type="button" style={{ '--arcade-color': game.color }} autoFocus={index === 0} onClick={() => onPick(game)}>
              <span className="arcade-picker-icon" aria-hidden="true">{game.icon}</span>
              <strong>{game.name}</strong>
              <span>목표 {arcadeFirstGoal(game, quest.blessed)}점</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function QuestRun({ quest, onFinish, onReturn, onPause, paused }) {
  const { game: Game, mode, single } = variants[quest.mode];
  const playerCat = usePlayerCat();
  const [level, setLevel] = useState(1);
  const [stage, setStage] = useState('ready');
  const [coins, setCoins] = useState(0);
  const [score, setScore] = useState(0);
  const { goal, mode: rules } = questLevel(quest, level);
  const { speedUp = 1, ...options } = rules;

  function finishLevel({ score: points }) {
    if (level === 1) setScore(points);
    // 한 판으로 끝나는 퀘스트는 성공하면 바로 마을로 돌아가 보상을 받는다.
    if (single) {
      onFinish(points, 0);
      return;
    }
    if (points >= goal) {
      setCoins(coins + levelCoins(quest, level));
      setStage('cleared');
    } else if (level === 1) onFinish(points, 0);
    else setStage('failed');
  }

  const keep = () => onFinish(score, coins - quest.reward);
  const giveUp = () => onFinish(score, 0);
  const next = !single && level < LAST_QUEST_LEVEL && { ...questLevel(quest, level + 1), coins: levelCoins(quest, level + 1) };
  return (
    <section className="skytrail-quest" aria-labelledby="skytrail-quest-title">
      <header className="skytrail-quest-header">
        <div>
          <h2 id="skytrail-quest-title">{level === 1 ? quest.title : `레벨 ${level} · 목표 ${goal}점`}</h2>
          <p>{level === 1 ? `목표 ${goal}점` : `${quest.title} · ${QUEST_LEVEL_SECONDS}초`}{quest.blessed && ' · 츄르 응원권 적용'}
            {` · 성공하면 간식 코인 ${levelCoins(quest, level)}개`}{level > 1 && ` · 모은 코인 ${coins}개`}</p>
        </div>
        <div className="skytrail-quest-tools">
          {['ready', 'playing'].includes(stage) && <button type="button" className="button"
            onClick={level === 1 ? onReturn : () => setStage('failed')}>{level === 1 ? '퀘스트 중단' : '도전 포기'}</button>}
          <PauseButton onPause={onPause} />
        </div>
      </header>
      {stage === 'ready' ? (
        // 첫 판을 시작하기 전에 무엇으로 조작하는지 짧게 알려 준다.
        <div className="quest-choice quest-ready">
          <strong>이렇게 해요!</strong>
          <p className="guide-line">{mode.arcade ? mode.detail : single ? MODE_GUIDE[mode.id].line : MODE_GUIDE[mode.id].how[0][1]}</p>
          <ControlHint modeId={mode.id} />
          <div className="quest-choice-buttons">
            <button type="button" className="intro-start" autoFocus onClick={() => setStage('playing')}>시작</button>
          </div>
        </div>
      ) : stage === 'playing' ? (
        <div className="arcade-board arcade-board--game">
          <Game key={level} mode={{ ...mode, ...options, fallScale: (mode.fallScale ?? 1) * speedUp }}
            character={gameCharacter(playerCat, mode.cat)} background={findBackground(quest.background)} paused={paused} onFinish={finishLevel} />
        </div>
      ) : stage === 'cleared' ? (
        <div className="quest-choice">
          <strong role="status">{next ? `레벨 ${level} 성공!` : '마지막 레벨까지 성공!'}</strong>
          <p className="quest-choice-pot">모은 간식 코인 <b>{coins}개</b></p>
          {next && <p>다음 레벨 목표는 {QUEST_LEVEL_SECONDS}초 안에 <b>{next.goal}점</b>이에요.<br />
            {coins > quest.reward ? `실패하면 ${quest.reward}개만 받아요.` : `실패해도 ${quest.reward}개는 받아요.`}</p>}
          <div className="quest-choice-buttons">
            {next && <button type="button" className="intro-start" autoFocus
              onClick={() => { setLevel(level + 1); setStage('playing'); }}>계속하기 (코인 +{next.coins})</button>}
            <button type="button" className={next ? 'button' : 'intro-start'} onClick={keep}>코인 {coins}개 받고 끝내기</button>
          </div>
        </div>
      ) : (
        <div className="quest-choice">
          <strong role="status">레벨 {level} 실패</strong>
          <p>{coins > quest.reward ? `모은 코인 ${coins}개 중 ` : ''}처음 보상 <b>{quest.reward}개</b>만 받아요.</p>
          <div className="quest-choice-buttons">
            <button type="button" className="intro-start" autoFocus onClick={giveUp}>마을로 돌아가기</button>
          </div>
        </div>
      )}
    </section>
  );
}

export function PauseButton({ onPause }) {
  return (
    <button type="button" className="game-display-icon" aria-label="일시정지 및 화면 축소 (Esc)"
      title="일시정지 및 화면 축소 (Esc)" onClick={onPause}>
      <Minimize size={18} aria-hidden="true" />
    </button>
  );
}
