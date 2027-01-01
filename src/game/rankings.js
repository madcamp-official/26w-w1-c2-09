import { RANKED_PARTY_MODES, RANKED_SOLO_MODES } from './modes.js';

export const RANKING_MODES = [...RANKED_SOLO_MODES, ...RANKED_PARTY_MODES];
export const findRankingMode = (id) => RANKING_MODES.find((mode) => mode.id === id);

export function rankingUnit(mode, division = '') {
  if (mode === 'lullaby') return '%';
  if (mode === 'sprint' || mode === 'standoff') return '초';
  if (division === 'cat') return '회';
  return '점';
}

export function formatRankScore(score, mode) {
  if (mode === 'sprint' || mode === 'standoff') return (score / 1_000).toFixed(2);
  return score.toLocaleString('ko-KR');
}
