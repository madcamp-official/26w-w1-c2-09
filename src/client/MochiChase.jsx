import { useEffect, useEffectEvent, useRef, useState } from 'react';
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
          <p id="chase-controls">
            <span className="chase-keyboard-hint">방향키로 이동 · Shift로 달리기 · 트랙패드 두 손가락 또는 우클릭 드래그로 시점 회전 · Space를 길게 눌러 쓰다듬기 · Esc로 일시정지</span>
            <span className="chase-touch-hint">조이스틱으로 이동하고, 모찌가 쉴 때 가까이에서 쓰다듬기 버튼을 길게 눌러요.</span>
          </p>
          <div className="chase-frame">
            <iframe ref={unityFrame} className="chase-unity" src={`${buildRoot}index.html`}
              title="모찌 술래잡기 게임" aria-describedby="chase-controls" />
          </div>
        </>
      ) : (
        <p role="status">{status === 'loading' ? '모찌 술래잡기 불러오는 중…' : '모찌 술래잡기를 실행하려면 Unity Web 빌드가 필요해요.'}</p>
      )}
    </section>
  );
}

export function PartyChaseArena({ room, me, connected, command, sendInput }) {
  const unityFrame = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const cat = room.players.find(({ id }) => id === me)?.role === 'cat';
  const opponent = room.players.find(({ id }) => id !== me);
  const active = connected && room.phase === 'playing';
  const receiveInput = useEffectEvent((data) => {
    if (!active || !Number.isFinite(data.x) || !Number.isFinite(data.z)
      || typeof data.down !== 'boolean' || typeof data.sprint !== 'boolean') return;
    sendInput({ x: data.x, z: data.z, sprint: data.sprint }, data.down);
  });
  const markReady = useEffectEvent(() => command('chase-ready'));

  useEffect(() => {
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== unityFrame.current?.contentWindow) return;
      if (event.data?.type === 'mochi-chase-ready') setLoaded(true);
      if (event.data?.type === 'mochi-chase-error') setFailed(true);
      if (event.data?.type === 'mochi-chase-input') receiveInput(event.data);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);

  const waitingForReady = loaded && connected && room.phase === 'loading' && !room.chase.ready;
  useEffect(() => {
    if (!waitingForReady) return;
    markReady();
    const retry = setInterval(() => markReady(), 1_000);
    return () => clearInterval(retry);
  }, [waitingForReady]);

  useEffect(() => {
    if (loaded && document.hasFocus()) unityFrame.current?.focus({ preventScroll: true });
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    const { sitter, cat, reachable } = room.chase;
    unityFrame.current?.contentWindow?.postMessage({
      type: 'mochi-chase-state', sitter, cat, reachable, active,
      remainingMs: room.remainingMs, countdownMs: room.startedInMs,
    }, window.location.origin);
  }, [room, loaded, active]);

  return (
    <section className="mochi-chase" aria-label="모찌 술래잡기 경기장">
      <p id="chase-party-controls">
        <strong>{room.chaseMatch.heat}/2라운드 · 내 역할 {cat ? '고양이' : '집사'}</strong>
        <span className="chase-keyboard-hint"> · 방향키로 이동 · Shift로 달리기 · 우클릭 드래그 또는 트랙패드 두 손가락으로 시점 회전
          {!cat && ' · 가까이에서 멈추고 Space로 잡기'}</span>
        <span className="chase-touch-hint"> · 조이스틱으로 이동{!cat && ' · 가까이에서 멈추고 잡기 버튼 누르기'}</span>
      </p>
      {failed ? <p role="alert">Unity 게임을 불러오지 못했어요.</p>
        : room.phase === 'loading' && <p role="status">{loaded ? '두 사람의 게임 화면이 준비되면 시작해요.' : '게임 화면을 불러오는 중…'}</p>}
      {!opponent?.connected && <p role="status">상대방의 재접속을 기다리고 있어요.</p>}
      <div className="chase-frame">
        <iframe ref={unityFrame} className="chase-unity" src={`${buildRoot}index.html?party=${cat ? 'cat' : 'sitter'}`}
          title="3D 모찌 술래잡기 경기장" aria-describedby="chase-party-controls" />
      </div>
    </section>
  );
}
