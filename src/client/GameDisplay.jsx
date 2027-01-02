import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import './game-display.css';

export function requestGameFullscreen() {
  return document.documentElement.requestFullscreen?.().catch(() => {}) ?? Promise.resolve();
}

export function exitGameFullscreen() {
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
      exitGameFullscreen();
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
