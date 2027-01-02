import { createContext, useContext } from 'react';
import { findCharacter } from './characters.js';

// 지금 플레이하는 마을 고양이(parkCats 항목). 미니게임에 나오는 고양이를 이 고양이로 그린다.
export const PlayerCatContext = createContext(null);
export const usePlayerCat = () => useContext(PlayerCatContext);

// 걷기·돌아보기 그림이 필요한 게임(간식 배달, 물 피하기, 쓰다듬기, 술래잡기)은 그 그림이 있는 고양이만 바꿔 쓴다.
const ANIMATED = ['mochi', 'siamese', 'gray'];
export const gameCharacter = (playerCat, fallbackId) =>
  findCharacter(playerCat && ANIMATED.includes(playerCat.id) ? playerCat.id : fallbackId);
