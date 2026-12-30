import { NgTemplateOutlet } from '@angular/common';
import { AbasTecladoDirective } from '../../shared/a11y/abas-teclado.directive';
import { Component, computed, effect, inject, input, OnInit, output, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, finalize, of } from 'rxjs';

import { SessionService } from '../../core/auth/session.service';
import { ChaveMataMata } from '../../core/mata-mata/mata-mata.models';
import { MataMataService } from '../../core/mata-mata/mata-mata.service';
import { Mesa, Rodada, RodadaResumo } from '../../core/rodadas/rodadas.models';
import { RodadasService } from '../../core/rodadas/rodadas.service';
import { EstadoErroComponent } from '../../shared/estado-erro/estado-erro';
import { SkeletonComponent } from '../../shared/skeleton/skeleton';
import { MesaCardComponent } from './mesa-card/mesa-card';

@Component({
  selector: 'app-mesas',
  imports: [
    NgTemplateOutlet,
    AbasTecladoDirective,
    EstadoErroComponent,
    MatButtonModule,
    MatProgressSpinnerModule,
    MesaCardComponent,
    SkeletonComponent,
  ],
  templateUrl: './mesas.html',
  styleUrl: './mesas.scss',
})
export class MesasComponent implements OnInit {
  private readonly rodadasService = inject(RodadasService);
  private readonly mataMataService = inject(MataMataService);
  private readonly session = inject(SessionService);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rodada = signal<Rodada | null>(null);
  protected readonly finalizando = signal(false);

  /** Rodadas já sorteadas (abas de histórico). */
  protected readonly rodadas = signal<RodadaResumo[]>([]);
  protected readonly numeroSelecionado = signal<number | null>(null);
  protected readonly carregandoRodada = signal(false);

  /**
   * Abas "previstas": rodadas suíças ainda não sorteadas e fases do mata-mata
   * ainda não criadas (repescagem, semifinal, final), ao lado das já sorteadas.
   */
  protected readonly chave = signal<ChaveMataMata | null>(null);
  /** Chave da aba prevista escolhida: `suica-<n>` ou a fase (REPESCAGEM...). */
  protected readonly previstaSelecionada = signal<string | null>(null);

  protected readonly suicasPrevistas = computed(() => {
    const total = this.chave()?.totalRodadasSuicas ?? 0;
    const criadas = this.rodadas().filter((r) => (r.fase ?? 'SUICA') === 'SUICA').length;
    const lista: { key: string; titulo: string }[] = [];
    for (let n = criadas + 1; n <= total; n++) {
      lista.push({ key: `suica-${n}`, titulo: `Rodada ${n}` });
    }
    return lista;
  });

  protected readonly fasesPrevistas = computed(() =>
    (this.chave()?.fases ?? []).filter(
      (f) => f.prevista && (f.fase === 'REPESCAGEM' || f.fase === 'SEMIFINAL' || f.fase === 'FINAL'),
    ),
  );

  /** Aba prevista em exibição; sem rodada sorteada, a primeira prevista abre por padrão. */
  protected readonly previstaAtiva = computed(() => {
    const escolhida = this.previstaSelecionada();
    if (escolhida) return escolhida;
    if (this.rodada()) return null;
    return this.suicasPrevistas()[0]?.key ?? this.fasesPrevistas()[0]?.fase ?? null;
  });

  protected readonly suicaPrevista = computed(
    () => this.suicasPrevistas().find((s) => s.key === this.previstaAtiva()) ?? null,
  );

  protected readonly fasePrevista = computed(
    () => this.fasesPrevistas().find((f) => f.fase === this.previstaAtiva()) ?? null,
  );

  /** Sub-abas agrupadas: rodadas suíças de um lado, fases do mata-mata do outro. */
  protected readonly suicasSorteadas = computed(() =>
    this.rodadas().filter((r) => (r.fase ?? 'SUICA') === 'SUICA'),
  );
  protected readonly fasesSorteadas = computed(() =>
    this.rodadas().filter((r) => (r.fase ?? 'SUICA') !== 'SUICA'),
  );
  /** Só a rodada mais recente ainda aberta leva o selo "em andamento". */
  protected readonly emAndamentoId = computed(
    () => [...this.rodadas()].reverse().find((r) => !r.finalizada)?.id ?? null,
  );

  /** Chave da sub-aba ativa (`r<numero>` para sorteada, ou a chave da prevista): id e tabindex. */
  protected readonly abaAtivaChave = computed(
    () => this.previstaAtiva() ?? `r${this.numeroSelecionado()}`,
  );

