import { FaseRodada } from '@prisma/client';

/** Formato fixo do Precompeonato (por enquanto): 4 rodadas suíças e 22 classificados. */
export const TOTAL_RODADAS_SUICAS = 4;

/** 1º colocado vai direto para a final. */
export const POSICAO_FINAL_DIRETO = 1;

/** Repescagem (11º a 22º): cada linha é uma mesa; o 1º da lista é o cabeça de chave. */
export const MESAS_REPESCAGEM: readonly (readonly number[])[] = [
  [11, 22, 14, 19],
  [12, 21, 15, 18],
  [13, 20, 16, 17],
];

/** Semifinais (2º a 10º) + vencedor da repescagem de mesmo índice. O 1º da lista é o cabeça de chave. */
export const MESAS_SEMIFINAL: readonly (readonly number[])[] = [
  [2, 5, 10],
  [3, 6, 8],
  [4, 7, 9],
];

/** Mesa de consolação: os piores colocados sem faltas, fora dos classificados. */
export const JOGADORES_CONSOLACAO = 4;
export const ULTIMA_POSICAO_CLASSIFICADA = 22;

export const FASES_MATA_MATA: readonly FaseRodada[] = [
  FaseRodada.REPESCAGEM,
  FaseRodada.CONSOLACAO,
  FaseRodada.SEMIFINAL,
  FaseRodada.FINAL,
];

const ROTULO_FASE: Record<FaseRodada, string> = {
  SUICA: 'Rodada',
  REPESCAGEM: 'Repescagem',
  CONSOLACAO: 'Mesa de consolação',
  SEMIFINAL: 'Semifinais',
  FINAL: 'Final',
};

/** "Rodada 3", "Repescagem", "Semifinais", "Final"... */
export function tituloRodada(r: { numero: number; fase: FaseRodada }): string {
  return r.fase === FaseRodada.SUICA ? `Rodada ${r.numero}` : ROTULO_FASE[r.fase];
}
