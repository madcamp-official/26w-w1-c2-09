import { ARCADE_SOLO_MODES, DUEL_GAMES, arcadeModeId } from '../minigames/index.js';

// group이 같은 모드는 목록에서 카드 하나로 묶고, 시작 화면에서 tab 이름으로 고른다. 카드 이름은 첫 모드의 이름이다.
// cat은 모드마다 정해진 고양이다. 목록 카드 그림에 나오는 고양이와 맞춘다.
export const SOLO_MODES = [
  { id: 'classic', name: '쓰다듬기', group: 'petting', tab: '기본', cat: 'mochi', detail: '돌아보기 직전까지 쓰다듬고 단계를 올려요.', signals: { warningScale: 0.9 } },
  { id: 'treat', name: '츄르 먹기', group: 'treat', tab: '끝까지', cat: 'gray', detail: '누른 곳으로 고양이가 바로 오고, 누른 채 끌면 따라와요. 츄르는 25점, 물고기는 30점! 받을 때마다 다음 간식이 더 빨라져요.' },
  { id: 'treat-timed', name: '츄르 먹기 30초', group: 'treat', tab: '30초', cat: 'gray', detail: '놓쳐도 끝나지 않아요. 30초 동안 간식을 최대한 많이 받아요.', seconds: 30 },
  { id: 'water', name: '물 피하기', group: 'water', tab: '끝까지', cat: 'siamese', detail: '사방에서 오는 물방울을 피해요.' },
  { id: 'water-timed', name: '물 피하기 30초', group: 'water', tab: '30초', cat: 'siamese', detail: '맞아도 끝나지 않아요. 30초 동안 젖지 않은 시간만큼 점수를 받아요.', seconds: 30 },
  { id: 'timed', name: '30초 타임어택', group: 'petting', tab: '30초', cat: 'gray', detail: '들켜도 다시 시작해서 30초 동안 점수를 모아요.', seconds: 30, lives: Infinity },
  { id: 'tiger', name: '호랑이 출몰', group: 'petting', tab: '호랑이', cat: 'siamese', detail: '고양이는 쓰다듬고 호랑이는 피해요. 닿으면 즉시 끝!' },
  { id: 'hearts', name: '세 목숨', group: 'petting', tab: '세 목숨', cat: 'siamese', detail: '두 번 들켜도 같은 단계에 다시 도전할 수 있어요.', lives: 3 },
  // 미니게임 런타임으로 도는 게임들. src/minigames/index.js에서 늘린다.
  ...ARCADE_SOLO_MODES,
  { id: 'skytrail', name: '쓰담쓰담 마을', cat: 'mochi', detail: '블록 마을을 돌아다니며 모찌의 구름길과 함께하기 퀘스트를 골라요.', direct: true },
  { id: 'chase', name: '모찌 술래잡기', cat: 'mochi', detail: '3인칭 거실에서 모찌를 따라가며 60초 동안 점수를 모아요.', direct: true },
];

export const modesInGroup = (group) => SOLO_MODES.filter((mode) => mode.group === group);

export const RANKED_SOLO_MODES = SOLO_MODES.filter(({ direct }) => !direct);

export const CHASE_VERSUS = 'chase-versus';

