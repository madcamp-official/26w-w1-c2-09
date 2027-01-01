import { useEffect, useRef, useState } from 'react';
import './chase.css';

const buildRoot = `${import.meta.env.BASE_URL}mochi-chase/`;

export function MochiChase({ onLobby, onHelp }) {
  const [status, setStatus] = useState('loading');
  const unityFrame = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadBuild() {
      try {
        const response = await fetch(`${buildRoot}build.json`, { signal: controller.signal, cache: 'no-store' });
        const available = response.ok && (await response.json()).entry === 'index.html';
        if (!controller.signal.aborted) setStatus(available ? 'ready' : 'missing');
      } catch {
        if (!controller.signal.aborted) setStatus('missing');
      }
    }
    loadBuild();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (status === 'ready' && document.hasFocus()) unityFrame.current?.focus({ preventScroll: true });
  }, [status]);

  return (
    <section className="mochi-chase" aria-labelledby="chase-title">
      <header className="chase-heading">
        <h1 id="chase-title">모찌 술래잡기</h1>
        <div className="catalog-actions">
          <button type="button" className="button" onClick={onHelp}>게임 방법</button>
          <button type="button" className="button" onClick={onLobby}>게임 목록</button>
        </div>
      </header>
      {status === 'ready' ? (
        <>
          <p id="chase-controls">방향키로 이동 · 트랙패드 두 손가락 또는 우클릭 드래그로 시점 회전 · Space를 길게 눌러 쓰다듬기 · Esc로 일시정지</p>
          <iframe ref={unityFrame} className="chase-unity" src={`${buildRoot}index.html`}
            title="모찌 술래잡기 게임" aria-describedby="chase-controls" />
        </>
      ) : (
        <p role="status">{status === 'loading' ? '모찌 술래잡기 불러오는 중…' : '모찌 술래잡기를 실행하려면 Unity Web 빌드가 필요해요.'}</p>
      )}
    </section>
  );
}
