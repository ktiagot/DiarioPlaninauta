import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { JogadorInscrito } from '../../../core/inscricoes/inscricoes.models';
import { Mesa, MesaJogador, Rodada } from '../../../core/rodadas/rodadas.models';
import { CheckInStatus } from '../../../core/sorteio/sorteio.models';
import {
  CLASSIF_FINAL_DIRETO_ATE,
  CLASSIF_PLAYOFF_ATE,
  CLASSIF_SEMIFINAL_ATE,
  zonaClassificacao,
} from '../precompeonato-tabela/classificacao.constants';

const ROTULO_ZONA = {
  final: 'Vaga direta na final',
  semifinal: 'Zona da semifinal',
  playoff: 'Zona da repescagem',
} as const;

/**
 * Cartão "Sua rodada": o que o jogador inscrito precisa agora, num lugar só.
 * Com rodada em andamento mostra a mesa, os adversários e o link da partida;
 * fora dela, a próxima rodada e o check-in. Ao lado, a posição e a zona.
 */
@Component({
  selector: 'app-sua-rodada',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './sua-rodada.html',
  styleUrl: './sua-rodada.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuaRodadaComponent {
  /** Rodada em andamento (null fora de rodada). */
  readonly rodada = input<Rodada | null>(null);
  /** Mesa do jogador na rodada em andamento. */
  readonly mesa = input<Mesa | null>(null);
  readonly meuNick = input<string | null>(null);
  /** Linha do jogador na classificação atual. */
  readonly eu = input<JogadorInscrito | null>(null);
  readonly totalJogadores = input(0);
  /** A classificação só diz algo depois que alguém pontua. */
  readonly classificacaoIniciada = input(false);
  readonly avisoProximaRodada = input<string | null>(null);
  readonly avisoCheckIn = input<string | null>(null);
  readonly checkIn = input<CheckInStatus | null>(null);
  readonly mostrarCheckIn = input(false);
  readonly checkInLoading = input(false);

  readonly alternarCheckIn = output<void>();
  /** Pede para abrir a mesa na aba Rodadas. */
  readonly verMesa = output<void>();

  protected readonly tituloRodada = computed(() => {
    const r = this.rodada();
    return r ? (r.titulo ?? `Rodada ${r.numero}`) : '';
  });

  protected readonly adversarios = computed(() => {
    const nick = this.meuNick()?.toLowerCase();
    return (this.mesa()?.jogadores ?? []).filter((j) => j.nickname?.toLowerCase() !== nick);
  });

  protected readonly posicao = computed(() => {
    const eu = this.eu();
    // Sem posição calculada pelo backend o ranking vem como MAX_SAFE_INTEGER: esconder.
    if (!eu || !this.classificacaoIniciada() || eu.ranking < 1) return null;
    if (eu.ranking > Math.max(this.totalJogadores(), 1)) return null;
    const zona = zonaClassificacao(eu.ranking);
    return {
      ranking: eu.ranking,
      pontos: eu.pontos,
      zona,
      rotuloZona: zona ? ROTULO_ZONA[zona] : 'Fora das vagas do mata-mata',
      corte: this.proximoCorte(eu.ranking),
    };
  });

  protected nome(j: MesaJogador): string {
    return j.nickname || j.nome;
  }

  /** Quanto falta para a próxima zona: dá direção ao número. */
  private proximoCorte(ranking: number): string | null {
    if (ranking <= CLASSIF_FINAL_DIRETO_ATE) return null;
    if (ranking <= CLASSIF_SEMIFINAL_ATE) return 'Só o 1º vai direto para a final.';
    if (ranking <= CLASSIF_PLAYOFF_ATE) {
      return `Até o ${CLASSIF_SEMIFINAL_ATE}º entra direto na semifinal.`;
    }
    return `Até o ${CLASSIF_PLAYOFF_ATE}º disputa a repescagem.`;
  }
}