// duoPetMs는 집사가 한 명뿐일 때 이기려면 쓰다듬어야 하는 시간이다.
export const PARTY_MODES = [
  { id: 'duel', name: '1:1 쓰담 대결', cat: 'mochi', detail: '같은 고양이를 쓰다듬고, 35초 안에 더 높은 점수를 내세요.', min: 2, max: 2, seconds: 35 },
  { id: 'hunt', name: '고양이 vs 집사', cat: 'mochi', detail: '한 명이 고양이! 나머지 집사는 손 색을 골라 살아남아요.',
    min: 2, max: 8, seconds: 45, hasCatPlayer: true, duoPetMs: 20_000 },
  { id: 'rescue', name: '집사 구출대', cat: 'gray', detail: '들킨 친구를 발자국을 길게 눌러 구하세요. 팀은 두 번 구출할 수 있어요.',
    min: 2, max: 8, seconds: 45, hasCatPlayer: true, duoPetMs: 20_000 },
  { id: 'standoff', name: '1:1 역할 교대전', cat: 'siamese', detail: '고양이는 💢로 속이고, 집사는 들킬 위험을 안고 쓰다듬어요. 역할을 바꿔 두 판 겨뤄요.',
    min: 2, max: 2, seconds: 40, hasCatPlayer: true, targetPetMs: 20_000 },
  { id: CHASE_VERSUS, name: '모찌 술래잡기', cat: 'mochi', detail: '고양이와 집사를 한 번씩 맡고, 누가 모찌를 더 빨리 잡는지 겨뤄요.',
    min: 2, max: 2, seconds: 60, hasCatPlayer: true, ranked: false },
  // race는 각자 화면에서 할 혼자 하기 모드다.
  { id: 'treat-versus', name: '츄르 먹기 대결', cat: 'gray', detail: '똑같이 떨어지는 간식을 각자 받아요. 30초 동안 점수가 더 높으면 이겨요.',
    min: 2, max: 2, seconds: 30, race: 'treat-timed', ranked: false },
  { id: 'water-versus', name: '물 피하기 대결', cat: 'siamese', detail: '각자 물방울을 피해요. 30초 동안 덜 젖은 사람이 이겨요.',
    min: 2, max: 2, seconds: 30, race: 'water-timed', ranked: false },
];

// 쓰담쓰담 마을 대결방에서만 하는 모드. 함께하기 목록과 랭킹에는 나오지 않는다.
const PARK_MODES = [
  { id: 'shared', name: '한 손 두 집사', cat: 'gray', detail: '한 사람은 손을 움직이고 다른 사람은 눌러요. 함께 120점을 모으세요.',
    min: 2, max: 2, seconds: 40, teamGoal: 120, parkOnly: true },
  ...DUEL_GAMES.map((game) => ({ id: `${game.id}-versus`, name: `${game.name} 대결`, cat: game.cat, detail: game.detail,
    min: 2, max: 2, seconds: game.seconds, race: arcadeModeId(game), ranked: false, parkOnly: true })),
];

// 마을에서 신청할 수 있는 게임. 고르는 화면에 나오는 순서다.
export const PARK_GAMES = [
  ...['duel', 'treat-versus', 'water-versus'].map((id) => PARTY_MODES.find((mode) => mode.id === id)),
  ...PARK_MODES.filter(({ race }) => race),
  ...[CHASE_VERSUS, 'standoff'].map((id) => PARTY_MODES.find((mode) => mode.id === id)),
  ...PARK_MODES.filter(({ race }) => !race),
];

export const RANKED_PARTY_MODES = PARTY_MODES.filter(({ ranked }) => ranked !== false);

export const BACKGROUND_IDS = ['white-bedroom', 'woods', 'cafe', 'sunroom', 'moonroom'];
export const findSoloMode = (id) => SOLO_MODES.find((mode) => mode.id === id) ?? SOLO_MODES[0];
export const findPartyMode = (id) => [...PARTY_MODES, ...PARK_MODES].find((mode) => mode.id === id);

export const HAND_COLORS = [
  { name: '빨강', hex: '#ed5b4e', angle: -24 },
  { name: '파랑', hex: '#5ca7ef', angle: 184 },
  { name: '초록', hex: '#39bb75', angle: 79 },
  { name: '보라', hex: '#ab83ed', angle: 228 },
  { name: '노랑', hex: '#eab628', angle: 23 },
  { name: '분홍', hex: '#e870bd', angle: 270 },
  { name: '민트', hex: '#3abebe', angle: 128 },
  { name: '주황', hex: '#ee8037', angle: 0 },
];
