// 미니게임 목록. 새 게임은 games/에 규칙 모듈을 만들고 여기에 한 줄 추가하면
// 혼자 하기 목록, 랭킹 검증, 게임 방법, 마을 퀘스트 변형에 함께 들어간다.
import colors from './games/colors.js';
import counting from './games/counting.js';
import fishing from './games/fishing.js';
import jump from './games/jump.js';
import lanes from './games/lanes.js';
import laser from './games/laser.js';
import memory from './games/memory.js';
import mice from './games/mice.js';
import shell from './games/shell.js';
import simon from './games/simon.js';
import stack from './games/stack.js';

export const ARCADE_GAMES = [laser, mice, fishing, jump, lanes, memory, simon, shell, counting, colors, stack];

// 마을에서 1:1로 겨루기 좋은 게임. 둘 다 같은 순서로 나오고, 점수가 잘게 갈려 비기는 일이 적은 것만 고른다.
const DUEL_IDS = ['laser', 'mice', 'fishing', 'lanes', 'colors', 'stack'];
export const DUEL_GAMES = ARCADE_GAMES.filter(({ id }) => DUEL_IDS.includes(id));

export const arcadeModeId = (game) => `arcade-${game.id}`;

// 마을 미니게임 오락실에서 게임을 고르면 쓰는 1레벨 목표. 시간 제한이 없어서 30초 목표의 절반으로 둔다.
// 게임이 firstGoal을 정해 두면(나무 블록 맞추기는 5줄 = 50점) 그 값을 쓴다.
export const arcadeFirstGoal = (game, blessed = false) =>
  Math.ceil((game.firstGoal ?? Math.max(5, Math.round(game.questGoals[0] * 0.5 / 5) * 5)) * (blessed ? 0.85 : 1));
export const findArcadeGame = (modeId) => ARCADE_GAMES.find((game) => arcadeModeId(game) === modeId);

// 혼자 하기 모드 목록에 넣을 모양. group이 없어서 게임마다 카드가 하나씩 생긴다.
export const ARCADE_SOLO_MODES = ARCADE_GAMES.map((game) => ({
  id: arcadeModeId(game), name: game.name, cat: game.cat, detail: game.detail,
  seconds: game.seconds, arcade: game.id, maxScore: game.maxScore,
}));
