export const SOLO_MODES = [
  { id: 'classic', name: '클래식', detail: '돌아보기 직전까지 쓰다듬고 단계를 올려요.' },
  { id: 'treat', name: '츄르 줍기', detail: '잠깐 나타나는 츄르를 누르면 25점을 받아요.' },
  { id: 'timed', name: '30초 타임어택', detail: '들켜도 다시 시작해서 30초 동안 점수를 모아요.', seconds: 30, lives: Infinity },
  { id: 'tiger', name: '호랑이 출몰', detail: '고양이는 쓰다듬고 호랑이는 피해요. 닿으면 즉시 끝!' },
  { id: 'bluff', name: '가짜 신호', detail: '첫 단계부터 가짜 💢가 뜨고 진짜 신호는 더 짧아요.', signals: { fakeFrom: 1, fakeChance: 1, warningScale: 0.72 } },
  { id: 'hearts', name: '세 목숨', detail: '두 번 들켜도 같은 단계에 다시 도전할 수 있어요.', lives: 3 },
  { id: 'combo', name: '아슬아슬 콤보', detail: '아슬아슬 보너스를 연달아 받으면 최대 4배가 돼요.', combo: true },
  { id: 'sprint', name: '5단계 스프린트', detail: '5단계를 통과하는 데 걸린 시간에 도전해요.', targetStage: 5 },
];

export const PARTY_MODES = [
  { id: 'duel', name: '1:1 쓰담 대결', detail: '같은 고양이를 쓰다듬고, 35초 안에 더 높은 점수를 내세요.', min: 2, max: 2, seconds: 35 },
  { id: 'hunt', name: '고양이 vs 집사', detail: '한 명이 고양이! 나머지 집사는 손 색을 골라 살아남아요.', min: 3, max: 8, seconds: 45, hasCatPlayer: true },
  { id: 'standoff', name: '1:1 역할 교대전', detail: '고양이와 집사를 번갈아 맡아요. 집사는 60초 안에 20초를 쓰다듬어요.',
    min: 2, max: 2, seconds: 60, hasCatPlayer: true, targetPetMs: 20_000, turnLimit: 5, fakeLimit: 3 },
];

export const CAT_IDS = ['mochi', 'siamese', 'gray'];
export const BACKGROUND_IDS = ['living-room', 'white-bedroom'];
export const findSoloMode = (id) => SOLO_MODES.find((mode) => mode.id === id) ?? SOLO_MODES[0];
export const findPartyMode = (id) => PARTY_MODES.find((mode) => mode.id === id);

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
