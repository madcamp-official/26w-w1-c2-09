import { RANKED_PARTY_MODES, RANKED_SOLO_MODES } from './modes.js';

export const RANKING_MODES = [...RANKED_SOLO_MODES, ...RANKED_PARTY_MODES];
export const findRankingMode = (id) => RANKING_MODES.find((mode) => mode.id === id);

export function rankingUnit(division = '') {
  if (division === 'cat') return '회';
  return '점';
}

export const formatRankScore = (score) => score.toLocaleString('ko-KR');
