import { useEffect, useRef } from 'react';
import { PARK_TALK } from '../game/parkTalk.js';
import './skytrail-talk.css';

// 1은 10~15의 첫 자리일 수 있어 다음 숫자를 잠깐 기다린다.
const SECOND_DIGIT_MS = 600;

// 골라서 누르면 마을에 있는 모두에게 내 고양이 말풍선으로 보인다.
export function SkytrailTalk({ onSay, onClose }) {
  const panel = useRef(null);
  const phrases = Object.entries(PARK_TALK);
  const waiting = useRef(0);
  useEffect(() => {
    panel.current.querySelector('button').focus();
    return () => clearTimeout(waiting.current);
  }, []);

  function pick(number) {
    clearTimeout(waiting.current);
    waiting.current = 0;
    onSay(phrases[number - 1][0]);
  }

  function keydown(event) {
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' || event.code === 'KeyT') {
      event.preventDefault();
      onClose();
      return;
    }
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(event.code)?.[1];
    if (!digit) return;
    event.preventDefault();
    if (event.repeat) return;
    const number = Number(waiting.current ? `1${digit}` : digit);
    if (number === 1) waiting.current = setTimeout(pick, SECOND_DIGIT_MS, 1);
    else if (number >= 1 && number <= phrases.length) pick(number);
  }

  return (
    <div className="skytrail-talk" ref={panel} role="group" aria-label="보낼 말 고르기" onKeyDown={keydown}>
      {phrases.map(([id, text], index) => (
        <button key={id} type="button" onClick={() => onSay(id)}>
          <kbd aria-hidden="true">{index + 1}</kbd>{text}
        </button>
      ))}
    </div>
  );
}
