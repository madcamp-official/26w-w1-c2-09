import { useEffect, useRef } from 'react';
import { PARK_TALK } from '../game/parkTalk.js';
import './skytrail-talk.css';

// 골라서 누르면 마을에 있는 모두에게 내 고양이 말풍선으로 보인다.
export function SkytrailTalk({ onSay, onClose }) {
  const panel = useRef(null);
  const phrases = Object.entries(PARK_TALK);
  useEffect(() => { panel.current.querySelector('button').focus(); }, []);

  function keydown(event) {
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' || event.code === 'KeyT') {
      event.preventDefault();
      onClose();
      return;
    }
    const picked = /^Digit[1-9]$/.test(event.code) && phrases[Number(event.code.slice(5)) - 1];
    if (!picked) return;
    event.preventDefault();
    onSay(picked[0]);
  }

  return (
    <div className="skytrail-talk" ref={panel} role="group" aria-label="보낼 말 고르기" onKeyDown={keydown}>
      {phrases.map(([id, text], index) => (
        <button key={id} type="button" onClick={() => onSay(id)}>
          {index < 9 && <kbd aria-hidden="true">{index + 1}</kbd>}{text}
        </button>
      ))}
    </div>
  );
}
