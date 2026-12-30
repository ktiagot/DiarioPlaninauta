import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';

import { JogadorInscrito } from '../../../core/inscricoes/inscricoes.models';
import { CampeonatoOpcao, RankingService } from '../../../core/ranking/ranking.service';
import { EstadoErroComponent } from '../../../shared/estado-erro/estado-erro';
import { SkeletonComponent } from '../../../shared/skeleton/skeleton';
import {
  CLASSIF_FINAL_DIRETO_ATE,
  CLASSIF_PLAYOFF_ATE,
  CLASSIF_SEMIFINAL_ATE,
  TOTAL_RODADAS_SUICAS,
  ZonaClassificacao,
  zonaClassificacao,
} from './classificacao.constants';

/** Linha divisória entre zonas, inserida na tabela logo abaixo do último jogador da zona. */
interface LinhaCorte {
  corte: true;
  texto: string;
  zona: Exclude<ZonaClassificacao, null>;
}

type LinhaTabela = JogadorInscrito | LinhaCorte;

const CORTES: { ate: number; zona: Exclude<ZonaClassificacao, null>; texto: string }[] = [
  { ate: CLASSIF_FINAL_DIRETO_ATE, zona: 'final', texto: 'Acima: vaga direta na final' },
  { ate: CLASSIF_SEMIFINAL_ATE, zona: 'semifinal', texto: `Acima: semifinais (até o ${CLASSIF_SEMIFINAL_ATE}º)` },
  { ate: CLASSIF_PLAYOFF_ATE, zona: 'playoff', texto: `Acima: repescagem (até o ${CLASSIF_PLAYOFF_ATE}º)` },
];

const ROTULO_ZONA: Record<Exclude<ZonaClassificacao, null>, string> = {
  final: 'vaga direta na final',
  semifinal: 'zona da semifinal',
  playoff: 'zona da repescagem',
};

// Valores especiais do seletor de campeonato.
const FILTRO_ATUAL = 'atual';
const FILTRO_GERAL = 'geral';

@Component({
  selector: 'app-precompeonato-tabela',
  imports: [
    EstadoErroComponent,
    FormsModule,
    MatButtonModule,
    FaIconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    SkeletonComponent,
  ],
  templateUrl: './precompeonato-tabela.html',
  styleUrl: './precompeonato-tabela.scss',
})
export class PrecompeonatoTabelaComponent implements OnInit {
  readonly jogadores = input.required<JogadorInscrito[]>();
  /** Nick do jogador logado, para destacar a linha dele. */
  readonly meuNick = input<string | null>(null);

  private readonly rankingService = inject(RankingService);

  protected readonly faMagnifyingGlass = faMagnifyingGlass;
  protected readonly SEMIFINAL_ATE = CLASSIF_SEMIFINAL_ATE;
  protected readonly PLAYOFF_ATE = CLASSIF_PLAYOFF_ATE;
  protected readonly TOTAL_SUICAS = TOTAL_RODADAS_SUICAS;
  /** Zonas de mata-mata só valem para o campeonato atual. */
  protected readonly mostrarZonas = computed(() => this.filtroCampeonato() === FILTRO_ATUAL);
  protected readonly searchQuery = signal('');

  protected readonly FILTRO_ATUAL = FILTRO_ATUAL;
  protected readonly FILTRO_GERAL = FILTRO_GERAL;
  protected readonly filtroCampeonato = signal<string>(FILTRO_ATUAL);
  protected readonly campeonatos = signal<CampeonatoOpcao[]>([]);
  protected readonly carregandoRanking = signal(false);
  protected readonly erroRanking = signal<string | null>(null);
  // Jogadores carregados de outro campeonato / geral (null = usar input do pai).
  private readonly jogadoresFiltrados = signal<JogadorInscrito[] | null>(null);

  ngOnInit(): void {
    this.rankingService.listarCampeonatos().subscribe({
      next: (lista) => this.campeonatos.set(lista),
      error: () => this.campeonatos.set([]),
    });
  }

