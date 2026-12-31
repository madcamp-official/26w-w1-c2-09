import livingRoom from '../assets/living-room.webp';
import whiteBedroom from '../assets/white-bedroom.webp';

export const backgrounds = [
  { id: 'living-room', name: '거실', image: livingRoom },
  { id: 'white-bedroom', name: '하얀 침실', image: whiteBedroom, bright: true },
];

const STORAGE_KEY = 'sseudam-background';
export const findBackground = (id) => backgrounds.find((item) => item.id === id) ?? backgrounds[0];

// 저장소를 쓸 수 없는 브라우저에서는 이번 접속 동안만 선택을 유지한다.
export function loadBackground() {
  try { return findBackground(localStorage.getItem(STORAGE_KEY)).id; } catch { return backgrounds[0].id; }
}

export function saveBackground(id) {
  try { localStorage.setItem(STORAGE_KEY, id); } catch { /* 저장하지 못해도 게임은 계속한다. */ }
}
