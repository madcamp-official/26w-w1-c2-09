import { useEffect, useRef } from 'react';

const buildRoot = `${import.meta.env.BASE_URL}mochi-chase/`;

// 마을 퀘스트로 하는 모찌 술래잡기. 거실 술래잡기 60초 라운드를 띄우고, 끝나면 점수를 받아 퀘스트를 마친다.
export function ChaseQuestGame({ paused, onFinish }) {
  const frame = useRef(null);
  const finished = useRef(false);

  useEffect(() => {
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type !== 'chase-quest-result' || finished.current) return;
      const score = Number(event.data.score);
      if (!Number.isSafeInteger(score) || score < 0) return;
      finished.current = true;
      onFinish({ score, stage: 1 });
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [onFinish]);

  useEffect(() => {
    frame.current?.contentWindow?.postMessage({ type: 'mini-game-pause', paused }, window.location.origin);
    if (!paused) frame.current?.focus({ preventScroll: true });
  }, [paused]);

  function loaded() {
    frame.current?.contentWindow?.postMessage({ type: 'mini-game-pause', paused }, window.location.origin);
    frame.current?.focus({ preventScroll: true });
  }

  return (
    <div className="chase-quest-frame">
      <iframe ref={frame} className="chase-unity" src={`${buildRoot}index.html?quest=chase`} title="모찌 술래잡기 퀘스트"
        onLoad={loaded} />
    </div>
  );
}
