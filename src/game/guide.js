import { SICK_MS, TREATS } from './churu.js';
import { WATER_SOAK_MS, WATER_STAGE_MS, WATER_TIMED_STAGE_MS, WATER_ZIGZAG_STAGE } from './water.js';
import { MAX_NEAR_MISS_BONUS } from './engine.js';
import { STANDOFF } from './partyStandoff.js';
import { CHASE_VERSUS, findPartyMode, findSoloMode } from './modes.js';
import { ARCADE_GAMES, arcadeModeId } from '../minigames/index.js';

const { timed, hearts } = Object.fromEntries(['timed', 'hearts'].map((id) => [id, findSoloMode(id)]));
const { duel, hunt, rescue, standoff, shared } = Object.fromEntries(
  ['duel', 'hunt', 'rescue', 'standoff', 'shared'].map((id) => [id, findPartyMode(id)]),
);

// 게임 방법 창에 모드별로 보여줄 내용. 모드를 추가하면 여기에도 같은 id로 적는다. 미니게임은 각 게임 파일의 guide에 적는다.
// line: 게임을 한마디로, score: 그림과 함께 크게 보여줄 점수, keys: 조작, how: [소제목, 설명], end: 승패나 끝나는 조건.
// keys의 sub는 없어도 되는 보조 조작이라 작게 보여준다.
// 기기마다 다른 내용은 { keyboard, touch }로 적는다. 컴퓨터와 휴대폰 중 지금 기기의 내용만 나온다.
// scoreTitle을 주면 점수 가이드 대신 그 제목을 쓴다. score의 bad는 잃거나 끝나는 것이고, art는 GuideSheet.jsx의 그림 이름이나 이모지다.
const PET_KEY = { act: '쓰다듬기', keyboard: ['마우스 꾹'], touch: ['손가락 꾹'] };
const PET_SCORE = [
  { art: 'hand', big: '+10', text: '1초 쓰다듬기' },
  { art: '💢', big: '+20', text: '💢 중에 1초 더' },
  { art: 'clock', big: `+${MAX_NEAR_MISS_BONUS}`, text: '아슬아슬 손 떼면 최대' },
];
const PET_RULES = [
  ['쓰담쓰담', '고양이를 꾹 누르고 있으면 점수가 쭉쭉 올라요. 고양이가 움직이면 손도 따라가세요.'],
  ['💢 떴다!', '곧 돌아본다는 신호예요. 점수는 2배지만 욕심내다 들켜요. 돌아보기 전에 손 떼기!'],
];
const TREAT_KEYS = [
  { act: '부르기', keyboard: ['클릭'], touch: ['콕 누르기'] },
  { act: '끌고 가기', keyboard: ['누른 채 끌기'], touch: ['누른 채 끌기'] },
  { act: '직접 걷기', sub: true, keyboard: ['←', '↑', '↓', '→'] },
];
const TREAT_SCORE = [
  { art: 'churu', big: `+${TREATS.churu.points}`, text: '츄르' },
  { art: 'fish', big: `+${TREATS.fish.points}`, text: '물고기' },
];
const JUNK_ART = { art: '🍫', text: '초콜릿·양파 같은 것', bad: true };
const SICK = `${SICK_MS / 1_000}초`;
const WATER_KEYS = [
  { act: '그곳으로 가기', keyboard: ['클릭'] },
  { act: '따라오게 하기', keyboard: ['누른 채 끌기'] },
  { act: '도망가기', touch: ['조이스틱'] },
  { act: '직접 걷기', sub: true, keyboard: ['←', '↑', '↓', '→'] },
];
const CHASE_KEYS = [
  { act: '걷기', keyboard: ['←', '↑', '↓', '→'], touch: ['조이스틱'] },
  { act: '달리기', keyboard: ['Shift'], touch: ['질주 버튼'] },
  { act: '점프', keyboard: ['Space'], touch: ['점프 버튼'] },
];
const CAT_KEYS = [
  PET_KEY,
  { act: '고양이로 걷기', keyboard: ['클릭', '←', '↑', '↓', '→'], touch: ['바닥 누르기'] },
];
const STAMINA = ['체력 조절', '달리면 체력이 쭉 줄고, 걸으면 다시 차올라요. 잡을 수 있을 때 달리세요!'];

