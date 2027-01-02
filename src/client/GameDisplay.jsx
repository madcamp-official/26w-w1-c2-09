import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import './game-display.css';

export function requestGameFullscreen() {
  return document.documentElement.requestFullscreen?.().catch(() => {}) ?? Promise.resolve();
}

// 시작 화면도 전체화면으로 보이는 경우에는 게임에서 나가거나 시작에 실패해도 전체화면을 그대로 둔다.
let stayFullscreen = false;
export function keepFullscreenOutsideGames(keep) {
  stayFullscreen = keep;
}

// leaving은 게임 화면을 떠나는 경우다. Esc나 축소 버튼으로 줄이는 경우는 언제나 빠져나온다.
export function exitGameFullscreen(leaving = false) {
  if (leaving && stayFullscreen) return;
  if (document.fullscreenElement === document.documentElement) void document.exitFullscreen().catch(() => {});
}

export function useGameDisplay(active, onPause, onResume) {
  const [paused, setPaused] = useState(false);
  const root = useRef(null);

  function pause() {
    if (paused) return;
    setPaused(true);
    onPause?.();
    exitGameFullscreen();
  }

  function resume() {
    void requestGameFullscreen();
    setPaused(false);
    onResume?.();
  }

  const pauseFromEvent = useEffectEvent(pause);
  const pausedNow = useRef(paused);
  pausedNow.current = paused;

  // 게임은 반드시 전체화면으로 한다. 시작할 때 전체화면 요청이 거절되거나 빠져나오지 못한 채 시작하면,
  // 다음에 누르거나 키를 칠 때(게임 화면 iframe 안 포함) 다시 요청한다. Esc로 축소한 동안에는 두지 않는다.
  useEffect(() => {
    if (!active) return;
    const listening = new WeakSet();
    function ensure(event) {
      if (pausedNow.current || document.fullscreenElement || event.key === 'Escape') return;
      void requestGameFullscreen();
    }
    function listen(target) {
      if (!target || listening.has(target)) return;
      listening.add(target);
      target.addEventListener('pointerdown', ensure, true);
      target.addEventListener('keydown', ensure, true);
    }
    function listenFrames() {
      for (const frame of root.current?.querySelectorAll('iframe') ?? []) {
        try { listen(frame.contentWindow); } catch { /* 다른 출처의 화면은 들을 수 없다. */ }
      }
    }
    listen(window);
    listenFrames();
    if (!document.fullscreenElement && !pausedNow.current) void requestGameFullscreen();
    const timer = setInterval(listenFrames, 1000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', ensure, true);
      window.removeEventListener('keydown', ensure, true);
      for (const frame of root.current?.querySelectorAll('iframe') ?? []) {
        try {
          frame.contentWindow?.removeEventListener('pointerdown', ensure, true);
          frame.contentWindow?.removeEventListener('keydown', ensure, true);
        } catch { /* 이미 닫힌 화면 */ }
      }
    };
  }, [active]);

  useEffect(() => {
    if (!active) {
      setPaused(false);
      return;
    }
    let nativeFullscreen = document.fullscreenElement === document.documentElement;
    function fullscreenChanged() {
      const fullscreen = document.fullscreenElement === document.documentElement;
      if (nativeFullscreen && !fullscreen) pauseFromEvent();
      nativeFullscreen = fullscreen;
    }
    function keydown(event) {
      if (event.key !== 'Escape' || event.repeat) return;
      pauseFromEvent();
    }
    function message(event) {
      if (event.origin !== window.location.origin || event.data?.type !== 'mini-game-escape') return;
      const frames = root.current?.querySelectorAll('iframe');
      if (frames && Array.from(frames).some((frame) => !frame.closest('[inert]') && frame.contentWindow === event.source)) {
        pauseFromEvent();
      }
    }
    document.addEventListener('fullscreenchange', fullscreenChanged);
    window.addEventListener('keydown', keydown);
    window.addEventListener('message', message);
    return () => {
      document.removeEventListener('fullscreenchange', fullscreenChanged);
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('message', message);
      exitGameFullscreen(true);
    };
  }, [active]);

  return { root, paused, pause, resume };
}

export function GameDisplay({ display, controls = true, pausedActions, dialog, children }) {
  return (
    <div ref={display.root} className={`game-display${display.paused ? ' game-display--paused' : ' game-display--expanded'}`}>
      {display.paused ? (
        <div className="game-display-pause">
          <strong role="status">일시정지</strong>
          <button type="button" className="button button-primary" onClick={display.resume} autoFocus>
            <Maximize size={16} aria-hidden="true" /> 계속하기
          </button>
          {pausedActions}
        </div>
      ) : controls && (
        <div className="game-display-tools">
          <button type="button" className="game-display-icon" onClick={display.pause}
            aria-label="일시정지 및 화면 축소" title="일시정지 및 화면 축소 (Esc)">
            <Minimize size={18} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="game-display-content" inert={display.paused}>{children}</div>
      {dialog}
    </div>
  );
}

export function useRoomPauseCommands(room, me, command) {
  const pending = useRef(Promise.resolve());
  return function setRoomPaused(paused) {
    if (!room || ['waiting', 'finished'].includes(room.phase)) return;
    if (room.paused && room.pausedBy !== me) return;
    pending.current = pending.current.then(() => command(paused ? 'pause' : 'resume', { roundId: room.roundId }));
  };
}

export function RoomPauseNotice({ room, me, connected, onResume }) {
  if (!room.paused) return null;
  return (
    <div className="game-display-pause">
      <strong role="status">대결 일시정지</strong>
      {room.pausedBy === me && <button type="button" className="button button-primary" disabled={!connected} onClick={onResume}>대결 계속하기</button>}
    </div>
  );
}
