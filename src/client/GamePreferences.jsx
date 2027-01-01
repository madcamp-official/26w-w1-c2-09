import { ChevronDown, PawPrint } from 'lucide-react';
import { backgrounds, findBackground } from './backgrounds.js';
import { characters, findCharacter } from './characters.js';

export function GamePreferences({ characterId, backgroundId, onCharacterChange, onBackgroundChange, busy }) {
  return (
    <details className="catalog-preferences">
      <summary>
        <PawPrint size={16} aria-hidden="true" />
        <span><strong>고양이와 배경</strong><small>{findCharacter(characterId).name} · {findBackground(backgroundId).name}</small></span>
        <ChevronDown className="catalog-preferences-chevron" size={16} aria-hidden="true" />
      </summary>
      <div className="catalog-preferences-fields">
        <fieldset className="character-picker" disabled={busy}>
          <legend>고양이</legend>
          {characters.map((item) => (
            <label className="character-option" key={item.id}>
              <input type="radio" name="character" value={item.id} checked={item.id === characterId}
                onChange={() => onCharacterChange(item.id)} />
              <img src={item.turn} alt="" draggable="false" />
              <span>{item.name}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="background-picker" disabled={busy}>
          <legend>배경</legend>
          {backgrounds.map(({ id, name, image }) => (
            <label key={id} className="background-option">
              <input type="radio" name="background" value={id} checked={id === backgroundId}
                onChange={() => onBackgroundChange(id)} />
              <img src={image} alt="" draggable="false" />
              <span>{name}</span>
            </label>
          ))}
        </fieldset>
      </div>
    </details>
  );
}
