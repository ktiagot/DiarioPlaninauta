import { FaseRodada } from '../rodadas/rodadas.models';

export type FaseChave = 'REPESCAGEM' | 'SEMIFINAL' | 'FINAL';

export interface VagaChave {
  rotulo: string;
  inscricaoId: string | null;
  nome: string | null;
  nick: string | null;
  comandante: string | null;
  posicaoClassificacao: number | null;
  cabecaChave: boolean;
  posicaoFinal: number | null;
  vencedor: boolean;
}

export interface MesaChave {
  numeroMesa: number;
  mesaId: string | null;
  validada: boolean;
  vagas: VagaChave[];
}

export interface FaseDaChave {
  fase: FaseRodada;
  titulo: string;
  /** Fase ainda não criada: jogadores previstos pela classificação atual. */
  prevista: boolean;
  rodadaId: string | null;
  dataRodada: string | null;
  finalizada: boolean;
  mesas: MesaChave[];
}

export interface ChaveMataMata {
  disponivel: boolean;
  rodadasSuicasFinalizadas: number;
  totalRodadasSuicas: number;
  proximaFase: FaseChave | null;
  bloqueio: string | null;
  fases: FaseDaChave[];
}