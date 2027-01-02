import { ChuruCatch } from './ChuruCatch.jsx';
import { LiveGame } from './Playfield.jsx';
import { WaterDodge } from './WaterDodge.jsx';
import { findBackground } from './backgrounds.js';
import { findCharacter } from './characters.js';
import { findSoloMode } from '../game/modes.js';

const variants = {
  treat: { game: ChuruCatch, mode: { ...findSoloMode('treat-timed'), fallScale: 0.65 } },
  'treat-fast': { game: ChuruCatch, mode: { ...findSoloMode('treat-timed'), fallScale: 0.78 } },
  water: { game: WaterDodge, mode: findSoloMode('water-timed') },
  pet: { game: LiveGame, mode: findSoloMode('timed') },
};

export function validSkytrailQuest(quest) {
  return quest && Number.isSafeInteger(quest.token) && quest.token > 0
    && Object.hasOwn(variants, quest.mode)
    && typeof quest.title === 'string' && quest.title.length > 0
    && typeof quest.background === 'string'
    && Number.isInteger(quest.goal) && quest.goal > 0
    && Number.isInteger(quest.reward) && quest.reward >= 0;
}

export function SkytrailQuest({ quest, score, onFinish, onReturn, paused }) {
  const { game: Game, mode } = variants[quest.mode];
  const passed = score !== null && score >= quest.goal;
  return (
    <section className="skytrail-quest" aria-labelledby="skytrail-quest-title">
      <header className="skytrail-quest-header">
        <div>
          <h2 id="skytrail-quest-title">{quest.title}</h2>
          <p>목표 {quest.goal}점{quest.blessed && ' · 츄르 응원권 적용'}
            {quest.reward > 0 ? ` · 완료 보상 간식 코인 ${quest.reward}개` : ' · 재도전'}</p>
        </div>
        <button type="button" className="button" onClick={onReturn}>
          {score === null ? '퀘스트 중단' : '마을로 돌아가기'}
        </button>
      </header>
      {score === null ? (
        <div className="arcade-board arcade-board--game">
          <Game mode={{ ...mode, seconds: undefined, targetScore: quest.goal }} character={findCharacter(mode.cat)}
            background={findBackground(quest.background)} paused={paused} onFinish={({ score: points }) => onFinish(points)} />
        </div>
      ) : (
        <div className="skytrail-quest-result" role="status">
          <strong>{passed ? '퀘스트 완료' : '목표 미달 · 체력 −30'}</strong>
          <p>{score}점 / 목표 {quest.goal}점</p>
          {passed && quest.reward > 0 && <p>간식 코인 {quest.reward}개를 얻었어요.</p>}
        </div>
      )}
    </section>
  );
}
