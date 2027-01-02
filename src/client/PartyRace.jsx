import { useEffect, useMemo, useRef, useState } from 'react';
import { findPartyMode, findSoloMode } from '../game/modes.js';
import { seededRandom } from '../game/partyRace.js';
import { ChuruCatch } from './ChuruCatch.jsx';
import { ControlHint } from './GuideSheet.jsx';
import { ArcadeGame } from './ArcadeGame.jsx';
import { WaterDodge } from './WaterDodge.jsx';
import { findBackground } from './backgrounds.js';
import { gameCharacter, usePlayerCat } from './playerCat.js';
import './party-race.css';

const SEND_MS = 200;
const games = { treat: ChuruCatch, water: WaterDodge };

// 같은 게임을 각자 화면에서 하고 점수만 주고받는다.
export function PartyRaceArena({ room, me, sendInput, connected }) {
  const playerCat = usePlayerCat();
  const mine = room.players.find(({ id }) => id === me);
  const rival = room.players.find(({ id }) => id !== me);
  const { seed } = room.race;
  const mode = useMemo(() => ({ ...findSoloMode(findPartyMode(room.mode).race), random: seededRandom(seed), seed, countdown: 0 }), [room.mode, seed]);
  const Game = mode.arcade ? ArcadeGame : games[mode.group];
  const score = useRef(0);
  const [shown, setShown] = useState(0);
  const [finished, setFinished] = useState(mine.done);
  const countdown = room.phase === 'countdown';
  const playing = connected && !room.paused && room.phase === 'playing';
  const send = useRef(sendInput);
  send.current = sendInput;

  // 한 번 놓쳐도 다음에 다시 전해지도록 서버가 끝났다고 할 때까지 계속 보낸다.
  const settled = mine.done;
  useEffect(() => {
    if (!playing || settled) return;
    const report = () => send.current({ score: score.current }, finished);
    report();
    const timer = setInterval(report, SEND_MS);
    return () => clearInterval(timer);
  }, [playing, settled, finished]);

  const myScore = mode.arcade ? (mine.done ? mine.score : shown) : Math.max(shown, mine.score);
  const lead = myScore - rival.score;
  const share = myScore + rival.score === 0 ? 50 : 100 * myScore / (myScore + rival.score);
  return (
    <div className="party-round party-race">
      <div className="race-board" aria-label="실시간 점수">
        <p className="race-side"><span>나</span><b>{myScore}</b></p>
        <p className="race-lead" role="status">{rival.done && !finished ? '상대가 먼저 끝냈어요'
          : lead === 0 ? '동점' : lead > 0 ? '이기는 중!' : '지는 중!'}</p>
        <p className="race-side race-side--rival"><span>{rival.connected ? rival.name : '연결 끊김'}</span><b>{rival.score}</b></p>
        <span className="race-bar" aria-hidden="true"><i style={{ width: `${share}%` }} /></span>
      </div>
      <Game mode={mode} character={gameCharacter(playerCat, mode.cat)} background={findBackground(room.background)}
        paused={countdown || room.paused || finished}
        onScore={(next) => { score.current = next; setShown(next); }}
        onFinish={(result) => { score.current = result.score; setShown(result.score); setFinished(true); }}>
        {countdown && <div className="party-countdown"><span aria-live="polite">{Math.max(1, Math.ceil(room.startedInMs / 1_000))}</span><ControlHint modeId={mode.id} /></div>}
        {finished && <div className="party-countdown race-waiting" role="status">{myScore}점! 상대를 기다리고 있어요</div>}
      </Game>
    </div>
  );
}
