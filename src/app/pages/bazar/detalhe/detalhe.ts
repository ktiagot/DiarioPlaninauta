import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { SessionService } from '../../../core/auth/session.service';
import {
  AnuncioDetalhe,
  DenunciaMotivo,
  MOTIVOS_DENUNCIA,
  ROTULO_MOTIVO,
  ROTULO_CONDICAO,
  ROTULO_DETALHE,
  ROTULO_STATUS,
  formatarMesAno,
  formatarPreco,
  hostDoLink,
  MotivoRecusaCompra,
  podeResponderCompra,
  subtituloAnuncio,
} from '../../../core/bazar/bazar.models';
import { BazarService } from '../../../core/bazar/bazar.service';
import { bannerSrc } from '../../../core/config/api.config';
import { artUrl, degradeIdentidade } from '../../../core/scryfall/scryfall-art';
import { mensagemErro } from '../../../core/util/data-hora';
import { EstadoErroComponent } from '../../../shared/estado-erro/estado-erro';
import { ManaPipsComponent } from '../../../shared/mana-pips/mana-pips';
import { AnuncioCardComponent } from '../anuncio-card/anuncio-card';
import { FotoGaleria, GaleriaComponent } from '../galeria/galeria';
import { TagsUsuarioComponent } from '../tags-usuario/tags-usuario';
import { MotivoRecusaComponent } from '../motivo-recusa/motivo-recusa';

