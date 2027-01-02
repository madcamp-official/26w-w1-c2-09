import mochi from '../assets/village/mochi.webp';
import siamese from '../assets/village/siamese.webp';
import gray from '../assets/village/gray.webp';
import ragdoll from '../assets/village/ragdoll.webp';
import calico from '../assets/village/calico.webp';
import american from '../assets/village/american.webp';
import white from '../assets/village/white.webp';
import fold from '../assets/village/fold.webp';
import mochiTurn from '../assets/village/turn/mochi.webp';
import siameseTurn from '../assets/village/turn/siamese.webp';
import grayTurn from '../assets/village/turn/gray.webp';
import ragdollTurn from '../assets/village/turn/ragdoll.webp';
import calicoTurn from '../assets/village/turn/calico.webp';
import americanTurn from '../assets/village/turn/american.webp';
import whiteTurn from '../assets/village/turn/white.webp';
import foldTurn from '../assets/village/turn/fold.webp';

// 마을에서 고르는 고양이. 그림은 마을의 3D 모델을 그대로 찍은 것이다.
// turn은 한 바퀴를 10도씩 36장으로 모은 그림으로, 시작 화면에서 고양이를 돌려 볼 때 쓴다.
// 순서는 Unity SkytrailCatArt.Looks와 같아야 하고, 이 순서가 서버와 주고받는 breed 번호다.
export const parkCats = [
  { id: 'mochi', breed: '치즈냥이', image: mochi, turn: mochiTurn },
  { id: 'siamese', breed: '샴', image: siamese, turn: siameseTurn },
  { id: 'gray', breed: '회색냥이', image: gray, turn: grayTurn },
  { id: 'ragdoll', breed: '랙돌', image: ragdoll, turn: ragdollTurn },
  { id: 'calico', breed: '삼색냥이', image: calico, turn: calicoTurn },
  { id: 'american', breed: '고등어냥이', image: american, turn: americanTurn },
  { id: 'white', breed: '흰색냥이', image: white, turn: whiteTurn },
  { id: 'fold', breed: '스코티시 폴드', image: fold, turn: foldTurn },
];

// 없어진 페르시안을 골라 둔 사람은 그 자리에 들어온 삼색냥이로 이어 준다.
export const findParkCat = (id) => parkCats.find((cat) => cat.id === (id === 'persian' ? 'calico' : id)) ?? parkCats[0];
