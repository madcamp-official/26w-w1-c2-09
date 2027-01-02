import { Hand, Joystick, MousePointerClick } from 'lucide-react';
import bandage from '../assets/catalog/props/bandage.webp';
import fish from '../assets/catalog/props/fish.webp';
import heart from '../assets/catalog/props/heart.webp';
import paw from '../assets/catalog/props/paw.webp';
import stopwatch from '../assets/catalog/props/stopwatch.webp';
import tiger from '../assets/catalog/props/tiger.webp';
import trophy from '../assets/catalog/props/trophy.webp';
import churu from '../assets/churu-packet.webp';
import hand from '../assets/hand-back.webp';
import mochi from '../assets/mochi-idle.webp';
import water from '../assets/water-drop.webp';
import { MODE_GUIDE } from '../game/guide.js';
import { usesTouch } from './device.js';
import './guide.css';

const images = { bandage, churu, clock: stopwatch, fish, hand, heart, mochi, paw, tiger, trophy, water };

// 마을 물건은 유니티의 네모난 블록 모양과 색을 따라 그린다.
const drawings = {
  coin: <>
    <circle cx="32" cy="34" r="23" fill="#b9782a" />
    <circle cx="32" cy="31" r="23" fill="#ffcf5c" />
    <circle cx="32" cy="31" r="17" fill="none" stroke="#dd9c35" strokeWidth="3" />
    <g fill="#b9782a"><ellipse cx="32" cy="37" rx="7" ry="5.5" /><circle cx="23" cy="30" r="3" /><circle cx="29" cy="25" r="3" /><circle cx="35" cy="25" r="3" /><circle cx="41" cy="30" r="3" /></g>
  </>,
  fruit: <>
    <path d="M32 8 52 20 32 32 12 20Z" fill="#ffa39a" />
    <path d="M12 20 32 32V56L12 44Z" fill="#f67d78" />
    <path d="M52 20 32 32V56L52 44Z" fill="#cf5553" />
  </>,
  thorn: <>
    <path d="M6 48 32 36 58 48 32 60Z" fill="#673f4a" />
    <path d="m12 46 7-20 7 17Z" fill="#9e5363" /><path d="m38 43 7-19 8 22Z" fill="#9e5363" />
    <path d="m23 48 9-32 9 32Z" fill="#cf7883" /><path d="m32 16 9 32h-9Z" fill="#b05f6c" />
  </>,
  wheel: <>
    <path d="M12 58 24 44h16l12 14Z" fill="#a9774e" />
    <circle cx="32" cy="30" r="25" fill="#dcab75" /><circle cx="32" cy="30" r="19" fill="#4d4847" /><circle cx="32" cy="30" r="15" fill="#fff7e6" />
  </>,
  floor: <>
    <path d="M4 44h56v14H4Z" fill="#c99e6c" /><path d="M4 44h56v4H4Z" fill="#e6c08d" />
    <g stroke="#bd4726" strokeWidth="5" strokeLinecap="round"><path d="M32 10v20" /><path d="m23 24 9 10 9-10" fill="none" /></g>
  </>,
};

function GuideArt({ name }) {
  if (images[name]) return <img className="guide-art" src={images[name]} alt="" draggable="false" />;
  if (drawings[name]) return <svg className="guide-art" viewBox="0 0 64 64">{drawings[name]}</svg>;
  return <span className="guide-art guide-art--text">{name}</span>;
}

const arrows = ['↑', '←', '↓', '→'];
const wasd = ['W', 'A', 'S', 'D'];

// 방향키와 WASD는 실제 키보드처럼 위에 하나, 아래에 셋을 놓는다.
function Keys({ keys, touch }) {
  const cluster = [arrows, wasd].find((set) => set.every((key) => keys.includes(key)));
  const rest = cluster ? keys.filter((key) => !cluster.includes(key)) : keys;
  const Icon = touch ? Hand : MousePointerClick;
  return (
    <span className="guide-keys">
      {cluster && <span className="guide-cluster">{cluster.map((key) => <kbd key={key}>{key}</kbd>)}</span>}
      {rest.map((key) => /^[\x20-\x7e]+$/.test(key) ? <kbd key={key}>{key}</kbd> : (
        <span key={key} className="guide-gesture">{key === '조이스틱' ? <Joystick size={17} /> : <Icon size={17} />}{key}</span>
      ))}
    </span>
  );
}

