import { AbasTecladoDirective } from '../../shared/a11y/abas-teclado.directive';
import { EstadoErroComponent } from '../../shared/estado-erro/estado-erro';
import { SkeletonComponent } from '../../shared/skeleton/skeleton';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faMagnifyingGlass, faUserPlus } from '@fortawesome/free-solid-svg-icons';

import { API_URL, bannerSrc } from '../../core/config/api.config';
import { SessionService } from '../../core/auth/session.service';
import { JogadorInscrito } from '../../core/inscricoes/inscricoes.models';
import { InscricoesService } from '../../core/inscricoes/inscricoes.service';
import { ProximaRodada, Rodada } from '../../core/rodadas/rodadas.models';
import { RodadasService } from '../../core/rodadas/rodadas.service';
import { UsersService } from '../../core/users/users.service';
import { CheckInStatus } from '../../core/sorteio/sorteio.models';
import { SorteioService } from '../../core/sorteio/sorteio.service';
import { MesasComponent } from '../mesas/mesas';
import { InscricaoFormComponent } from './inscricao-form/inscricao-form';
import { JogadorCardComponent } from './jogador-card/jogador-card';
import { PrecompeonatoTabelaComponent } from './precompeonato-tabela/precompeonato-tabela';
import { SuaRodadaComponent } from './sua-rodada/sua-rodada';

type PrecompeonatoViewMode = 'tabela' | 'mesas' | 'jogadores';

/** Nome de cada aba na URL (a aba interna 'mesas' aparece como Rodadas). */
const ABA_NA_URL: Record<PrecompeonatoViewMode, string> = {
  tabela: 'tabela',
  mesas: 'rodadas',
  jogadores: 'jogadores',
};

interface CampeonatoAtual {
  id: string;
  nome: string;
  edicao: string;
  dataInicio: string;
  descricao: string | null;
  bannerUrl: string | null;
  status: string;
  statusCode: string;
}

