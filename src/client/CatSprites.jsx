import { memo } from 'react';
import mochiTurnBody from '../assets/mochi-turn-body.webp';
import { SiameseRig } from './SiameseRig.jsx';

export function MochiPortrait({ className = '' }) {
  return (
    <span className={`mochi-portrait ${className}`} aria-hidden="true">
      <img src={mochiTurnBody} alt="" draggable="false" />
      <span className="cat-tail cat-tail--turn" />
    </span>
  );
}

export function WalkingSprites({ character, spriteRef, step }) {
  return (
    <span className="cat-walk" ref={spriteRef} data-step={step}>
      {character.id === 'mochi' && <span className="cat-tail cat-tail--walk" />}
      {character.walk.map((asset, frame) => (
        <img key={frame} src={asset} alt="" draggable="false" data-frame={frame} />
      ))}
    </span>
  );
}

// 멈춘 고양이의 자세들. 꼬리는 휘는 모습 24장을 이어 붙인 이미지라 몸과 나눠 그린다.
export const RestingSprites = memo(function RestingSprites({ character, pose, rigMotion }) {
  if (character.rig) return <SiameseRig character={character} pose={pose} motion={rigMotion} />;
  const { loaf, lie, floorTail, rump, rumpTail } = character.rest;
  const poses = { sit: [character.idle], rump: [rump, rumpTail], loaf: [loaf, floorTail], lie: [lie, floorTail] };
  return (
    <span className="cat-rest">
      {Object.entries(poses).map(([name, [body, tail]]) => (
        <span key={name} className={`rest-pose rest-pose--${name} ${pose === name ? 'rest-pose--visible' : ''}`}>
          <img src={body} alt="" draggable="false" />
          {tail && <span className="rest-tail" style={{ backgroundImage: `url(${tail})` }} />}
        </span>
      ))}
    </span>
  );
});