  private chavesDoGrupo(grupo: 'suico' | 'mata'): string[] {
    return grupo === 'suico'
      ? [...this.suicasSorteadas().map((r) => `r${r.numero}`), ...this.suicasPrevistas().map((s) => s.key)]
      : [...this.fasesSorteadas().map((r) => `r${r.numero}`), ...this.fasesPrevistas().map((f) => f.fase)];
  }

  /**
   * Tabindex "roving": só a aba ativa entra no Tab; num grupo sem a aba ativa,
   * a primeira dele, para o grupo continuar alcançável pelo teclado.
   */
  protected tabIndexAba(grupo: 'suico' | 'mata', chave: string): number {
    const chaves = this.chavesDoGrupo(grupo);
    const ativa = this.abaAtivaChave();
    const alvo = chaves.includes(ativa) ? ativa : chaves[0];
    return chave === alvo ? 0 : -1;
  }

  protected readonly totalAbas = computed(
    () => this.rodadas().length + this.suicasPrevistas().length + this.fasesPrevistas().length,
  );

  /** Rodada suíça soma pontos; fases do mata-mata não. */
  protected readonly ehSuica = computed(() => (this.rodada()?.fase ?? 'SUICA') === 'SUICA');

  protected readonly podeFinalizar = computed(() => {
    const rodada = this.rodada();
    if (!rodada || !this.session.isAdmin() || rodada.finalizada) return false;
    if (rodada.podeFinalizar != null) return rodada.podeFinalizar;
    return rodada.mesas.length > 0 && rodada.mesas.every((m) => m.validada);
  });

  /**
   * Sub-aba pedida pela URL (`?rodada=3`, `?rodada=repescagem`...). Vale para
   * rodadas sorteadas e previstas, então o link continua certo depois do sorteio.
   */
  readonly rodadaInicial = input<string | null>(null);
  /** Emite a sub-aba escolhida no mesmo formato, para a página refletir na URL. */
  readonly rodadaSelecionada = output<string>();

  /** Nick do jogador logado: marca "Sua mesa" e libera a edição só nela. */
  readonly meuNick = input<string | null>(null);

  protected souDaMesa(mesa: Mesa): boolean | null {
    const nick = this.meuNick()?.trim().toLowerCase();
    if (!nick) return null;
    return mesa.jogadores.some((j) => j.nickname?.trim().toLowerCase() === nick);
  }

  /** A mesa do jogador vem primeiro; as demais mantêm a ordem do sorteio. */
  protected readonly mesasOrdenadas = computed(() => {
    const mesas = this.rodada()?.mesas ?? [];
    if (!this.meuNick()) return mesas;
    return [...mesas].sort((a, b) => Number(this.souDaMesa(b) === true) - Number(this.souDaMesa(a) === true));
  });

  private readonly resumoCarregado = signal(false);
  private readonly chaveCarregada = signal(false);
  /** Só depois das três cargas, para a rodada atual não sobrescrever a escolhida. */
  private readonly pronto = computed(
    () => this.resumoCarregado() && this.chaveCarregada() && !this.loading(),
  );

  constructor() {
    // Aplica a sub-aba da URL ao terminar de carregar e sempre que a URL mudar.
    effect(() => {
      const pedida = this.rodadaInicial();
      if (!this.pronto()) return;
      untracked(() => this.aplicarRodadaInicial(pedida));
    });
  }

  ngOnInit(): void {
    this.carregarRodada();
    this.rodadasService.listarRodadasResumo().subscribe((lista) => {
      this.rodadas.set(lista);
      this.resumoCarregado.set(true);
    });
    this.mataMataService
      .getChave()
      .pipe(catchError(() => of(null)))
      .subscribe((chave) => {
        this.chave.set(chave);
        this.chaveCarregada.set(true);
      });
  }

  private aplicarRodadaInicial(valor: string | null): void {
    const pedida = valor?.trim().toLowerCase();
    if (!pedida) return;

    if (/^\d+$/.test(pedida)) {
      const numero = Number(pedida);
      if (this.rodadas().some((r) => r.numero === numero)) {
        this.selecionarRodada(numero, false);
      } else if (this.suicasPrevistas().some((s) => s.key === `suica-${numero}`)) {
        this.previstaSelecionada.set(`suica-${numero}`);
      }
      return;
    }

    const fase = pedida.toUpperCase();
    const sorteada = this.rodadas().find((r) => r.fase === fase);
    if (sorteada) {
      this.selecionarRodada(sorteada.numero, false);
    } else if (this.fasesPrevistas().some((f) => f.fase === fase)) {
      this.previstaSelecionada.set(fase);
    }
  }

