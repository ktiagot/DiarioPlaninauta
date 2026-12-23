import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, skip } from 'rxjs';

import {
  AnuncioAdmin,
  AnuncioStatus,
  EventoAnuncio,
  ROTULO_CONDICAO,
  ROTULO_DETALHE,
  ROTULO_STATUS,
  RastroAnuncio,
  formatarPreco,
} from '../../../core/bazar/bazar.models';
import { BazarService } from '../../../core/bazar/bazar.service';
import { bannerSrc } from '../../../core/config/api.config';
import { mensagemErro } from '../../../core/util/data-hora';

const ROTULO_EVENTO: Record<string, string> = {
  CRIADO: 'criou o anúncio',
  EDITADO: 'editou o anúncio',
  FOTO_ADICIONADA: 'adicionou fotos',
  FOTO_REMOVIDA: 'removeu uma foto',
  PAUSADO: 'pausou',
  REATIVADO: 'reativou',
  INTERESSE: 'demonstrou interesse',
  VENDIDO: 'marcou como vendido',
  COMPRA_CONFIRMADA: 'confirmou a compra',
  COMPRA_RECUSADA: 'recusou a compra',
  REMOVIDO_ADMIN: 'removeu o anúncio (admin)',
  DENUNCIADO: 'denunciou o anúncio',
  DENUNCIA_ANALISADA: 'analisou uma denúncia',
  VENDA_CANCELADA: 'desfez a venda',
  COMPRA_EXPIRADA: 'não confirmou a compra no prazo de 7 dias',
};

const ROTULO_RECUSA: Record<string, string> = {
  NAO_NEGOCIEI: 'Não negociou com o vendedor',
  DESISTIMOS: 'Desistiram da negociação',
  NAO_RECEBI: 'Não recebeu o produto',
};

const ROTULO_MOTIVO_EVENTO: Record<string, string> = {
  JA_VENDIDO: 'Já foi vendido',
  INFORMACAO_ERRADA: 'Informação errada',
  GOLPE: 'Parece golpe',
  OFENSIVO: 'Conteúdo ofensivo',
};

const ROTULO_CAMPO: Record<string, string> = {
  preco: 'Preço',
  condicao: 'Condição',
  detalhes: 'Detalhes',
  descricao: 'Descrição',
  cidade: 'Cidade',
  estado: 'Estado',
  contatoWhatsapp: 'WhatsApp',
  comandantePrincipalId: 'Comandante da capa',
  linkLigaMagic: 'Link do deck lacrado',
  linkListaCartas: 'Link da lista de cartas',
};

type FiltroStatus = AnuncioStatus | '' | 'AGUARDANDO' | 'NAO_CONFIRMADA';

