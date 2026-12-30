// Zonas de classificação para o mata-mata (formato do Precompeonato Fraturado 2026 #4).
export const CLASSIF_FINAL_DIRETO_ATE = 1;
export const CLASSIF_SEMIFINAL_ATE = 10;
export const CLASSIF_PLAYOFF_ATE = 22;

/** Rodadas suíças antes do mata-mata (mesmo valor do backend: TOTAL_RODADAS_SUICAS). */
export const TOTAL_RODADAS_SUICAS = 4;

export type ZonaClassificacao = 'final' | 'semifinal' | 'playoff' | null;

export function zonaClassificacao(posicao: number): ZonaClassificacao {
  if (posicao < 1) return null;
  if (posicao <= CLASSIF_FINAL_DIRETO_ATE) return 'final';
  if (posicao <= CLASSIF_SEMIFINAL_ATE) return 'semifinal';
  if (posicao <= CLASSIF_PLAYOFF_ATE) return 'playoff';
  return null;
}
