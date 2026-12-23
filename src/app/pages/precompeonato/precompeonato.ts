import { SkeletonComponent } from '../../shared/skeleton/skeleton';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import {
  faCheck,
  faLayerGroup,
  faMagnifyingGlass,
  faTableCells,
  faTableList,
  faUserCheck,
  faUserGroup,
  faUserPlus,
  faWandSparkles,
} from '@fortawesome/free-solid-svg-icons';

import { API_URL, bannerSrc } from '../../core/config/api.config';
import { SessionService } from '../../core/auth/session.service';
import { JogadorInscrito } from '../../core/inscricoes/inscricoes.models';
import { InscricoesService } from '../../core/inscricoes/inscricoes.service';
import { ProximaRodada, Rodada } from '../../core/rodadas/rodadas.models';
import { RodadasService } from '../../core/rodadas/rodadas.service';
import { CheckInStatus } from '../../core/sorteio/sorteio.models';
import { SorteioService } from '../../core/sorteio/sorteio.service';
import { MesasComponent } from '../mesas/mesas';
import { InscricaoFormComponent } from './inscricao-form/inscricao-form';
import { JogadorCardComponent } from './jogador-card/jogador-card';
import { ChaveMataMataComponent } from './chave-mata-mata/chave-mata-mata';
import { PrecompeonatoTabelaComponent } from './precompeonato-tabela/precompeonato-tabela';

type PrecompeonatoViewMode = 'jogadores' | 'mesas' | 'tabela' | 'chave';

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
    SkeletonComponent,
    FormsModule,
    FaIconComponent,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    JogadorCardComponent,
    InscricaoFormComponent,
    MesasComponent,
    PrecompeonatoTabelaComponent,
    ChaveMataMataComponent,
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

  protected readonly bannerSrc = bannerSrc;

  protected readonly faTableCells = faTableCells;
  protected readonly faTableList = faTableList;
  protected readonly faUserGroup = faUserGroup;
  protected readonly faUserPlus = faUserPlus;
  protected readonly faLayerGroup = faLayerGroup;
  protected readonly faWandSparkles = faWandSparkles;
  protected readonly faMagnifyingGlass = faMagnifyingGlass;
  protected readonly faUserCheck = faUserCheck;
  protected readonly faCheck = faCheck;

  protected readonly viewMode = signal<PrecompeonatoViewMode>('jogadores');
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

  protected readonly isAdmin = computed(() => {
    this.session.authRevision();
    return this.session.isAdmin();
  });

  protected readonly ctaMesasLabel = computed(() =>
    this.viewMode() === 'mesas' ? 'Ver Planeswalkers' : 'Ver Mesas da Rodada Atual',
  );

  protected readonly ctaMesasIcon = computed(() =>
    this.viewMode() === 'mesas' ? this.faUserGroup : this.faTableCells,
  );

  protected readonly ctaTabelaLabel = computed(() =>
    this.viewMode() === 'tabela' ? 'Ver Planeswalkers' : 'Ver tabela',
  );

  protected readonly ctaTabelaIcon = computed(() =>
    this.viewMode() === 'tabela' ? this.faUserGroup : this.faTableList,
  );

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

  ngOnInit(): void {
    this.carregarCampeonato();
    this.carregarJogadores();
    this.carregarCheckIn();
    this.carregarRodadaAtiva();
    this.carregarProximaRodada();
  }

  private carregarProximaRodada(): void {
    this.rodadasService.getProximaRodada().subscribe({
      next: (proxima) => this.proximaRodada.set(proxima),
      error: () => this.proximaRodada.set(null),
    });
  }

  protected readonly views: { id: PrecompeonatoViewMode; label: string }[] = [
    { id: 'jogadores', label: 'Jogadores' },
    { id: 'mesas', label: 'Mesas' },
    { id: 'tabela', label: 'Tabela' },
    { id: 'chave', label: 'Mata-mata' },
  ];

  protected setView(mode: PrecompeonatoViewMode): void {
    this.viewMode.set(mode);
  }

  protected toggleMesasView(): void {
    this.viewMode.update((mode) => (mode === 'mesas' ? 'jogadores' : 'mesas'));
  }

  protected toggleChaveView(): void {
    this.viewMode.update((mode) => (mode === 'chave' ? 'jogadores' : 'chave'));
  }

  protected toggleTabelaView(): void {
    this.viewMode.update((mode) => (mode === 'tabela' ? 'jogadores' : 'tabela'));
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
        this.error.set(err.message ?? 'Erro ao carregar jogadores.');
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
      },
      error: () => this.rodadaAtiva.set(null),
    });
  }

}
