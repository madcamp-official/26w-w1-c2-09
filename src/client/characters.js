import idle from '../assets/mochi-idle.webp';
import petting from '../assets/mochi-petting.webp';
import warning from '../assets/mochi-warning.webp';
import turn from '../assets/mochi-turn.webp';
import walk1 from '../assets/mochi-walk-1.webp';
import walk2 from '../assets/mochi-walk-2.webp';
import walk3 from '../assets/mochi-walk-3.webp';
import walk4 from '../assets/mochi-walk-4.webp';
import siameseIdle from '../assets/siamese-idle.webp';
import siameseTurn from '../assets/siamese-turn.webp';
import siameseWalk1 from '../assets/siamese-walk-1.webp';
import siameseWalk2 from '../assets/siamese-walk-2.webp';
import grayIdle from '../assets/gray-idle.webp';
import grayTurn from '../assets/gray-turn.webp';
import grayWalk1 from '../assets/gray-walk-1.webp';
import grayWalk2 from '../assets/gray-walk-2.webp';

export const characters = [
  { id: 'mochi', name: '모찌', breed: '치즈태비', idle, petting, warning, turn, walk: [walk1, walk2, walk3, walk4] },
  { id: 'siamese', name: '샴', breed: '샴고양이', idle: siameseIdle, petting: siameseIdle, warning: siameseTurn, turn: siameseTurn,
    walk: [siameseWalk1, siameseWalk2, siameseWalk1, siameseWalk2] },
  { id: 'gray', name: '회색 고양이', breed: '러시안 블루', idle: grayIdle, petting: grayIdle, warning: grayTurn, turn: grayTurn,
    walk: [grayWalk1, grayWalk2, grayWalk1, grayWalk2] },
];

export const findCharacter = (id) => characters.find((character) => character.id === id) ?? characters[0];
export const mochiPortrait = turn;