@Component({
  selector: 'app-admin-bazar',
  imports: [DatePipe, FormsModule, RouterLink, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-bazar.html',
  styleUrl: './admin-bazar.scss',
})
export class AdminBazarComponent {
  private readonly bazar = inject(BazarService);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly status: { valor: FiltroStatus; rotulo: string }[] = [
    { valor: '', rotulo: 'Todos' },
    { valor: 'ATIVO', rotulo: 'Ativos' },
    { valor: 'PAUSADO', rotulo: 'Pausados' },
    { valor: 'VENDIDO', rotulo: 'Vendidos' },
    { valor: 'REMOVIDO', rotulo: 'Removidos' },
    { valor: 'AGUARDANDO', rotulo: 'Aguardando comprador' },
    { valor: 'NAO_CONFIRMADA', rotulo: 'Não confirmadas' },
  ];

  protected readonly q = signal('');
  protected readonly filtroStatus = signal<FiltroStatus>('');
  protected readonly filtroUsuario = signal<{ id: string; nick: string } | null>(null);

  protected readonly anuncios = signal<AnuncioAdmin[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);

  // painel lateral
  protected readonly selecionado = signal<AnuncioAdmin | null>(null);
  protected readonly rastro = signal<RastroAnuncio | null>(null);
  protected readonly carregandoRastro = signal(false);
  protected readonly motivo = signal('');
  protected readonly removendo = signal(false);
  protected readonly confirmandoRemocao = signal(false);

  protected readonly resumo = computed(() => {
    const a = this.anuncios();
    return {
      total: a.length,
      ativos: a.filter((x) => x.status === 'ATIVO').length,
      vendidos: a.filter((x) => x.status === 'VENDIDO').length,
      pendentes: a.filter((x) => x.status === 'VENDIDO' && x.comprador && !x.compraConfirmadaEm).length,
    };
  });

  private readonly fecharBtn = viewChild<ElementRef<HTMLButtonElement>>('fecharBtn');
  private readonly route = inject(ActivatedRoute);
  private abrirAoCarregar: string | null = null;

  constructor() {
    // painel aberto: foco no botão de fechar (Esc também fecha)
    effect(() => this.fecharBtn()?.nativeElement.focus());
    // Atalhos vindos da tela de denúncias: ?usuario=<id>&nick=<nick> e ?anuncio=<id>
    const qp = this.route.snapshot.queryParamMap;
    const usuario = qp.get('usuario');
    if (usuario) this.filtroUsuario.set({ id: usuario, nick: qp.get('nick') ?? 'usuário' });
    this.abrirAoCarregar = qp.get('anuncio');
    this.carregar();
    toObservable(this.q)
      .pipe(skip(1), debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.carregar());
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.bazar
      .listarAdmin({ q: this.q(), userId: this.filtroUsuario()?.id, ...this.filtroApi() })
      .subscribe({
        next: (lista) => {
          this.anuncios.set(lista);
          this.carregando.set(false);
          const sel = this.selecionado();
          if (sel) this.selecionado.set(lista.find((a) => a.id === sel.id) ?? sel);
          const pendente = this.abrirAoCarregar && lista.find((a) => a.id === this.abrirAoCarregar);
          this.abrirAoCarregar = null;
          if (pendente) this.abrir(pendente);
        },
        error: (err) => {
          this.erro.set(mensagemErro(err, 'Não foi possível carregar os anúncios.'));
          this.carregando.set(false);
        },
      });
  }

  private filtroApi(): { status?: AnuncioStatus | ''; confirmacao?: 'AGUARDANDO' | 'NAO_CONFIRMADA' } {
    const f = this.filtroStatus();
    return f === 'AGUARDANDO' || f === 'NAO_CONFIRMADA' ? { confirmacao: f } : { status: f };
  }

  protected escolherStatus(s: FiltroStatus): void {
    this.filtroStatus.set(s);
    this.carregar();
  }

  protected filtrarUsuario(u: { id: string; nick: string } | null): void {
    this.filtroUsuario.set(u);
    this.carregar();
  }

  protected abrir(a: AnuncioAdmin): void {
    this.selecionado.set(a);
    this.rastro.set(null);
    this.motivo.set('');
    this.confirmandoRemocao.set(false);
    this.carregandoRastro.set(true);
    this.bazar.rastroAdmin(a.id).subscribe({
      next: (r) => {
        this.rastro.set(r);
        this.carregandoRastro.set(false);
      },
      error: (err) => {
        this.carregandoRastro.set(false);
        this.snack.open(mensagemErro(err, 'Não foi possível carregar o rastro.'), 'OK', { duration: 5000 });
      },
    });
  }

  protected fechar(): void {
    this.selecionado.set(null);
    this.rastro.set(null);
  }

  protected remover(): void {
    const a = this.selecionado();
    const motivo = this.motivo().trim();
    if (!a || motivo.length < 5 || this.removendo()) return;
    this.removendo.set(true);
    this.bazar.removerAdmin(a.id, motivo).subscribe({
      next: () => {
        this.removendo.set(false);
        this.confirmandoRemocao.set(false);
        this.snack.open('Anúncio removido. O vendedor foi avisado.', 'OK', { duration: 4000 });
        this.carregar();
        this.abrir({ ...a, status: 'REMOVIDO', removidoMotivo: motivo });
      },
      error: (err) => {
        this.removendo.set(false);
        this.snack.open(mensagemErro(err, 'Não foi possível remover.'), 'OK', { duration: 6000 });
      },
    });
  }

  // ── formatação ──
  protected preco(c: number): string {
    return formatarPreco(c);
  }

  protected rotuloStatus(s: AnuncioStatus): string {
    return ROTULO_STATUS[s];
  }

  protected rotuloEvento(t: string): string {
    return ROTULO_EVENTO[t] ?? t;
  }

  protected foto(url: string | null): string | null {
    return bannerSrc(url);
  }

  /** Linhas legíveis com o que o evento guardou (diferenças de edição, motivo etc.). */
  protected detalhesEvento(e: EventoAnuncio): string[] {
    const d = e.dados;
    if (!d) return [];
    switch (e.tipo) {
      case 'CRIADO':
        return typeof d['preco'] === 'number' ? [`Preço inicial ${formatarPreco(d['preco'])}`] : [];
      case 'FOTO_ADICIONADA':
        return [`${d['quantidade']} foto(s)`];
      case 'VENDIDO':
        return [
          d['compradorId'] ? `Comprador: ${this.nickDe(String(d['compradorId']))}` : 'Vendido fora do portal',
          ...(d['compradorAnterior'] ? [`Trocou o comprador (antes: ${this.nickDe(String(d['compradorAnterior']))})`] : []),
        ];
      case 'COMPRA_RECUSADA':
        return d['motivo'] ? [`Motivo: ${ROTULO_RECUSA[String(d['motivo'])] ?? d['motivo']}`] : [];
      case 'COMPRA_CONFIRMADA':
        return d['foraDoPrazo'] ? ['Confirmou depois do prazo de 7 dias'] : [];
      case 'COMPRA_EXPIRADA':
        return ['Registrado automaticamente'];
      case 'VENDA_CANCELADA':
        return d['compradorId'] ? [`Comprador era ${this.nickDe(String(d['compradorId']))}`] : [];
      case 'REMOVIDO_ADMIN':
        return [`Motivo: ${d['motivo']}`];
      case 'DENUNCIADO':
        return [`Motivo: ${ROTULO_MOTIVO_EVENTO[String(d['motivo'])] ?? d['motivo']}`];
      case 'DENUNCIA_ANALISADA':
        return [
          `${d['decisao'] === 'PROCEDENTE' ? 'Procedente' : 'Improcedente'}: ${d['resolucao']}`,
          ...(Number(d['encerradas']) > 1 ? [`${d['encerradas']} denúncias encerradas`] : []),
        ];
      case 'EDITADO':
        return Object.entries(d).map(([campo, v]) => {
          const { de, para } = (v ?? {}) as { de: unknown; para: unknown };
          return `${ROTULO_CAMPO[campo] ?? campo}: ${this.valor(campo, de)} → ${this.valor(campo, para)}`;
        });
      default:
        return [];
    }
  }

  private nickDe(id: string): string {
    const r = this.rastro();
    const interessado = r?.interesses.find((i) => i.user.id === id)?.user.nick;
    return interessado ?? this.selecionado()?.comprador?.nick ?? id.slice(0, 8);
  }

  private valor(campo: string, v: unknown): string {
    if (v === null || v === undefined || v === '') return '(vazio)';
    if (campo === 'preco' && typeof v === 'number') return formatarPreco(v);
    if (campo === 'condicao') return ROTULO_CONDICAO[String(v)] ?? String(v);
    if (campo === 'detalhes' && Array.isArray(v)) return v.map((x) => ROTULO_DETALHE[x] ?? x).join(', ') || '(nenhum)';
    if (typeof v === 'boolean') return v ? 'sim' : 'não';
    const s = String(v);
    return s.length > 60 ? s.slice(0, 57) + '...' : s;
  }
}