export const MODE_GUIDE = {
  ...Object.fromEntries(ARCADE_GAMES.map((game) => [arcadeModeId(game), game.guide])),
  classic: {
    line: '고양이가 돌아보기 직전까지, 간 크게 쓰다듬기!',
    score: PET_SCORE,
    keys: [PET_KEY],
    how: [
      ...PET_RULES,
      ['다음 단계로', '들키지 않고 1초 넘게 쓰다듬으면 다음 단계! 갈수록 💢가 짧아져요.'],
      ['속임수 주의', '3단계부터는 💢만 띄우고 안 돌아보기도 해요.'],
    ],
    end: [['들키면 끝!', '그때까지 모은 점수가 내 기록이 돼요.']],
  },
  timed: {
    line: `${timed.seconds}초 동안 쉴 틈 없이 쓰다듬기!`,
    score: PET_SCORE,
    keys: [PET_KEY],
    how: PET_RULES,
    end: [[`${timed.seconds}초 끝!`, '들켜도 점수는 그대로예요. 같은 단계에서 바로 다시 쓰다듬으세요.']],
  },
  tiger: {
    line: '쓰다듬는 중에 호랑이가 어슬렁… 손 조심!',
    score: [...PET_SCORE.slice(0, 2), { art: 'tiger', big: '끝!', text: '호랑이에 닿으면', bad: true }],
    keys: [PET_KEY],
    how: [
      ...PET_RULES,
      ['호랑이 출몰', '호랑이가 여러 번 화면을 가로질러요. 다 지나갈 때까지 손을 떼고 기다리세요.'],
    ],
    end: [['이러면 끝!', '고양이한테 들키거나, 누른 손이 호랑이에 닿으면 바로 끝나요.']],
  },
  hearts: {
    line: `목숨은 딱 ${hearts.lives}개! 들켜도 다시 도전`,
    score: [...PET_SCORE.slice(0, 2), { art: 'heart', big: '-1', text: '들키면 목숨', bad: true }],
    keys: [PET_KEY],
    how: [
      ...PET_RULES,
      ['한 번 더!', '들키면 목숨 하나를 잃어요. 점수는 그대로 두고 같은 단계에 다시 도전해요.'],
    ],
    end: [[`${hearts.lives}번 들키면 끝!`, '마지막 목숨은 아껴 쓰세요.']],
  },
  treat: {
    line: '하늘에서 간식이 뚝뚝! 하나도 놓치지 마세요',
    score: [...TREAT_SCORE, { ...JUNK_ART, big: '끝!' }],
    keys: TREAT_KEYS,
    how: [
      ['냠냠 받기', '떨어지는 간식 밑으로 고양이를 데려가면 알아서 받아먹어요.'],
      ['빨간 동그라미는 안 돼요!', '초콜릿, 양파, 포도, 양말까지 별게 다 떨어져요. 먹으면 바로 끝!'],
      ['점점 빨라져요', '하나 먹을 때마다 다음 간식이 더 빨리 떨어져요.'],
    ],
    end: [['간식을 놓치거나, 먹으면 안 되는 걸 먹으면 끝!', '어디까지 받아먹을 수 있을까요?']],
  },
  'treat-timed': {
    line: '30초 동안 배 터지게 먹기!',
    score: [...TREAT_SCORE, { ...JUNK_ART, big: SICK }],
    keys: TREAT_KEYS,
    how: [
      ['냠냠 받기', '떨어지는 간식 밑으로 고양이를 데려가면 알아서 받아먹어요.'],
      ['빨간 동그라미는 안 돼요!', `초콜릿, 양파, 포도, 양말까지 별게 다 떨어져요. 먹으면 배탈이 나서 ${SICK} 동안 간식을 못 먹어요.`],
      ['놓쳐도 괜찮아요', '점수만 못 받아요. 바로 다음 간식을 노리세요!'],
    ],
    end: [['30초 끝!', '많이 먹을수록 높은 점수예요.']],
  },
  water: {
    line: '고양이는 물이 제일 싫어요. 요리조리 도망!',
    score: [
      { art: 'clock', big: '+10', text: '1초 버틸 때마다' },
      { art: 'water', big: '끝!', text: '한 번 맞으면', bad: true },
    ],
    keys: WATER_KEYS,
    how: [
      ['물결을 보세요', '가장자리에 물결이 일렁이면 곧 거기서 물방울이 튀어나와요.'],
      ['점점 세져요', `${WATER_STAGE_MS / 1_000}초마다 물방울이 더 많이, 더 빨리 와요. ${WATER_ZIGZAG_STAGE}단계부터는 지그재그!`],
    ],
    end: [['한 방울만 맞아도 끝!', '오래 버틸수록 점수가 높아요.']],
  },
  'water-timed': {
    line: '30초 동안 뽀송뽀송하게 버티기!',
    score: [
      { art: 'clock', big: '+10', text: '안 젖은 1초마다' },
      { art: 'water', big: `${WATER_SOAK_MS / 1_000}초`, text: '맞으면 점수 멈춤', bad: true },
    ],
    keys: WATER_KEYS,
    how: [
      ['물결을 보세요', '가장자리에 물결이 일렁이면 곧 거기서 물방울이 튀어나와요.'],
      ['점점 세져요', `${WATER_TIMED_STAGE_MS / 1_000}초마다 단계가 올라요. ${WATER_ZIGZAG_STAGE}단계부터는 지그재그!`],
    ],
    end: [['30초 끝!', '맞아도 계속할 수 있어요. 한 번도 안 맞으면 만점 300점!']],
  },
  chase: {
    line: '도망가는 모찌를 60초 동안 쫓아가기!',
    score: [{ art: 'mochi', big: '+10', text: '모찌에게 닿을 때마다' }],
    keys: CHASE_KEYS,
    how: [
      ['잡았다!', '닿으면 10점! 떨어졌다가 다시 닿으면 또 10점이에요.'],
      ['모찌가 안 보이면', '화살표를 따라가세요. 노란 표시는 모찌가 숨 고르는 자리예요.'],
      STAMINA,
    ],
    end: [['60초 끝!', '많이 잡을수록 점수가 높아요.']],
  },
  skytrail: {
    line: '고양이가 되어 마을 탐험! 퀘스트 깨고 코인 모으기',
    scoreTitle: '코인 · 체력 가이드',
    score: [
      { art: 'coin', big: '+1', text: '퀘스트 성공하면 코인' },
      { art: 'wheel', big: '+1', text: '캣휠 400m마다 코인' },
      { art: 'fruit', big: '+30', text: '빨간 열매는 체력' },
      { art: 'water', big: '-20', text: '물에 빠지면 체력', bad: true },
      { art: 'thorn', big: '-10', text: '가시 밟으면 체력', bad: true },
      { art: 'paw', big: '-10', text: '냥펀치 맞으면 체력', bad: true },
    ],
    keys: [
      { act: '걷기', keyboard: ['W', 'A', 'S', 'D'], touch: ['왼쪽 누른 자리 조이스틱'] },
      { act: '점프', keyboard: ['Space'], touch: ['오른쪽 아래 점프'] },
      { act: '질주', keyboard: ['Shift'], touch: ['왼쪽 아래 질주'] },
      { act: '둘러보기', keyboard: ['마우스 움직이기'], touch: ['오른쪽 화면 밀기'] },
      { act: '퀘스트·캣휠', keyboard: ['Enter'], touch: ['현장 버튼'] },
      { act: '냥펀치', keyboard: ['F'], touch: ['고양이 누르기'] },
      { act: '만난 고양이에게 게임 신청', keyboard: ['R'], touch: ['게임 신청 버튼'] },
      { act: '말하기', keyboard: ['T', '1~0'] },
      { act: '상점', keyboard: ['E'] },
      { act: '가방', keyboard: ['I'] },
      { act: '지도', keyboard: ['M'] },
      { act: '위쪽 버튼 누르기', touch: ['말하기 · 상점 · 가방 · 지도'] },
    ],
    how: [
      ['퀘스트', '안내소에 떠 있는 노란 수정을 찾아가세요. 다트 던지기부터 쥐 잡기, 생선 낚시까지 미니게임이 잔뜩! 고양이 카페에서는 하고 싶은 걸 골라요. 깬 퀘스트는 2분 뒤에 또 할 수 있어요.'],
      ['더 벌고 싶다면', '미니게임을 깨고 계속하기를 누르면 레벨이 올라요. 어려워지는 만큼 코인도 많이! 실패하면 첫 보상만 받아요.'],
      ['모찌의 구름길', '광장 북쪽 첫 발판 앞에 가면 바로 시작해요. 발판을 뛰어올라 노란 간식 조각 6개와 초록 체크 도장 3개를 모아 결승점으로! 빨간 열매는 다쳤을 때 먹을 수 있어요.'],
      ['코인 쓰기', '모찌네 가게에서 스카프, 망토, 다트 장갑, 츄르 응원권, 머리에 얹는 과일 모자로 바꿔요. 다트 장갑을 끼면 냥펀치가 2배!'],
      ['다트 던지기', {
        keyboard: '시점을 돌려 조준하고 Space로 슝! 과녁 세 개를 모두 맞히세요.',
        touch: '화면을 밀어 조준하고 던지기를 눌러 슝! 과녁 세 개를 모두 맞히세요.',
      }],
      ['깜짝 재미', '꽃 옆에 멈추면 해피해피 댄스! 캣타워 꼭대기에 가만히 있으면 다리를 쏙 감추고 빙글빙글 돌아요.'],
      ['친구와 대결', '상단 대결방에서 게임과 코인을 걸고 다른 고양이에게 도전하세요.'],
    ],
    end: [['체력이 0이 되면!', '코인과 아이템을 그 자리에 몽땅 떨어뜨리고 처음 자리로 돌아와요. 다른 고양이가 줍기 전에 얼른 찾으러 가세요!']],
  },
  [CHASE_VERSUS]: {
    line: '한 번은 도망, 한 번은 추격! 누가 더 빨리 잡을까?',
    score: [
      { art: 'clock', big: '60초', text: '안에 잡아야 해요' },
      { art: 'trophy', big: '승!', text: '더 빨리 잡은 사람' },
    ],
    keys: CHASE_KEYS,
    how: [
      ['역할 바꾸기', '고양이와 집사를 한 번씩, 모두 두 판이에요. 첫 고양이는 대기실에서 넘길 수 있어요.'],
      ['집사라면', '모찌에게 닿기만 하면 잡아요.'],
      ['고양이라면', '60초 동안 안 잡히게 도망가세요!'],
      STAMINA,
    ],
    end: [['더 빨리 잡은 사람이 승리!', '한 명만 잡으면 그 사람이 이겨요. 둘 다 놓치거나 기록이 같으면 무승부예요.']],
  },
  duel: {
    line: '고양이는 하나, 손은 둘! 누가 더 많이 쓰다듬을까?',
    score: [PET_SCORE[0], PET_SCORE[1], { art: 'clock', big: '+25', text: '아슬아슬 손 떼면' }],
    keys: [PET_KEY],
    how: PET_RULES,
    end: [
      [`${duel.seconds}초 뒤 점수가 높으면 승리!`, '들키면 그 판은 더 못 쓰다듬지만, 점수가 높으면 그래도 이겨요.'],
    ],
  },
  'treat-versus': {
    line: '똑같은 간식이 떨어져요. 누가 더 잘 받아먹을까?',
    score: [...TREAT_SCORE, { ...JUNK_ART, big: SICK }],
    keys: TREAT_KEYS,
    how: [
      ['각자 화면에서', '둘 다 같은 순서로 떨어지는 간식을 받아요. 놓쳐도 끝나지 않아요.'],
      ['빨간 동그라미는 안 돼요!', `먹으면 배탈이 나서 ${SICK} 동안 간식을 못 먹어요.`],
    ],
    end: [['30초 뒤 점수가 높으면 승리!', '']],
  },
  'water-versus': {
    line: '누가 더 뽀송뽀송할까? 30초 물 피하기 대결',
    score: [
      { art: 'clock', big: '+10', text: '안 젖은 1초마다' },
      { art: 'water', big: `${WATER_SOAK_MS / 1_000}초`, text: '맞으면 점수 멈춤', bad: true },
    ],
    keys: WATER_KEYS,
    how: [['각자 화면에서', '사방에서 오는 물방울을 피해요. 맞아도 끝나지 않으니 끝까지 도망가세요!']],
    end: [['30초 뒤 점수가 높으면 승리!', '']],
  },
  hunt: {
    line: '친구 중 한 명이 고양이! 집사들은 몰래 쓰다듬기',
    score: [
      { art: 'clock', big: `${hunt.seconds}초`, text: '버티면 집사 승리' },
      { art: 'mochi', big: '전원', text: '잡으면 고양이 승리' },
    ],
    keys: CAT_KEYS,
    how: [
      ['고양이라면', '💢 신호를 보낸 뒤 휙 돌아보세요. 그때 손을 대고 있는 집사를 잡아요.'],
      ['집사라면', '💢가 뜨면 얼른 손 떼기! 한 명만 살아남아도 집사 팀이 이겨요.'],
      ['고양이 정하기', '처음엔 방장이 고양이예요. 대기실에서 다른 사람에게 넘길 수 있어요.'],
    ],
    end: [
      ['집사가 여럿이면', `한 명이라도 ${hunt.seconds}초를 버티면 집사 승리, 모두 들키면 고양이 승리!`],
      ['둘이 하면', `집사는 ${hunt.duoPetMs / 1_000}초를 꼭 쓰다듬어야 이겨요. 버티기만 하면 고양이 승리!`],
    ],
  },
  shared: {
    line: '손은 하나, 집사는 둘! 호흡을 맞춰 쓰다듬기',
    score: [
      { art: 'trophy', big: `${shared.teamGoal}점`, text: '함께 모으면 성공' },
      { art: 'clock', big: `${shared.seconds}초`, text: '안에 끝내기' },
    ],
    keys: [PET_KEY],
    how: [
      ['한 명은 움직이기', '고양이를 따라 손을 옮겨요.'],
      ['한 명은 누르기', '손이 고양이 위에 있을 때 꾹! 💢가 뜨면 얼른 떼세요.'],
    ],
    end: [['둘이 함께 승리!', `${shared.seconds}초 안에 ${shared.teamGoal}점을 모으면 성공이에요.`]],
  },
  rescue: {
    line: '친구가 들켰다! 발자국을 눌러 구해주세요',
    score: [
      { art: 'paw', big: '+15', text: '친구를 구하면' },
      { art: 'bandage', big: '2번', text: '팀이 구할 수 있는 횟수' },
      { art: 'clock', big: `${rescue.seconds}초`, text: '버티면 집사 승리' },
    ],
    keys: [...CAT_KEYS, { act: '구하기', keyboard: ['발자국 꾹'], touch: ['발자국 꾹'] }],
    how: [
      ['고양이라면', '💢 신호를 보낸 뒤 휙 돌아봐서 집사를 잡아요.'],
      ['집사라면', '들킨 친구의 발자국을 꾹 눌러 구해요.'],
      ['둘이 하면', '들킨 집사가 발자국을 눌러 스스로 탈출해요. 고양이가 다가오면 발자국이 반대편으로 도망가요.'],
    ],
    end: [
      ['집사가 여럿이면', `한 명이라도 ${rescue.seconds}초를 버티면 집사 승리!`],
      ['둘이 하면', `집사는 ${rescue.duoPetMs / 1_000}초를 꼭 쓰다듬어야 이겨요.`],
    ],
  },
  standoff: {
    line: '속이는 고양이, 버티는 집사. 눈치 싸움 두 판!',
    score: [
      { art: 'hand', big: `${standoff.targetPetMs / 1_000}초`, text: '쓰다듬으면 집사 승리' },
      { art: '💢', big: `×${STANDOFF.riskRate}`, text: '💢에도 버티면 시간' },
      { art: 'heart', big: '-1', text: `들키면 목숨과 ${STANDOFF.penaltyMs / 1_000}초`, bad: true },
    ],
    keys: [...CAT_KEYS, { act: '집사 츄르', keyboard: ['Space'], touch: ['츄르 버튼'] }],
    how: [
      ['고양이라면', `💢를 띄우고 돌아볼 순간을 직접 골라요. 안 돌아보면 속임수! 우다다로 ${STANDOFF.dashes}번 도망갈 수도 있어요.`],
      ['집사라면', `💢에도 버티면 시간이 ${STANDOFF.riskRate}배로 차요. 위험하면 츄르 한 번! ${STANDOFF.treatMs / 1_000}초 동안 고양이가 꼼짝 못 해요.`],
      ['역할 바꾸기', '한 판씩 번갈아 고양이와 집사를 맡아요.'],
    ],
    end: [
      ['집사 승리', `${standoff.seconds}초 안에 ${standoff.targetPetMs / 1_000}초를 쓰다듬으면 이겨요.`],
      ['고양이 승리', `시간을 다 쓰거나 집사 목숨 ${STANDOFF.lives}개를 모두 없애면 이겨요.`],
      ['1승 1패라면', '더 오래 쓰다듬은 집사가 이겨요. 둘 다 다 채웠으면 더 빨리 채운 쪽!'],
    ],
  },
};

