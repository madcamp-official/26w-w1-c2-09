import { Minimize } from 'lucide-react';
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

// 결과 화면 없이 게임이 끝나면 바로 마을로 돌아가고, 결과는 마을 화면 가운데에 띄운다.
export function SkytrailQuest({ quest, onFinish, onReturn, onPause, paused }) {
  const { game: Game, mode } = variants[quest.mode];
  return (
    <section className="skytrail-quest" aria-labelledby="skytrail-quest-title">
      <header className="skytrail-quest-header">
        <div>
          <h2 id="skytrail-quest-title">{quest.title}</h2>
          <p>목표 {quest.goal}점{quest.blessed && ' · 츄르 응원권 적용'}
            {quest.reward > 0 && ` · 완료 보상 간식 코인 ${quest.reward}개`}</p>
        </div>
        <div className="skytrail-quest-tools">
          <button type="button" className="button" onClick={onReturn}>퀘스트 중단</button>
          <PauseButton onPause={onPause} />
        </div>
      </header>
      <div className="arcade-board arcade-board--game">
        <Game mode={{ ...mode, seconds: undefined, targetScore: quest.goal }} character={findCharacter(mode.cat)}
          background={findBackground(quest.background)} paused={paused} onFinish={({ score: points }) => onFinish(points)} />
      </div>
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