  protected onFiltroChange(valor: string): void {
    this.filtroCampeonato.set(valor);
    this.erroRanking.set(null);

    if (valor === FILTRO_ATUAL) {
      this.jogadoresFiltrados.set(null); // volta a usar o input do pai
      return;
    }

    this.carregandoRanking.set(true);
    const campeonatoId = valor === FILTRO_GERAL ? undefined : valor;
    this.rankingService.buscarRanking(campeonatoId).subscribe({
      next: (lista) => {
        this.jogadoresFiltrados.set(lista);
        this.carregandoRanking.set(false);
      },
      error: () => {
        this.jogadoresFiltrados.set([]);
        this.erroRanking.set('Não foi possível carregar a classificação deste campeonato.');
        this.carregandoRanking.set(false);
      },
    });
  }

  private readonly jogadoresBase = computed(
    () => this.jogadoresFiltrados() ?? this.jogadores(),
  );

  /** Jogadores do campeonato escolhido, antes da busca. */
  protected readonly totalBase = computed(() => this.jogadoresBase().length);

  protected readonly buscaAtiva = computed(() => !!this.searchQuery().trim());

  /** Antes da Rodada 1 terminar todo mundo tem 0 ponto e a ordem ainda não diz nada. */
  protected readonly classificacaoIniciada = computed(() => this.jogadoresBase().some((j) => j.pontos > 0));

  protected readonly displayedColumns: string[] = [
    'posicao',
    'jogador',
    'comandante',
    'pontos',
    'eliminacoes',
    'pc',
    'opc',
  ];

  protected readonly dataSource = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const jogadores = this.jogadoresBase();

    if (!query) return jogadores;

    return jogadores.filter((j) => this.matchesSearch(j, query));
  });

  /**
   * Linhas da tabela: jogadores e, entre as zonas, uma linha de corte com texto
   * (a zona não depende só da cor). Sem cortes ao buscar ou fora do campeonato
   * atual, e só quando há alguém abaixo do corte.
   */
  protected readonly linhas = computed<LinhaTabela[]>(() => {
    const jogadores = this.dataSource();
    if (!this.mostrarZonas() || this.searchQuery().trim()) return jogadores;

    const linhas: LinhaTabela[] = [];
    jogadores.forEach((jogador, i) => {
      linhas.push(jogador);
      const proximo = jogadores[i + 1];
      if (!proximo) return;
      const corte = CORTES.find((c) => jogador.ranking <= c.ate && proximo.ranking > c.ate);
      if (corte) linhas.push({ corte: true, texto: corte.texto, zona: corte.zona });
    });
    return linhas;
  });

  protected readonly ehCorte = (_: number, linha: LinhaTabela): boolean => 'corte' in linha;

  protected ehEu(jogador: JogadorInscrito): boolean {
    const nick = this.meuNick()?.trim().toLowerCase();
    return !!nick && jogador.nickname?.trim().toLowerCase() === nick;
  }

  /** Zona por extenso para leitor de tela (a cor da linha é só reforço visual). */
  protected rotuloZona(jogador: JogadorInscrito): string | null {
    if (!this.mostrarZonas()) return null;
    const zona = zonaClassificacao(jogador.ranking);
    return zona ? ROTULO_ZONA[zona] : null;
  }

  protected onSearchChange(value: string): void {
    this.searchQuery.set(value);
  }

  protected displayNome(jogador: JogadorInscrito): string {
    return jogador.nickname ? `${jogador.nome} (${jogador.nickname})` : jogador.nome;
  }

  protected rowHighlightClass(jogador: JogadorInscrito): string {
    const classes: string[] = [];
    if (this.ehEu(jogador)) classes.push('precompeonato-tabela__row--eu');
    if (this.mostrarZonas()) {
      const zona = zonaClassificacao(jogador.ranking);
      if (zona === 'final') classes.push('precompeonato-tabela__row--primeiro');
      if (zona === 'semifinal') classes.push('precompeonato-tabela__row--secundario');
      if (zona === 'playoff') classes.push('precompeonato-tabela__row--playoff');
    }
    return classes.join(' ');
  }

  private matchesSearch(jogador: JogadorInscrito, query: string): boolean {
    const haystack = [
      String(jogador.ranking),
      `#${jogador.ranking}`,
      jogador.nome,
      jogador.nickname,
      this.displayNome(jogador),
      jogador.comandante,
      String(jogador.pontos),
      String(jogador.eliminacoes),
      String(jogador.pc ?? ''),
      String(jogador.opc ?? ''),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  }
}