@Component({
  selector: 'app-precompeonato',
  imports: [
    AbasTecladoDirective,
    EstadoErroComponent,
    SkeletonComponent,
    FormsModule,
    FaIconComponent,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    JogadorCardComponent,
    InscricaoFormComponent,
    MesasComponent,
    PrecompeonatoTabelaComponent,
    SuaRodadaComponent,
  ],
  templateUrl: './precompeonato.html',
  styleUrl: './precompeonato.scss',
})
export class PrecompeonatoComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly inscricoesService = inject(InscricoesService);
  private readonly rodadasService = inject(RodadasService);
  private readonly sorteioService = inject(SorteioService);
  private readonly session = inject(SessionService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly usersService = inject(UsersService);

  protected readonly bannerSrc = bannerSrc;

  protected readonly faUserPlus = faUserPlus;
  protected readonly faMagnifyingGlass = faMagnifyingGlass;

  protected readonly viewMode = signal<PrecompeonatoViewMode>('tabela');
  protected readonly loading = signal(true);
  protected readonly campeonato = signal<CampeonatoAtual | null>(null);
  protected readonly campeonatoLoading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly jogadores = signal<JogadorInscrito[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly inscricaoAberta = signal(false);
  protected readonly checkInStatus = signal<CheckInStatus | null>(null);
  protected readonly checkInLoading = signal(false);

  // Rodada ativa notification
  protected readonly rodadaAtiva = signal<Rodada | null>(null);
  /** Evita o cartão "Sua rodada" piscar com o estado errado antes da rodada carregar. */
  protected readonly rodadaAtivaCarregada = signal(false);

  // Aviso de próxima rodada agendada (pode não existir)
  protected readonly proximaRodada = signal<ProximaRodada | null>(null);

  protected readonly avisoProximaRodada = computed(() => {
    const p = this.proximaRodada();
    if (!p) return null;
    const nome = p.titulo ?? `Rodada ${p.numero}`;
    if (p.diasRestantes === 0) return `${nome}: é hoje!`;
    if (p.diasRestantes === 1) return `${nome}: amanhã.`;
    return `${nome}: começa em ${p.diasRestantes} dias.`;
  });

  protected readonly filteredJogadores = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    let result = this.jogadores();

    if (query) {
      result = result.filter((j) => {
        const haystack = [j.nome, j.nickname, j.comandante, j.deckNome]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      });
    }

    return result;
  });

  protected readonly totalJogadores = computed(() => this.jogadores().length);

  protected readonly totalDecksUnicos = computed(
    () => new Set(this.jogadores().map((j) => j.deckNome).filter(Boolean)).size,
  );

  protected readonly totalCommanders = computed(() => {
    const commanders = new Set(
      this.jogadores()
        .map((j) => j.comandante?.trim().toLowerCase())
        .filter((c): c is string => !!c),
    );
    return commanders.size;
  });

  protected readonly inscricoesAbertas = computed(
    () => this.campeonato()?.statusCode === 'INSCRICOES_ABERTAS',
  );

  protected readonly jaInscrito = computed(() => !!this.checkInStatus()?.jaInscrito);

  protected readonly avisoCheckIn = computed(() => {
    const s = this.checkInStatus();
    if (!s?.jaInscrito || !s.rodadaNumero || !s.prazoCheckIn) return null;
    const prazo = new Date(s.prazoCheckIn);
    const dia = new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      timeZone: 'America/Sao_Paulo',
    }).format(prazo);
    const hora = new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      timeZone: 'America/Sao_Paulo',
    }).format(prazo);
    const limite = `${dia} às ${hora}h`;
    if (s.checkInEncerrado) {
      return s.checkIn
        ? `Check-in da rodada ${s.rodadaNumero} encerrado. Você está confirmado.`
        : `Check-in da rodada ${s.rodadaNumero} encerrado em ${limite}.`;
    }
    return s.checkIn
      ? `Você está confirmado na rodada ${s.rodadaNumero}. Pode cancelar até ${limite}.`
      : `Faça o check-in da rodada ${s.rodadaNumero} até ${limite}.`;
  });

  protected readonly showCheckInButton = computed(() => {
    const status = this.checkInStatus();
    return !!status?.jaInscrito && status.podeCheckIn;
  });

  /**
   * Nick do jogador logado. É único e é o mesmo da inscrição, então serve para
   * achar a mesa e a linha dele na classificação sem endpoint novo.
   */
  protected readonly meuNick = signal<string | null>(null);

  private ehEu(nick: string | null | undefined): boolean {
    const meu = this.meuNick()?.trim().toLowerCase();
    return !!meu && nick?.trim().toLowerCase() === meu;
  }

  protected readonly minhaMesa = computed(
    () => this.rodadaAtiva()?.mesas.find((m) => m.jogadores.some((j) => this.ehEu(j.nickname))) ?? null,
  );

  protected readonly euNaTabela = computed(
    () => this.jogadores().find((j) => this.ehEu(j.nickname)) ?? null,
  );

  protected readonly classificacaoIniciada = computed(() => this.jogadores().some((j) => j.pontos > 0));

  ngOnInit(): void {
    this.lerAbaDaUrl();
    this.carregarCampeonato();
    this.carregarJogadores();
    this.carregarCheckIn();
    this.carregarRodadaAtiva();
    this.carregarProximaRodada();
    this.carregarMeuNick();
  }

  private carregarMeuNick(): void {
    const userId = this.session.getUserId();
    if (!userId) return;
    this.usersService
      .findById(userId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (u) => this.meuNick.set(u.nick),
        error: () => this.meuNick.set(null),
      });
  }

  /** "Ver mesa" do cartão: abre a aba Rodadas na rodada em andamento. */
  protected abrirMinhaMesa(): void {
    const rodada = this.rodadaAtiva();
    if (!rodada) return;
    const fase = rodada.fase ?? 'SUICA';
    const chave = fase === 'SUICA' ? String(rodada.numero) : fase.toLowerCase();
    this.viewMode.set('mesas');
    this.rodadaDaUrl.set(chave);
    this.escreverUrl({ aba: ABA_NA_URL.mesas, rodada: chave });
    document.getElementById('precompeonato-abas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private carregarProximaRodada(): void {
    this.rodadasService.getProximaRodada().subscribe({
      next: (proxima) => this.proximaRodada.set(proxima),
      error: () => this.proximaRodada.set(null),
    });
  }

  protected readonly views: { id: PrecompeonatoViewMode; label: string }[] = [
    { id: 'tabela', label: 'Tabela' },
    { id: 'mesas', label: 'Rodadas' },
    { id: 'jogadores', label: 'Jogadores' },
  ];

  /** Sub-aba de Rodadas pedida pela URL (`?rodada=3`, `?rodada=final`). */
  protected readonly rodadaDaUrl = signal<string | null>(null);

  protected setView(mode: PrecompeonatoViewMode): void {
    this.viewMode.set(mode);
    this.rodadaDaUrl.set(null);
    this.escreverUrl({ aba: mode === 'tabela' ? null : ABA_NA_URL[mode], rodada: null });
  }

  protected onRodadaSelecionada(rodada: string): void {
    this.escreverUrl({ aba: ABA_NA_URL.mesas, rodada });
  }

  /**
   * `?aba=rodadas&rodada=3` abre direto na sub-aba; links do Discord caem no lugar certo.
   * Acompanha a URL também com a página já aberta (ex.: link de notificação).
   */
  private lerAbaDaUrl(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const aba = Object.entries(ABA_NA_URL).find(([, slug]) => slug === params.get('aba'))?.[0];
      this.viewMode.set((aba as PrecompeonatoViewMode | undefined) ?? 'tabela');
      this.rodadaDaUrl.set(aba === 'mesas' ? params.get('rodada') : null);
    });
  }

  /**
   * Troca de aba não cria navegação: substitui a URL atual sem rolar a página
   * nem empilhar histórico (voltar sai do Precompeonato, como esperado).
   */
  private escreverUrl(queryParams: Record<string, string | null>): void {
    const url = this.router
      .createUrlTree([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge' })
      .toString();
    this.location.replaceState(url);
  }

  protected carregarJogadores(): void {
    this.loading.set(true);
    this.error.set(null);

    this.inscricoesService.getJogadoresInscritos().subscribe({
      next: (jogadores) => {
        this.jogadores.set(jogadores);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Não foi possível carregar os jogadores. Tente de novo em instantes.');
        this.loading.set(false);
      },
    });
  }

  protected carregarCheckIn(): void {
    if (!this.session.getToken()) return;

    this.sorteioService.getCheckInStatus().subscribe({
      next: (status) => this.checkInStatus.set(status),
      error: () => this.checkInStatus.set(null),
    });
  }

  protected toggleCheckIn(): void {
    const status = this.checkInStatus();
    if (!status || !status.podeCheckIn || this.checkInLoading()) return;

    this.checkInLoading.set(true);
    const request = status.checkIn
      ? this.sorteioService.cancelCheckIn()
      : this.sorteioService.checkIn();

    request.subscribe({
      next: (next) => {
        this.checkInStatus.set(next);
        this.checkInLoading.set(false);
        this.snackBar.open(
          next.checkIn ? 'Check-in realizado!' : 'Check-in cancelado.',
          'Fechar',
          { duration: 3000 },
        );
      },
      error: (err: HttpErrorResponse) => {
        this.checkInLoading.set(false);
        const message =
          (typeof err.error?.message === 'string' && err.error.message) ||
          'Não foi possível atualizar o check-in.';
        this.snackBar.open(message, 'Fechar', { duration: 5000 });
      },
    });
  }

  protected onSearchChange(value: string): void {
    this.searchQuery.set(value);
  }

  protected abrirInscricao(): void {
    if (this.campeonato()?.statusCode !== 'INSCRICOES_ABERTAS') return;
    this.inscricaoAberta.set(true);
  }

  private carregarCampeonato(): void {
    this.http.get<CampeonatoAtual>(`${API_URL}/precompeonato/atual`).subscribe({
      next: (c) => {
        this.campeonato.set(c);
        this.campeonatoLoading.set(false);
      },
      error: () => {
        this.campeonato.set(null);
        this.campeonatoLoading.set(false);
      },
    });
  }

  protected fecharInscricao(): void {
    this.inscricaoAberta.set(false);
  }

  protected onInscricaoEnviada(): void {
    this.inscricaoAberta.set(false);
    this.carregarJogadores();
    this.carregarCheckIn();
  }

  private carregarRodadaAtiva(): void {
    this.rodadasService.getRodadaAtual().subscribe({
      next: (rodada) => {
        if (rodada && rodada.ativa && !rodada.finalizada) {
          this.rodadaAtiva.set(rodada);
        } else {
          this.rodadaAtiva.set(null);
        }
        this.rodadaAtivaCarregada.set(true);
      },
      error: () => {
        this.rodadaAtiva.set(null);
        this.rodadaAtivaCarregada.set(true);
      },
    });
  }

}
