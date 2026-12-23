import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';

import {
  AnuncioStatus,
  DenunciaDetalhe,
  DenunciaItem,
  DenunciaMotivo,
  DenunciaStatus,
  MOTIVOS_DENUNCIA,
  ROTULO_CONDICAO,
  ROTULO_DENUNCIA_STATUS,
  ROTULO_MOTIVO,
  ROTULO_STATUS,
  formatarMesAno,
  formatarPreco,
  hostDoLink,
} from '../../../core/bazar/bazar.models';
import { BazarService } from '../../../core/bazar/bazar.service';
import { bannerSrc } from '../../../core/config/api.config';
import { artUrl } from '../../../core/scryfall/scryfall-art';
import { mensagemErro } from '../../../core/util/data-hora';
import { TagsUsuarioComponent } from '../../bazar/tags-usuario/tags-usuario';

type FiltroStatus = DenunciaStatus | '';

/** Motivos que costumam pedir a retirada do anúncio. */
const GRAVES: DenunciaMotivo[] = ['GOLPE', 'OFENSIVO'];

@Component({
  selector: 'app-admin-denuncias',
  imports: [DatePipe, FormsModule, RouterLink, MatIconModule, TagsUsuarioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-denuncias.html',
  styleUrl: './admin-denuncias.scss',
})
export class AdminDenunciasComponent {
  private readonly bazar = inject(BazarService);
  private readonly snack = inject(MatSnackBar);
  private readonly route = inject(ActivatedRoute);

  protected readonly motivos = MOTIVOS_DENUNCIA;
  protected readonly filtros: { valor: FiltroStatus; rotulo: string }[] = [
    { valor: 'ABERTA', rotulo: 'Abertas' },
    { valor: 'PROCEDENTE', rotulo: 'Procedentes' },
    { valor: 'IMPROCEDENTE', rotulo: 'Improcedentes' },
    { valor: '', rotulo: 'Todas' },
  ];

  protected readonly filtroStatus = signal<FiltroStatus>('ABERTA');
  protected readonly filtroMotivo = signal<DenunciaMotivo | ''>('');
  protected readonly itens = signal<DenunciaItem[]>([]);
  protected readonly contagem = signal<Record<DenunciaStatus, number>>({ ABERTA: 0, PROCEDENTE: 0, IMPROCEDENTE: 0 });
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);

  // painel
  protected readonly selecionadaId = signal<string | null>(null);
  protected readonly detalhe = signal<DenunciaDetalhe | null>(null);
  protected readonly carregandoDetalhe = signal(false);
  protected readonly resolucao = signal('');
  protected readonly removerAnuncio = signal(false);
  protected readonly enviando = signal(false);

  protected readonly totalGeral = computed(() => {
    const c = this.contagem();
    return c.ABERTA + c.PROCEDENTE + c.IMPROCEDENTE;
  });

  /** Outras denúncias abertas que fecham junto se o anúncio sair do ar. */
  protected readonly outrasAbertas = computed(
    () => this.detalhe()?.anuncio.outrasDenuncias.filter((o) => o.status === 'ABERTA').length ?? 0,
  );

  private readonly fecharBtn = viewChild<ElementRef<HTMLButtonElement>>('fecharBtn');

  constructor() {
    effect(() => this.fecharBtn()?.nativeElement.focus());
    // ?denuncia=<id> abre direto (link da notificação)
    const inicial = this.route.snapshot.queryParamMap.get('denuncia');
    if (inicial) this.abrir(inicial);
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.bazar.denunciasAdmin({ status: this.filtroStatus(), motivo: this.filtroMotivo() }).subscribe({
      next: (r) => {
        this.itens.set(r.itens);
        this.contagem.set(r.contagem);
        this.carregando.set(false);
      },
      error: (err) => {
        this.erro.set(mensagemErro(err, 'Não foi possível carregar as denúncias.'));
        this.carregando.set(false);
      },
    });
  }

  protected escolherStatus(s: FiltroStatus): void {
    this.filtroStatus.set(s);
    this.carregar();
  }

  protected escolherMotivo(m: DenunciaMotivo | ''): void {
    this.filtroMotivo.set(m);
    this.carregar();
  }

  protected abrir(id: string): void {
    this.selecionadaId.set(id);
    this.detalhe.set(null);
    this.resolucao.set('');
    this.removerAnuncio.set(false);
    this.carregandoDetalhe.set(true);
    this.bazar.denunciaAdmin(id).subscribe({
      next: (d) => {
        this.detalhe.set(d);
        this.carregandoDetalhe.set(false);
      },
      error: (err) => {
        this.carregandoDetalhe.set(false);
        this.selecionadaId.set(null);
        this.snack.open(mensagemErro(err, 'Não foi possível abrir a denúncia.'), 'OK', { duration: 5000 });
      },
    });
  }

  protected fechar(): void {
    this.selecionadaId.set(null);
    this.detalhe.set(null);
  }

  /** Ao marcar procedente num motivo grave, já sugere tirar do ar. */
  protected sugerirRemocao(d: DenunciaDetalhe): boolean {
    return GRAVES.includes(d.motivo) && d.anuncio.status !== 'REMOVIDO';
  }

  protected analisar(decisao: 'PROCEDENTE' | 'IMPROCEDENTE'): void {
    const d = this.detalhe();
    const resolucao = this.resolucao().trim();
    if (!d || resolucao.length < 5 || this.enviando()) return;
    const remover = decisao === 'PROCEDENTE' && this.removerAnuncio() && d.anuncio.status !== 'REMOVIDO';
    this.enviando.set(true);
    this.bazar.analisarDenuncia(d.id, { decisao, resolucao, removerAnuncio: remover }).subscribe({
      next: (r) => {
        this.enviando.set(false);
        const extra = r.encerradas > 1 ? ` ${r.encerradas} denúncias encerradas.` : '';
        this.snack.open(
          (r.anuncioRemovido ? 'Anúncio tirado do ar e vendedor avisado.' : 'Análise registrada.') + extra,
          'OK',
          { duration: 5000 },
        );
        this.carregar();
        this.abrir(d.id);
      },
      error: (err) => {
        this.enviando.set(false);
        this.snack.open(mensagemErro(err, 'Não foi possível registrar a análise.'), 'OK', { duration: 6000 });
      },
    });
  }

  // ── formatação ──
  protected preco(c: number): string {
    return formatarPreco(c);
  }

  protected rotuloMotivo(m: string): string {
    return ROTULO_MOTIVO[m] ?? m;
  }

  protected rotuloStatus(s: DenunciaStatus): string {
    return ROTULO_DENUNCIA_STATUS[s];
  }

  protected rotuloAnuncio(s: AnuncioStatus): string {
    return ROTULO_STATUS[s];
  }

  protected rotuloCondicao(c: string): string {
    return ROTULO_CONDICAO[c] ?? c;
  }

  protected mesAno(iso: string): string {
    return formatarMesAno(iso);
  }

  protected host(link: string): string {
    return hostDoLink(link);
  }

  protected foto(url: string | null): string | null {
    return bannerSrc(url);
  }

  /** Foto do vendedor ou, sem foto, a arte do comandante. */
  protected capa(a: { capaUrl: string | null; comandante: { nome: string } | null }): string | null {
    if (a.capaUrl) return bannerSrc(a.capaUrl);
    return a.comandante ? artUrl(a.comandante.nome) : null;
  }

  protected esconder(ev: Event): void {
    (ev.target as HTMLElement).style.visibility = 'hidden';
  }

  protected telefone(t: string): string {
    const d = (t ?? '').replace(/\D/g, '');
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return t || '-';
  }
}