// 조작을 무엇으로 하는지 한마디로 말한다. 노트북에서는 트랙패드로도 클릭한다는 것을 알려 준다.
const inputName = (key) => arrows.includes(key) ? '방향키' : wasd.includes(key) ? 'WASD'
  : key === 'Space' ? '스페이스바' : /^\d~\d$/.test(key) ? '숫자키' : /^[\x20-\x7e]+$/.test(key) ? `${key} 키` : '트랙패드(마우스)';

// 게임을 시작하기 직전에 보여주는 짧은 조작 안내. 자세한 방법은 GuideSheet가 맡는다.
export function ControlHint({ modeId }) {
  const guide = MODE_GUIDE[modeId];
  if (!guide) return null;
  const device = usesTouch() ? 'touch' : 'keyboard';
  const keys = guide.keys.filter((key) => key[device]);
  const main = keys.filter(({ sub }) => !sub);
  const extra = keys.filter(({ sub }) => sub);
  const tools = (list) => [...new Set(list.flatMap((key) => key.keyboard ?? []).map(inputName))].join(' · ');
  return (
    <div className="control-hint">
      {device === 'keyboard' && <p className="control-hint-tools">{tools(main)}</p>}
      <ul className="guide-controls" role="list">
        {main.map((key) => <li key={key.act}><Keys keys={key[device]} touch={device === 'touch'} /><span>{key.act}</span></li>)}
      </ul>
      {device === 'keyboard' && extra.length > 0 && <p className="control-hint-sub">{tools(extra)}로도 돼요</p>}
    </div>
  );
}

function Notes({ notes, device }) {
  return (
    <dl className="guide-notes">
      {notes.map(([title, text]) => (
        <div key={title}><dt>{title}</dt>{text && <dd>{text[device] ?? text}</dd>}</div>
      ))}
    </dl>
  );
}

// 게임 하나의 방법. 넓은 화면에서는 왼쪽에 점수와 조작, 오른쪽에 설명을 나란히 둔다.
export function GuideSheet({ modeId, cover, narrow = false }) {
  const guide = MODE_GUIDE[modeId];
  if (!guide) return null;
  const device = usesTouch() ? 'touch' : 'keyboard';
  const keys = guide.keys.filter((key) => key[device]);
  return (
    <div className={narrow ? 'guide-sheet' : 'guide-sheet guide-sheet--wide'}>
      <div className="guide-column">
        {cover}
        <p className="guide-line">{guide.line}</p>
        <section>
          <h3><span aria-hidden="true">▶</span>{guide.scoreTitle ?? '점수 가이드'}</h3>
          <ul className="guide-score" role="list">
            {guide.score.map(({ art, big, text, bad }) => (
              <li key={text} className={bad ? 'guide-bad' : undefined}>
                <GuideArt name={art} /><strong>{big}</strong><span>{text}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3><span aria-hidden="true">▶</span>{device === 'touch' ? '손가락 조작' : '키보드 · 마우스 조작'}</h3>
          <ul className="guide-controls" role="list">
            {keys.map((key) => <li key={key.act} className={key.sub ? 'guide-sub' : undefined}><Keys keys={key[device]} touch={device === 'touch'} /><span>{key.act}</span></li>)}
          </ul>
        </section>
      </div>
      <div className="guide-column">
        <section>
          <h3><span aria-hidden="true">▶</span>게임 설명</h3>
          <Notes notes={guide.how} device={device} />
        </section>
        <section className="guide-end">
          <h3><span aria-hidden="true">★</span>{guide.end[0][0].includes('승') || guide.end.length > 1 ? '승리 방식' : '언제 끝나요?'}</h3>
          <Notes notes={guide.end} device={device} />
        </section>
      </div>
    </div>
  );
}
