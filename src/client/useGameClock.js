import { useLayoutEffect, useState } from 'react';

export function useGameClock(paused) {
  const [clock] = useState(() => ({
    pausedAt: null,
    pausedMs: 0,
    now(realTime = performance.now()) {
      return (this.pausedAt ?? realTime) - this.pausedMs;
    },
  }));

  useLayoutEffect(() => {
    if (paused) clock.pausedAt = performance.now();
    else if (clock.pausedAt !== null) {
      clock.pausedMs += performance.now() - clock.pausedAt;
      clock.pausedAt = null;
    }
  }, [clock, paused]);

  return clock;
}
