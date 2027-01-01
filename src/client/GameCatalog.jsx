import { useRef } from 'react';
import { ArrowUp, Check, Play, Users } from 'lucide-react';
import { CatalogArtwork } from './CatalogArtwork.jsx';

export function modeCapacity(mode) {
  return mode.min === mode.max ? `${mode.max}인` : `${mode.min}–${mode.max}인`;
}

export function GameCatalog({ title, id, modes, featuredModeId, selected, onSelect, action, setup, children, busy = false }) {
  const gallery = useRef(null);
  const panel = useRef(null);
  const featured = modes.find((mode) => mode.id === featuredModeId);

  function pick(mode) {
    onSelect(mode.id);
    if (!mode.direct && window.matchMedia('(max-width: 790px)').matches) {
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
      {featured && (
        <button className="catalog-feature" type="button" disabled={busy} onClick={() => pick(featured)}
          aria-labelledby={`${id}-feature-name ${id}-feature-action`} aria-describedby={`${id}-feature-detail`}>
          <span className="catalog-feature-copy">
            <strong id={`${id}-feature-name`}>{featured.name}</strong>
            <span className="catalog-feature-detail" id={`${id}-feature-detail`}>{featured.detail}</span>
            <span className="catalog-feature-action" id={`${id}-feature-action`}>
              <Play size={16} fill="currentColor" aria-hidden="true" /> 바로 시작
            </span>
          </span>
          <span className="catalog-feature-art" aria-hidden="true">
            <CatalogArtwork modeId={featured.id} />
          </span>
        </button>
      )}
      <div className="catalog-layout">
        <ul className="catalog-grid" aria-label={`${title} 게임`} ref={gallery}>
          {modes.filter((mode) => mode !== featured).map((mode) => {
            const active = mode.id === selected;
            return (
              <li key={mode.id}>
                <button className="catalog-card" type="button" aria-pressed={active}
                  disabled={busy} onClick={() => pick(mode)}>
                  <span className="catalog-cover">
                    <CatalogArtwork modeId={mode.id} />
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