// 게임을 고르면 열리는 화면에 한 줄씩 보여줄 짧은 규칙
export const MODE_SUMMARY = {
  classic: [
    '고양이를 길게 눌러요',
    '💢가 뜨면 곧 돌아봐요',
    '돌아보기 전에 손 떼기!',
  ],
  treat: [
    '고양이를 끌어서 옮겨요',
    `츄르 ${TREATS.churu.points}점, 물고기 ${TREATS.fish.points}점`,
    '놓치거나 빨간 걸 먹으면 끝!',
  ],
  water: [
    {
      keyboard: '누르거나 끌어서 움직여요',
      touch: '조이스틱으로 움직여요',
    },
    '물은 사방에서 와요',
    '한 번이라도 맞으면 끝!',
  ],
  'treat-timed': [
    '30초 동안 많이 받기',
    `츄르 ${TREATS.churu.points}점, 물고기 ${TREATS.fish.points}점`,
    '놓쳐도 계속!',
  ],
  'water-timed': [
    '30초 동안 물 피하기',
    '맞으면 2초 동안 점수 멈춤',
    '맞아도 계속!',
  ],
  timed: [
    `${timed.seconds}초 동안 점수 모으기`,
    '들켜도 계속 할 수 있어요',
  ],
  tiger: [
    '고양이만 쓰다듬어요',
    '호랑이에 닿으면 끝!',
  ],
  hearts: [
    `목숨은 ${hearts.lives}개`,
    '들키면 하나씩 줄어요',
  ],
  skytrail: [
    '블록 마을에서 원하는 퀘스트 수락',
    '간식 코인으로 옷, 장난감, 과일 모자 교환',
    '대결방에서 다른 집사와 협업 또는 대결하기',
  ],
  chase: [
    {
      keyboard: '방향키로 따라가요',
      touch: '조이스틱으로 따라가요',
    },
    '모찌에게 닿으면 10점',
    '60초 동안 점수 모으기',
  ],
  [CHASE_VERSUS]: [
    '두 판 동안 고양이와 집사를 한 번씩 맡아요',
    '60초 안에 모찌에게 닿으면 잡아요',
    '둘 다 잡으면 더 빠른 사람이 이겨요',
  ],
  duel: [
    `${duel.seconds}초 동안 쓰다듬어요`,
    '점수가 높으면 이겨요',
  ],
  'treat-versus': [
    '30초 동안 각자 간식 받기',
    `츄르 ${TREATS.churu.points}점, 물고기 ${TREATS.fish.points}점`,
    '점수가 높으면 이겨요',
  ],
  'water-versus': [
    '30초 동안 각자 물 피하기',
    '맞으면 2초 동안 점수 멈춤',
    '점수가 높으면 이겨요',
  ],
  hunt: [
    '한 명이 고양이가 돼요',
    `집사는 ${hunt.seconds}초 버티기`,
  ],
  rescue: [
    '친구가 들키면 발자국',
    '길게 눌러 구해요',
    '구출은 팀에 두 번뿐',
  ],
  standoff: [
    `집사는 ${standoff.targetPetMs / 1_000}초 쓰다듬기`,
    '고양이는 💢로 속이기',
    '역할 바꿔 두 판!',
  ],
};

export const BONUS_NOTE = {
  solo: `아슬아슬 보너스: 1초를 채우고 돌아보기 직전 0.3초 안에 손을 떼면 최대 ${MAX_NEAR_MISS_BONUS}점을 더 받아요.`,
  party: '1초 이상 쓰다듬고 돌아보기 직전 0.3초 안에 손을 떼면 25점을 더 받아요. 1:1 역할 교대전은 제외돼요.',
};
