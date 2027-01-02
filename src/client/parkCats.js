import mochi from '../assets/village/mochi.webp';
import siamese from '../assets/village/siamese.webp';
import gray from '../assets/village/gray.webp';
import ragdoll from '../assets/village/ragdoll.webp';
import bobtail from '../assets/village/bobtail.webp';
import american from '../assets/village/american.webp';
import white from '../assets/village/white.webp';
import fold from '../assets/village/fold.webp';

// 마을에서 고르는 고양이. 그림은 마을의 3D 모델을 그대로 찍은 것이다.
// 순서는 Unity SkytrailCatArt.Looks와 같아야 하고, 이 순서가 서버와 주고받는 breed 번호다.
export const parkCats = [
  { id: 'mochi', breed: '치즈냥이', image: mochi },
  { id: 'siamese', breed: '샴', image: siamese },
  { id: 'gray', breed: '회색냥이', image: gray },
  { id: 'ragdoll', breed: '랙돌', image: ragdoll },
  { id: 'bobtail', breed: '삼색냥이', image: bobtail },
  { id: 'american', breed: '고등어냥이', image: american },
  { id: 'white', breed: '흰색냥이', image: white },
  { id: 'fold', breed: '스코티시 폴드', image: fold },
];

// 없어진 페르시안을 골라 둔 사람은 그 자리에 들어온 삼색냥이로 이어 준다.
export const findParkCat = (id) => parkCats.find((cat) => cat.id === (id === 'persian' ? 'bobtail' : id)) ?? parkCats[0];
