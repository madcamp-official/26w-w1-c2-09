import { Play } from 'lucide-react';
import { CatalogArtwork } from './CatalogArtwork.jsx';

export function modeCapacity(mode) {
  return mode.min === mode.max ? `${mode.max}인` : `${mode.min}–${mode.max}인`;
}

export function GameCatalog({ title, id, modes, featuredModeId, onSelect, action }) {
  const featured = modes.find((mode) => mode.id === featuredModeId);

  return (
    <section className="game-catalog" aria-labelledby={`${id}-title`}>
      <header className="catalog-heading">
        <h1 id={`${id}-title`}>{title}</h1>
        {action}
      </header>
      {featured && (
        <button className="catalog-feature" type="button" onClick={() => onSelect(featured.id)}
          aria-labelledby={`${id}-feature-name ${id}-feature-action`} aria-describedby={`${id}-feature-detail`}>
          <span className="catalog-feature-copy">
            <strong id={`${id}-feature-name`}>{featured.name}</strong>
            <span className="catalog-feature-detail" id={`${id}-feature-detail`}>{featured.detail}</span>
            <span className="catalog-feature-action" id={`${id}-feature-action`}>
              <Play size={16} fill="currentColor" aria-hidden="true" /> 게임 보기
            </span>
          </span>
          <span className="catalog-feature-art" aria-hidden="true">
            <CatalogArtwork modeId={featured.id} />
          </span>
        </button>
      )}
      <ul className="catalog-grid" aria-label={`${title} 게임`}>
        {modes.filter((mode) => mode !== featured).map((mode) => (
          <li key={mode.id}>
            <button className="catalog-card" type="button" onClick={() => onSelect(mode.id)}>
              <span className="catalog-cover"><CatalogArtwork modeId={mode.id} /></span>
              <span className="catalog-card-caption">
                <strong>{mode.name}</strong>
                {mode.max && <span className="catalog-capacity">{modeCapacity(mode)}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
