import {
  JOGADORES_CONSOLACAO,
  MESAS_REPESCAGEM,
  MESAS_SEMIFINAL,
  POSICAO_FINAL_DIRETO,
  ULTIMA_POSICAO_CLASSIFICADA,
} from '../constants/mata-mata';

/** Vaga de uma mesa do mata-mata: posição da classificação ou vencedor de outra mesa. */
export type Vaga =
  | { tipo: 'posicao'; posicao: number; cabecaChave: boolean }
  | { tipo: 'vencedor'; fase: 'REPESCAGEM' | 'SEMIFINAL'; mesa: number; cabecaChave: boolean };

export function vagasRepescagem(): Vaga[][] {
  return MESAS_REPESCAGEM.map((mesa) =>
    mesa.map((posicao, i) => ({ tipo: 'posicao' as const, posicao, cabecaChave: i === 0 })),
  );
}

export function vagasSemifinal(): Vaga[][] {
  return MESAS_SEMIFINAL.map((mesa, idx) => [
    ...mesa.map((posicao, i) => ({ tipo: 'posicao' as const, posicao, cabecaChave: i === 0 })),
    { tipo: 'vencedor' as const, fase: 'REPESCAGEM' as const, mesa: idx + 1, cabecaChave: false },
  ]);
}

export function vagasFinal(): Vaga[][] {
  return [
    [
      { tipo: 'posicao', posicao: POSICAO_FINAL_DIRETO, cabecaChave: true },
      ...MESAS_SEMIFINAL.map((_, idx) => ({
        tipo: 'vencedor' as const,
        fase: 'SEMIFINAL' as const,
        mesa: idx + 1,
        cabecaChave: false,
      })),
    ],
  ];
}

export function rotuloVaga(v: Vaga): string {
  if (v.tipo === 'posicao') return `${v.posicao}º`;
  return v.fase === 'REPESCAGEM' ? `Vencedor Repescagem ${v.mesa}` : `Vencedor Semifinal ${v.mesa}`;
}

export type CandidatoConsolacao = { id: string; posicao: number; faltas: number };

/** Os piores colocados (fora dos classificados) que não faltaram, do melhor para o pior. */
export function escolherConsolacao(candidatos: CandidatoConsolacao[]): string[] {
  return candidatos
    .filter((c) => c.posicao > ULTIMA_POSICAO_CLASSIFICADA && c.faltas === 0)
    .sort((a, b) => b.posicao - a.posicao)
    .slice(0, JOGADORES_CONSOLACAO)
    .sort((a, b) => a.posicao - b.posicao)
    .map((c) => c.id);
}

/** Faltas = rodadas suíças finalizadas em que a inscrição não jogou. */
export function contarFaltas(
  rodadasFinalizadas: string[],
  rodadasJogadas: Map<string, Set<string>>,
  inscricaoId: string,
): number {
  const jogou = rodadasJogadas.get(inscricaoId) ?? new Set<string>();
  return rodadasFinalizadas.filter((r) => !jogou.has(r)).length;
}

export type MesaComResultado = {
  validada: boolean;
  empate: boolean;
  jogadores: { inscricaoId: string; posicaoFinal: number | null }[];
};

/** Vencedor da mesa: validada, sem empate e com um único 1º lugar. */
export function vencedorDaMesa(mesa: MesaComResultado | undefined): string | null {
  if (!mesa || !mesa.validada || mesa.empate) return null;
  const primeiros = mesa.jogadores.filter((j) => j.posicaoFinal === 1);
  return primeiros.length === 1 ? primeiros[0].inscricaoId : null;
}