  /** Chave da sub-aba na URL: número da rodada suíça ou nome da fase. */
  private chaveDaRodada(numero: number): string {
    const fase = this.rodadas().find((r) => r.numero === numero)?.fase ?? 'SUICA';
    return fase === 'SUICA' ? String(numero) : fase.toLowerCase();
  }

  protected selecionarPrevista(key: string): void {
    if (this.carregandoRodada()) return;
    this.previstaSelecionada.set(key);
    this.rodadaSelecionada.emit(key.startsWith('suica-') ? key.slice('suica-'.length) : key.toLowerCase());
  }

  /** Mostra a rodada escolhida na aba (a última/atual é a padrão). */
  protected selecionarRodada(numero: number, emitir = true): void {
    if (this.carregandoRodada()) return;
    if (emitir) this.rodadaSelecionada.emit(this.chaveDaRodada(numero));
    if (numero === this.numeroSelecionado()) {
      this.previstaSelecionada.set(null);
      return;
    }

    this.carregandoRodada.set(true);
    this.rodadasService
      .getRodadaPorNumero(numero)
      .pipe(finalize(() => this.carregandoRodada.set(false)))
      .subscribe({
        next: (rodada) => {
          if (!rodada) return;
          this.rodada.set(rodada);
          this.numeroSelecionado.set(rodada.numero);
          this.previstaSelecionada.set(null);
        },
        error: (err: Error) => {
          this.snackBar.open(err.message || 'Não foi possível carregar essa rodada.', 'Fechar', {
            duration: 5000,
          });
        },
      });
  }

  /** Mantém a aba em sincronia quando a rodada exibida é finalizada. */
  private marcarFinalizada(numero: number, finalizada: boolean): void {
    this.rodadas.update((lista) =>
      lista.map((r) => (r.numero === numero ? { ...r, finalizada } : r)),
    );
  }

  protected carregarRodada(): void {
    this.loading.set(true);
    this.error.set(null);

    this.rodadasService.getRodadaAtual().subscribe({
      next: (rodada) => {
        this.rodada.set(rodada);
        this.numeroSelecionado.set(rodada?.numero ?? null);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Não foi possível carregar as rodadas. Tente de novo em instantes.');
        this.loading.set(false);
      },
    });
  }

  protected totalMesas(): number {
    return this.rodada()?.mesas.length ?? 0;
  }

  protected onMesaAtualizada(mesaAtualizada: Mesa): void {
    const rodada = this.rodada();
    if (!rodada) return;

    const mesas = rodada.mesas.map((m) => (m.id === mesaAtualizada.id ? mesaAtualizada : m));
    this.rodada.set({
      ...rodada,
      mesas,
      podeFinalizar: !rodada.finalizada && mesas.length > 0 && mesas.every((m) => m.validada),
    });
  }

  protected onRodadaAtualizada(rodada: Rodada): void {
    this.rodada.set(rodada);
    this.marcarFinalizada(rodada.numero, !!rodada.finalizada);
  }

  protected finalizarRodada(): void {
    const rodada = this.rodada();
    if (!rodada || !this.podeFinalizar() || this.finalizando()) return;

    const ok = window.confirm(
      this.ehSuica()
        ? 'Finalizar a rodada? Os pontos serão somados na classificação e os resultados ficarão travados.'
        : 'Finalizar esta fase do mata-mata? Os resultados ficarão travados e a próxima fase poderá ser gerada no admin.',
    );
    if (!ok) return;

    this.finalizando.set(true);
    this.rodadasService
      .finalizarRodada(rodada.id)
      .pipe(finalize(() => this.finalizando.set(false)))
      .subscribe({
        next: (atualizada) => {
          this.rodada.set(atualizada);
          this.marcarFinalizada(atualizada.numero, true);
          this.snackBar.open('Rodada finalizada! Pontos atualizados na classificação.', 'Fechar', {
            duration: 5000,
          });
        },
        error: (err: Error) => {
          this.snackBar.open(err.message || 'Não foi possível finalizar a rodada.', 'Fechar', {
            duration: 5000,
          });
        },
      });
  }
}
