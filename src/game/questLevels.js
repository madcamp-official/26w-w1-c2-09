// 마을 미니게임 퀘스트를 깬 뒤 이어서 하는 레벨. 레벨 1은 원래 퀘스트이고, 레벨 2부터는 제한시간 안에 목표를 채운다.
import { findArcadeGame } from '../minigames/index.js';

export const LAST_QUEST_LEVEL = 5;
export const QUEST_LEVEL_SECONDS = 30;
const BLESSED = 0.85;

// 레벨 2, 3, 4, 5의 목표 점수
const goals = {
  treat: [250, 330, 400, 460],
  'treat-fast': [250, 330, 400, 460],
  water: [190, 205, 215, 225],
  pet: [130, 180, 220, 260],
};

export function questLevel(quest, level) {
  if (level === 1) return { goal: quest.goal, mode: { seconds: undefined, targetScore: quest.goal } };
  const goal = Math.ceil((goals[quest.mode] ?? findArcadeGame(quest.mode).questGoals)[level - 2] * (quest.blessed ? BLESSED : 1));
  const harder = 0.9 ** (level - 1);
  return {
    goal,
    mode: {
      seconds: QUEST_LEVEL_SECONDS, targetScore: goal,
      // 간식은 더 빨리 떨어지고, 물은 높은 단계에서 시작하고, 고양이는 더 빨리 돌아본다.
      speedUp: harder, startStage: level, signals: { warningScale: harder },
    },
  };
}

// 레벨을 깰 때마다 그 레벨만큼 코인이 쌓인다. 첫 레벨은 원래 퀘스트 보상이다.
export const levelCoins = (quest, level) => level === 1 ? quest.reward : level;
