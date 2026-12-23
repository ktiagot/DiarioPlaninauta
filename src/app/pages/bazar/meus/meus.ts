import { DatePipe, formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import {
  AnuncioStatus,
  MeuAnuncio,
  MinhaCompra,
  MotivoRecusaCompra,
  ROTULO_STATUS,
  formatarPreco,
  podeResponderCompra,
} from '../../../core/bazar/bazar.models';
import { BazarService } from '../../../core/bazar/bazar.service';
import { bannerSrc } from '../../../core/config/api.config';
import { artUrl } from '../../../core/scryfall/scryfall-art';
import { mensagemErro } from '../../../core/util/data-hora';
import { EstadoErroComponent } from '../../../shared/estado-erro/estado-erro';
import { MotivoRecusaComponent } from '../motivo-recusa/motivo-recusa';

type Filtro = 'abertos' | 'VENDIDO' | 'REMOVIDO';

@Component({
  selector: 'app-bazar-meus',
  imports: [DatePipe, FormsModule, RouterLink, MatIconModule, EstadoErroComponent, MotivoRecusaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './meus.html',
  styleUrl: './meus.scss',
})
export class BazarMeusComponent {
  private readonly bazar = inject(BazarService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  protected readonly anuncios = signal<MeuAnuncio[]>([]);
  protected readonly compras = signal<MinhaCompra[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly ocupadoId = signal<string | null>(null);
  protected readonly filtro = signal<Filtro>('abertos');
  protected readonly abertoId = signal<string | null>(null);
  /** Compra em que cliquei "Não comprei" (mostra os motivos). */
  protected readonly recusandoId = signal<string | null>(null);

  // diálogo de venda
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogoVenda');
  protected readonly vendendo = signal<MeuAnuncio | null>(null);
  protected readonly compradorEscolhido = signal<string>('');

  protected readonly contagem = computed(() => {
    const a = this.anuncios();
    return {
      abertos: a.filter((x) => x.status === 'ATIVO' || x.status === 'PAUSADO').length,
      VENDIDO: a.filter((x) => x.status === 'VENDIDO').length,
      REMOVIDO: a.filter((x) => x.status === 'REMOVIDO').length,
    };
  });

  protected readonly lista = computed(() => {
    const f = this.filtro();
    return this.anuncios().filter((a) =>
      f === 'abertos' ? a.status === 'ATIVO' || a.status === 'PAUSADO' : a.status === f,
    );
  });

  protected readonly comprasPendentes = computed(() =>
    this.compras().filter((c) => !c.compraConfirmadaEm && podeResponderCompra(c.vendidoEm)),
  );
  protected readonly comprasConfirmadas = computed(() => this.compras().filter((c) => !!c.compraConfirmadaEm));

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.bazar.meus().subscribe({
      next: (r) => {
        this.anuncios.set(r.anuncios);
        this.compras.set(r.compras);
        this.carregando.set(false);
        const vender = this.route.snapshot.queryParamMap.get('vender');
        if (vender) {
          const a = r.anuncios.find((x) => x.id === vender);
          this.router.navigate([], { queryParams: {}, replaceUrl: true });
          if (a && (a.status === 'ATIVO' || a.status === 'PAUSADO' || this.vendaPendente(a))) setTimeout(() => this.abrirVenda(a));
        }
      },
      error: (err) => {
        this.erro.set(mensagemErro(err, 'Não foi possível carregar seus anúncios.'));
        this.carregando.set(false);
      },
    });
  }

  protected capa(a: { comandante: { nome: string } | null; capaUrl: string | null }): string | null {
    return bannerSrc(a.capaUrl) ?? (a.comandante ? artUrl(a.comandante.nome) : null);
  }

  protected preco(c: number): string {
    return formatarPreco(c);
  }

  protected rotuloStatus(s: AnuncioStatus): string {
    return ROTULO_STATUS[s];
  }

  protected foto(url: string | null): string | null {
    return bannerSrc(url);
  }

  protected situacao(a: MeuAnuncio): string {
    const data = `Publicado em ${formatDate(a.createdAt, "dd/MM/yyyy", "en-US")}`;
    if (a.status !== "VENDIDO") return data + ".";
    if (!a.comprador) return `${data}. Vendido fora do portal.`;
    const conf = a.compraConfirmadaEm
      ? "compra confirmada"
      : a.compraExpiradaEm
        ? "não confirmou no prazo de 7 dias"
        : "aguardando confirmação";
    return `${data}. Vendido para ${a.comprador.nick} (${conf}).`;
  }

  protected alternarInteressados(id: string): void {
    this.abertoId.update((v) => (v === id ? null : id));
  }

  protected alterarStatus(a: MeuAnuncio, acao: 'pausar' | 'reativar'): void {
    this.executar(a.id, this.bazar.alterarStatus(a.id, acao), acao === 'pausar' ? 'Anúncio pausado.' : 'Anúncio reativado.');
  }

  protected responderCompra(c: MinhaCompra, confirmar: boolean, motivo?: MotivoRecusaCompra): void {
    this.recusandoId.set(null);
    this.executar(c.id, this.bazar.responderCompra(c.id, confirmar, motivo), confirmar ? 'Compra confirmada.' : 'Avisamos o vendedor.');
  }

  /** Vendido para alguém do portal e ainda sem confirmação: dá para trocar o comprador ou desfazer. */
  protected vendaPendente(a: MeuAnuncio): boolean {
    return a.status === 'VENDIDO' && !a.compraConfirmadaEm;
  }

  protected desfazerVenda(a: MeuAnuncio): void {
    this.executar(a.id, this.bazar.cancelarVenda(a.id), 'Venda desfeita. O anúncio voltou para a Feira do Rolo.');
  }

  // ── venda ──
  protected abrirVenda(a: MeuAnuncio): void {
    this.vendendo.set(a);
    this.compradorEscolhido.set(a.comprador?.id ?? a.interessados[0]?.id ?? 'fora');
    this.dialogo()?.nativeElement.showModal();
  }

  protected fecharVenda(): void {
    this.dialogo()?.nativeElement.close();
  }

  /** Clique no fundo escuro fecha. Sem retorno: um `false` viraria preventDefault e cancelaria o submit. */
  protected cliqueFundo(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.fecharVenda();
  }

  protected confirmarVenda(): void {
    const a = this.vendendo();
    if (!a) return;
    const comprador = this.compradorEscolhido();
    this.fecharVenda();
    this.executar(
      a.id,
      this.bazar.marcarVendido(a.id, comprador === 'fora' ? undefined : comprador),
      comprador === 'fora' ? 'Marcado como vendido.' : 'Vendido! O comprador vai confirmar pelo portal.',
    );
  }

  private executar(id: string, obs: Observable<unknown>, ok: string): void {
    if (this.ocupadoId()) return;
    this.ocupadoId.set(id);
    obs.subscribe({
      next: () => {
        this.ocupadoId.set(null);
        this.snack.open(ok, 'OK', { duration: 4000 });
        this.carregar();
      },
      error: (err) => {
        this.ocupadoId.set(null);
        this.snack.open(mensagemErro(err, 'Não foi possível concluir.'), 'OK', { duration: 6000 });
      },
    });
  }
}