@Component({
  selector: 'app-bazar-detalhe',
  imports: [
    MotivoRecusaComponent,
    DatePipe,
    FormsModule,
    RouterLink,
    MatIconModule,
    ManaPipsComponent,
    GaleriaComponent,
    AnuncioCardComponent,
    EstadoErroComponent,
    TagsUsuarioComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalhe.html',
  styleUrl: './detalhe.scss',
})
export class BazarDetalheComponent {
  private readonly bazar = inject(BazarService);
  private readonly session = inject(SessionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  protected readonly anuncio = signal<AnuncioDetalhe | null>(null);
  protected readonly subtitulo = subtituloAnuncio;
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly logado = computed(() => this.session.isAuthenticated());
  private id = '';

  // denúncia
  protected readonly motivos = MOTIVOS_DENUNCIA;
  protected readonly denunciaAberta = signal(false);
  protected readonly motivoDenuncia = signal<DenunciaMotivo | null>(null);
  protected readonly comentarioDenuncia = signal('');
  protected readonly enviandoDenuncia = signal(false);

  /** Logado, não é o dono e o anúncio está visível ao público. */
  protected readonly podeDenunciar = computed(() => {
    const a = this.anuncio();
    return !!a && this.logado() && !a.souDono && (a.status === 'ATIVO' || a.status === 'VENDIDO');
  });

  protected readonly hostLista = computed(() => hostDoLink(this.anuncio()?.linkListaCartas ?? ''));

  /** "23 de dezembro de 2026" + "hoje", "ontem", "há 5 dias"... */
  protected readonly publicado = computed(() => {
    const iso = this.anuncio()?.createdAt;
    if (!iso) return { data: '', relativo: '' };
    const d = new Date(iso);
    const data = d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
    const inicio = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const dias = Math.round((inicio(new Date()) - inicio(d)) / 86_400_000);
    let relativo: string;
    if (dias <= 0) relativo = 'hoje';
    else if (dias === 1) relativo = 'ontem';
    else if (dias < 30) relativo = `há ${dias} dias`;
    else if (dias < 60) relativo = 'há 1 mês';
    else if (dias < 365) relativo = `há ${Math.floor(dias / 30)} meses`;
    else relativo = Math.floor(dias / 365) === 1 ? 'há 1 ano' : `há ${Math.floor(dias / 365)} anos`;
    return { data, relativo };
  });

  protected readonly preco = computed(() => formatarPreco(this.anuncio()?.preco ?? 0));
  protected readonly condicao = computed(() => ROTULO_CONDICAO[this.anuncio()?.condicao ?? ''] ?? '');
  protected readonly statusRotulo = computed(() => {
    const s = this.anuncio()?.status;
    return s ? ROTULO_STATUS[s] : '';
  });
  protected readonly degrade = computed(() => degradeIdentidade(this.anuncio()?.cores ?? ''));
  protected readonly detalhes = computed(() =>
    (this.anuncio()?.detalhes ?? []).map((d) => ({ valor: d, rotulo: ROTULO_DETALHE[d] ?? d })),
  );
  protected readonly local = computed(() => {
    const a = this.anuncio();
    return a ? [a.cidade, a.estado].filter(Boolean).join(' - ') : '';
  });

  protected readonly fotos = computed<FotoGaleria[]>(() => {
    const a = this.anuncio();
    if (!a) return [];
    const nome = a.titulo;
    const enviadas = a.fotos.map((f, i) => ({ url: bannerSrc(f.url)!, legenda: `${nome}, foto ${i + 1}` }));
    if (enviadas.length) return enviadas;
    return a.comandante ? [{ url: artUrl(a.comandante.nome), legenda: `Arte de ${a.comandante.nome}` }] : [];
  });

  protected readonly fotoVendedor = computed(() => bannerSrc(this.anuncio()?.vendedorPerfil?.foto));

  /** Comprador indicado precisa responder. */
  protected readonly aguardandoMinhaConfirmacao = computed(() => {
    const a = this.anuncio();
    return !!a && a.souComprador && a.status === 'VENDIDO' && !a.compraConfirmadaEm && podeResponderCompra(a.vendidoEm);
  });
  protected readonly recusando = signal(false);

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      this.id = p.get('id') ?? '';
      this.carregar();
    });
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.bazar.detalhe(this.id).subscribe({
      next: (a) => {
        this.anuncio.set(a);
        this.carregando.set(false);
      },
      error: (err) => {
        this.erro.set(
          err?.status === 404 ? 'Este anúncio não existe mais ou foi pausado.' : mensagemErro(err, 'Não foi possível abrir o anúncio.'),
        );
        this.carregando.set(false);
      },
    });
  }

  protected entrar(): void {
    this.router.navigate(['/login'], { queryParams: { voltar: `/feira-do-rolo/anuncio/${this.id}` } });
  }

  protected tenhoInteresse(): void {
    const a = this.anuncio();
    if (!a || this.ocupado()) return;
    // Abre a aba já no clique (evita bloqueio de pop-up) e só então navega.
    const aba = a.contatoWhatsapp ? window.open('', '_blank') : null;
    this.ocupado.set(true);
    this.bazar.interesse(a.id).subscribe({
      next: (r) => {
        this.ocupado.set(false);
        this.anuncio.update((x) => (x ? { ...x, jaTenhoInteresse: true } : x));
        if (r.whatsappUrl && aba) {
          aba.opener = null;
          aba.location.href = r.whatsappUrl;
        } else {
          aba?.close();
          this.snack.open(
            r.jaRegistrado ? 'Seu interesse já estava registrado.' : 'Pronto! O vendedor foi avisado do seu interesse.',
            'OK',
            { duration: 5000 },
          );
        }
      },
      error: (err) => {
        aba?.close();
        this.ocupado.set(false);
        this.snack.open(mensagemErro(err, 'Não foi possível registrar o interesse.'), 'OK', { duration: 6000 });
      },
    });
  }

  protected async compartilhar(): Promise<void> {
    const a = this.anuncio();
    if (!a) return;
    const url = window.location.href;
    const dados = { title: `${a.titulo} na Feira do Rolo`, text: `${a.titulo} por ${this.preco()}`, url };
    try {
      if (navigator.share) {
        await navigator.share(dados);
        return;
      }
      await navigator.clipboard.writeText(url);
      this.snack.open('Link copiado.', 'OK', { duration: 3000 });
    } catch {
      // compartilhamento cancelado
    }
  }

  protected alterarStatus(acao: 'pausar' | 'reativar'): void {
    this.executar(this.bazar.alterarStatus(this.id, acao), acao === 'pausar' ? 'Anúncio pausado.' : 'Anúncio reativado.');
  }

  protected desfazerVenda(): void {
    this.executar(this.bazar.cancelarVenda(this.id), 'Venda desfeita. O anúncio voltou para a Feira do Rolo.');
  }

  protected responderCompra(confirmar: boolean, motivo?: MotivoRecusaCompra): void {
    this.recusando.set(false);
    this.executar(
      this.bazar.responderCompra(this.id, confirmar, motivo),
      confirmar ? 'Compra confirmada. Obrigado!' : 'Certo, avisamos o vendedor.',
    );
  }

  private executar(obs: ReturnType<BazarService['detalhe']>, ok: string): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    obs.subscribe({
      next: (a) => {
        this.anuncio.set(a);
        this.ocupado.set(false);
        this.snack.open(ok, 'OK', { duration: 4000 });
      },
      error: (err) => {
        this.ocupado.set(false);
        this.snack.open(mensagemErro(err, 'Não foi possível concluir.'), 'OK', { duration: 6000 });
      },
    });
  }

  protected alternarDenuncia(): void {
    this.denunciaAberta.update((v) => !v);
    this.motivoDenuncia.set(null);
    this.comentarioDenuncia.set('');
  }

  protected enviarDenuncia(): void {
    const motivo = this.motivoDenuncia();
    if (!motivo || this.enviandoDenuncia()) return;
    this.enviandoDenuncia.set(true);
    this.bazar.denunciar(this.id, motivo, this.comentarioDenuncia()).subscribe({
      next: (d) => {
        this.enviandoDenuncia.set(false);
        this.denunciaAberta.set(false);
        this.anuncio.update((a) => (a ? { ...a, minhaDenuncia: d } : a));
        this.snack.open('Denúncia enviada. A organização vai analisar.', 'OK', { duration: 5000 });
      },
      error: (err) => {
        this.enviandoDenuncia.set(false);
        this.snack.open(mensagemErro(err, 'Não foi possível enviar a denúncia.'), 'OK', { duration: 6000 });
      },
    });
  }

  protected rotuloMotivo(m: string): string {
    return ROTULO_MOTIVO[m] ?? m;
  }

  protected mesAno(iso: string): string {
    return formatarMesAno(iso);
  }

  protected inicial(nick: string): string {
    return nick.charAt(0).toUpperCase();
  }
}
