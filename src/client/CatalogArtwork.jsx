import arena from '../assets/catalog/backgrounds/arena.webp';
import cafe from '../assets/catalog/backgrounds/cafe.webp';
import garden from '../assets/catalog/backgrounds/garden.webp';
import moonroom from '../assets/catalog/backgrounds/moonroom.webp';
import stage from '../assets/catalog/backgrounds/stage.webp';
import sunroom from '../assets/catalog/backgrounds/sunroom.webp';
import track from '../assets/catalog/backgrounds/track.webp';
import woods from '../assets/catalog/backgrounds/woods.webp';
import hand from '../assets/hand-back.webp';
import churu from '../assets/churu-packet.webp';
import tiger from '../assets/tiger-walk-1.webp';
import { findCharacter } from './characters.js';

const props = import.meta.glob('../assets/catalog/props/*.webp', { eager: true, import: 'default', query: '?url' });
const mochi = findCharacter('mochi');
const siamese = findCharacter('siamese');
const gray = findCharacter('gray');

function sprite(src, x, y, width, { angle = 0, flip = false, tint } = {}) {
  return { src, x, y, width, angle, flip, tint };
}

function prop(name, x, y, width, pose) {
  return sprite(props[`../assets/catalog/props/${name}.webp`], x, y, width, pose);
}

const covers = {
  classic: {
    color: '#dcaa71',
    scene: sunroom,
    sprites: [
      prop('paw', 22, 29, 24, { angle: -21 }),
      sprite(mochi.idle, 49, 51, 71),
      sprite(hand, 74, 45, 45, { angle: -48, flip: true }),
    ],
  },
  treat: {
    color: '#eaa67a',
    scene: cafe,
    sprites: [
      prop('fish', 82, 30, 28, { angle: 12 }),
      prop('sparkles', 19, 48, 22),
      sprite(mochi.turn, 54, 57, 68),
      sprite(churu, 31, 28, 7, { angle: -29 }),
    ],
  },
  timed: {
    color: '#78b5b0',
    scene: track,
    sprites: [
      sprite(gray.walk[0], 64, 52, 67, { flip: true }),
      prop('stopwatch', 21, 35, 32, { angle: -13 }),
      prop('sparkles', 84, 26, 16),
    ],
  },
  tiger: {
    color: '#da925e',
    scene: woods,
    sprites: [
      prop('tiger', 18, 22, 24, { angle: -9 }),
      sprite(tiger, 61, 49, 75, { flip: true }),
      sprite(siamese.turn, 21, 68, 40),
    ],
  },
  bluff: {
    color: '#b49bcf',
    scene: stage,
    sprites: [
      prop('paw', 19, 25, 22, { angle: -17 }),
      sprite(siamese.turn, 47, 59, 56),
      prop('question', 77, 32, 37, { angle: 13 }),
      prop('question', 23, 53, 17, { angle: -14, tint: 'saturate(.55)' }),
    ],
  },
  hearts: {
    color: '#e799a0',
    scene: garden,
    sprites: [
      sprite(gray.idle, 53, 60, 56),
      prop('heart', 24, 37, 21, { angle: -22 }),
      prop('heart', 39, 23, 27, { angle: 7 }),
      prop('heart', 70, 23, 19, { angle: 20 }),
    ],
  },
  combo: {
    color: '#efb56e',
    scene: arena,
    sprites: [
      sprite(mochi.warning, 50, 49, 72),
      sprite(hand, 79, 59, 35, { angle: -53, flip: true }),
      prop('lightning', 26, 29, 35, { angle: -12 }),
      prop('sparkles', 72, 27, 22),
    ],
  },
  lullaby: {
    color: '#9b9fc7',
    scene: moonroom,
    sprites: [
      prop('sparkles', 25, 32, 24, { angle: -13 }),
      prop('moon', 74, 27, 32, { angle: 5 }),
      sprite(mochi.petting, 49, 40, 81),
    ],
  },
  sprint: {
    color: '#9abc79',
    scene: track,
    sprites: [
      prop('flag', 75, 29, 40, { angle: 6 }),
      prop('paw', 21, 35, 19, { angle: -30 }),
      sprite(siamese.walk[0], 48, 49, 72),
    ],
  },
  chase: {
    color: '#dcaa71',
    scene: sunroom,
    sprites: [sprite(mochi.walk[0], 54, 50, 72)],
  },
  duel: {
    color: '#cba9ca',
    accent: '#e9ab91',
    scene: arena,
    sprites: [
      sprite(mochi.turn, 26, 58, 59),
      sprite(gray.turn, 74, 57, 46, { flip: true }),
      prop('trophy', 50, 31, 34),
    ],
  },
  relay: {
    color: '#8bbdab',
    scene: track,
    sprites: [
      prop('paw', 51, 32, 27, { angle: -29 }),
      sprite(siamese.walk[0], 29, 66, 47),
      sprite(gray.walk[1], 72, 56, 48),
      prop('cat', 18, 24, 23, { angle: -9 }),
    ],
  },
  shared: {
    color: '#a5bae0',
    scene: sunroom,
    sprites: [
      sprite(gray.idle, 43, 56, 58),
      sprite(hand, 66, 50, 38, { angle: -41, flip: true }),
      prop('handshake', 80, 24, 29, { angle: 9 }),
    ],
  },
  hunt: {
    color: '#cdb28b',
    accent: '#a0c3a5',
    scene: woods,
    sprites: [
      sprite(mochi.turn, 50, 47, 75),
      sprite(hand, 22, 66, 39, { angle: 15, tint: 'hue-rotate(155deg) saturate(.85)' }),
      sprite(hand, 82, 59, 37, { angle: -48, flip: true, tint: 'hue-rotate(311deg) saturate(1.2)' }),
      prop('paw', 77, 27, 21, { angle: 27 }),
    ],
  },
  rescue: {
    color: '#9fc4a1',
    scene: garden,
    sprites: [
      sprite(gray.turn, 57, 57, 58),
      prop('paw', 21, 31, 21, { angle: -16 }),
      prop('bandage', 24, 66, 35, { angle: 8 }),
      prop('sparkles', 82, 27, 18),
    ],
  },
  audience: {
    color: '#d6a3ba',
    scene: stage,
    sprites: [
      sprite(gray.idle, 24, 47, 42),
      sprite(siamese.turn, 78, 48, 42),
      prop('ballot', 52, 32, 37, { angle: -4 }),
      sprite(mochi.turn, 48, 67, 53),
    ],
  },
  standoff: {
    color: '#b9ace2',
    accent: '#e5c581',
    scene: arena,
    sprites: [
      sprite(siamese.turn, 26, 58, 45),
      sprite(mochi.idle, 77, 52, 60, { flip: true }),
      prop('repeat', 52, 25, 29, { angle: -11 }),
    ],
  },
};

