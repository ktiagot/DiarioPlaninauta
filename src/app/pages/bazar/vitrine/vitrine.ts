import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, of, switchMap, tap } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import {
  AnuncioCondicao,
  AnuncioResumo,
  CONDICOES,
  DETALHES_BAZAR,
  FiltrosBazar,
  OrdemBazar,
  ROTULO_DETALHE,
} from '../../../core/bazar/bazar.models';
import { BazarService } from '../../../core/bazar/bazar.service';
import { manaSymbolUrl } from '../../../core/scryfall/scryfall-art';
import { mensagemErro } from '../../../core/util/data-hora';
import { EstadoErroComponent } from '../../../shared/estado-erro/estado-erro';
import { AnuncioCardComponent } from '../anuncio-card/anuncio-card';

const CORES = [
  { s: 'W', nome: 'Branco' },
  { s: 'U', nome: 'Azul' },
  { s: 'B', nome: 'Preto' },
  { s: 'R', nome: 'Vermelho' },
  { s: 'G', nome: 'Verde' },
];

@Component({
  selector: 'app-bazar-vitrine',
  imports: [FormsModule, RouterLink, MatIconModule, AnuncioCardComponent, EstadoErroComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vitrine.html',
  styleUrl: './vitrine.scss',
})
export class BazarVitrineComponent {
  private readonly bazar = inject(BazarService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  protected readonly coresOpcoes = CORES;
  protected readonly detalhesOpcoes = DETALHES_BAZAR.map((d) => ({ valor: d, rotulo: ROTULO_DETALHE[d] }));
  protected readonly condicoesOpcoes = CONDICOES;
  protected readonly logado = computed(() => this.session.isAuthenticated());

  // filtros
  protected readonly busca = signal('');
  protected readonly ordem = signal<OrdemBazar>('recentes');
  protected readonly cores = signal<string[]>([]);
  protected readonly detalhes = signal<string[]>([]);
  protected readonly condicoes = signal<AnuncioCondicao[]>([]);
  protected readonly precoMin = signal<number | null>(null);
  protected readonly precoMax = signal<number | null>(null);
  protected readonly incluirVendidos = signal(false);
  protected readonly painelAberto = signal(false);

  protected readonly anuncios = signal<AnuncioResumo[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  private readonly recarga = signal(0);

  protected readonly totalAtivos = computed(() => this.anuncios().filter((a) => a.status === 'ATIVO').length);

  protected readonly filtrosAtivos = computed(
    () =>
      this.cores().length +
      this.detalhes().length +
      this.condicoes().length +
      (this.precoMin() != null ? 1 : 0) +
      (this.precoMax() != null ? 1 : 0) +
      (this.incluirVendidos() ? 1 : 0),
  );

  private readonly filtros = computed<FiltrosBazar & { _r: number }>(() => ({
    q: this.busca(),
    ordem: this.ordem(),
    cores: this.cores().join(''),
    detalhes: this.detalhes(),
    condicao: this.condicoes(),
    precoMin: this.precoMin() != null ? Math.round(this.precoMin()! * 100) : undefined,
    precoMax: this.precoMax() != null ? Math.round(this.precoMax()! * 100) : undefined,
    incluirVendidos: this.incluirVendidos(),
    _r: this.recarga(),
  }));

  constructor() {
    toObservable(this.filtros)
      .pipe(
        debounceTime(220),
        tap(() => {
          this.carregando.set(true);
          this.erro.set(null);
        }),
        switchMap((f) =>
          this.bazar.listar(f).pipe(
            catchError((err) => {
              this.erro.set(mensagemErro(err, 'Não foi possível carregar a Feira do Rolo.'));
              return of<AnuncioResumo[]>([]);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((lista) => {
        this.anuncios.set(lista);
        this.carregando.set(false);
      });
  }

  protected manaUrl(s: string): string {
    return manaSymbolUrl(s);
  }

  protected alternar<T>(sinal: { (): T[]; update(fn: (v: T[]) => T[]): void }, valor: T): void {
    sinal.update((lista) => (lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor]));
  }

  protected numero(valor: string | number | null): number | null {
    if (valor === null || valor === '') return null;
    const n = Number(valor);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  protected limparFiltros(): void {
    this.cores.set([]);
    this.detalhes.set([]);
    this.condicoes.set([]);
    this.precoMin.set(null);
    this.precoMax.set(null);
    this.incluirVendidos.set(false);
    this.busca.set('');
  }

  protected tentarDeNovo(): void {
    this.recarga.update((v) => v + 1);
  }

  protected anunciar(): void {
    if (this.logado()) {
      this.router.navigate(['/feira-do-rolo/anunciar']);
    } else {
      this.router.navigate(['/login'], { queryParams: { voltar: '/feira-do-rolo/anunciar' } });
    }
  }
}
