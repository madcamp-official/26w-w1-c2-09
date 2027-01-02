import mochi from '../assets/village/mochi.webp';
import siamese from '../assets/village/siamese.webp';
import gray from '../assets/village/gray.webp';
import ragdoll from '../assets/village/ragdoll.webp';
import persian from '../assets/village/persian.webp';
import american from '../assets/village/american.webp';
import white from '../assets/village/white.webp';
import fold from '../assets/village/fold.webp';

// 마을에서 고르는 고양이. 그림은 마을의 3D 모델을 그대로 찍은 것이다.
// 순서는 Unity SkytrailCatArt.Looks와 같아야 하고, 이 순서가 서버와 주고받는 breed 번호다.
export const parkCats = [
  { id: 'mochi', breed: '코리안 숏헤어', image: mochi },
  { id: 'siamese', breed: '샴', image: siamese },
  { id: 'gray', breed: '러시안 블루', image: gray },
  { id: 'ragdoll', breed: '랙돌', image: ragdoll },
  { id: 'persian', breed: '페르시안', image: persian },
  { id: 'american', breed: '아메리칸 숏헤어', image: american },
  { id: 'white', breed: '터키시 앙고라', image: white },
  { id: 'fold', breed: '스코티시 폴드', image: fold },
];

export const findParkCat = (id) => parkCats.find((cat) => cat.id === id) ?? parkCats[0];
