import { backgrounds } from './backgrounds.js';

export function GamePreferences({ backgroundId, onBackgroundChange }) {
  return (
    <fieldset className="background-picker">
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
  );
}
