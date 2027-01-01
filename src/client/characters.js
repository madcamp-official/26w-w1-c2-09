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
import mochiLoaf from '../assets/poses/mochi-loaf.webp';
import mochiLie from '../assets/poses/mochi-lie.webp';
import mochiFloorTail from '../assets/poses/mochi-floor-tail.webp';
import mochiRump from '../assets/poses/mochi-rump.webp';
import mochiRumpTail from '../assets/poses/mochi-rump-tail.webp';
import siameseLoaf from '../assets/poses/siamese-loaf.webp';
import siameseLie from '../assets/poses/siamese-lie.webp';
import siameseFloorTail from '../assets/poses/siamese-floor-tail.webp';
import siameseRump from '../assets/poses/siamese-rump.webp';
import siameseRumpTail from '../assets/poses/siamese-rump-tail.webp';
import grayLoaf from '../assets/poses/gray-loaf.webp';
import grayLie from '../assets/poses/gray-lie.webp';
import grayFloorTail from '../assets/poses/gray-floor-tail.webp';
import grayRump from '../assets/poses/gray-rump.webp';
import grayRumpTail from '../assets/poses/gray-rump-tail.webp';

export const characters = [
  { id: 'mochi', name: '모찌', breed: '치즈태비', idle, petting, warning, turn, walk: [walk1, walk2, walk3, walk4],
    rest: { loaf: mochiLoaf, lie: mochiLie, floorTail: mochiFloorTail, rump: mochiRump, rumpTail: mochiRumpTail } },
  { id: 'siamese', name: '샴', breed: '샴고양이', idle: siameseIdle, petting: siameseIdle, warning: siameseTurn, turn: siameseTurn,
    walk: [siameseWalk1, siameseWalk2, siameseWalk1, siameseWalk2],
    rest: { loaf: siameseLoaf, lie: siameseLie, floorTail: siameseFloorTail, rump: siameseRump, rumpTail: siameseRumpTail } },
  { id: 'gray', name: '회색 고양이', breed: '러시안 블루', idle: grayIdle, petting: grayIdle, warning: grayTurn, turn: grayTurn,
    walk: [grayWalk1, grayWalk2, grayWalk1, grayWalk2],
    rest: { loaf: grayLoaf, lie: grayLie, floorTail: grayFloorTail, rump: grayRump, rumpTail: grayRumpTail } },
];

export const findCharacter = (id) => characters.find((character) => character.id === id) ?? characters[0];
