import { useRef } from 'react';
import { ArrowUp, Check, Users } from 'lucide-react';
import fallbackCover from '../assets/living-room.webp';

const covers = import.meta.glob('../assets/catalog/*.webp', { eager: true, import: 'default', query: '?url' });

export function modeCapacity(mode) {
  return mode.min === mode.max ? `${mode.max}인` : `${mode.min}–${mode.max}인`;
}

export function GameCatalog({ title, id, modes, selected, onSelect, action, setup, children, busy = false }) {
  const gallery = useRef(null);
  const panel = useRef(null);

  function pick(mode) {
    onSelect(mode);
    if (window.matchMedia('(max-width: 790px)').matches) {
      panel.current.scrollIntoView({ block: 'start' });
      panel.current.focus({ preventScroll: true });
    }
  }

  return (
    <section className="game-catalog" aria-labelledby={`${id}-title`}>
      <header className="catalog-heading">
        <h1 id={`${id}-title`}>{title}</h1>
        {action}
      </header>
      <div className="catalog-layout">
        <ul className="catalog-grid" aria-label={`${title} 게임`} ref={gallery}>
          {modes.map((mode) => {
            const active = mode.id === selected;
            return (
              <li key={mode.id}>
                <button className="catalog-card" type="button" aria-pressed={active}
                  disabled={busy} onClick={() => pick(mode.id)}>
                  <span className="catalog-cover">
                    <img src={covers[`../assets/catalog/${mode.id}.webp`] ?? fallbackCover}
                      alt="" draggable="false" loading="lazy" />
                    {active && <span className="catalog-card-check" aria-hidden="true"><Check size={15} strokeWidth={3} /></span>}
                  </span>
                  <span className="catalog-card-caption">
                    <strong>{mode.name}</strong>
                    {mode.max && <span className="catalog-capacity"><Users size={13} aria-hidden="true" /> {modeCapacity(mode)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <aside className="catalog-sidebar" ref={panel} tabIndex={-1} aria-label={`${title} 게임 설정`}>
          <button className="text-button catalog-back-to-grid" type="button" onClick={() =>
            gallery.current.scrollIntoView({ block: 'start' })}>
            <ArrowUp size={16} /> 게임 목록
          </button>
          {setup}
          {children && <div className="catalog-rankings">{children}</div>}
        </aside>
      </div>
    </section>
  );
}