export function CatalogArtwork({ modeId }) {
  const { color, accent = color, scene, sprites } = covers[modeId === 'chase-versus' ? 'chase' : modeId] ?? covers.classic;
  return (
    <span className="catalog-artwork" aria-hidden="true" style={{ '--cover-color': color, '--cover-accent': accent }}>
      <img className="catalog-artwork-backdrop" src={scene} alt="" draggable="false" loading="lazy" />
      {sprites.map(({ src, x, y, width, angle, flip, tint }) => {
        const pose = {
          left: `${x}%`, top: `${y}%`, width: `${width}%`,
          rotate: `${angle}deg`, scale: flip ? '-1 1' : '1 1', '--sprite-tint': tint,
        };
        // 걷는 모찌는 꼬리 그림이 따로 있어 함께 그린다.
        return src === mochi.walk[0] ? (
          <span key={`${src}-${x}`} className="catalog-artwork-sprite catalog-artwork-sprite--walk" style={pose}>
            <span className="cat-tail cat-tail--walk" />
            <img src={src} alt="" draggable="false" loading="lazy" />
          </span>
        ) : (
          <img key={`${src}-${x}`} className="catalog-artwork-sprite" src={src} alt="" draggable="false" loading="lazy" style={pose} />
        );
      })}
    </span>
  );
}
