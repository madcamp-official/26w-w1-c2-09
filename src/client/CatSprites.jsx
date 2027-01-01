import mochiTurnBody from '../assets/mochi-turn-body.webp';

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
