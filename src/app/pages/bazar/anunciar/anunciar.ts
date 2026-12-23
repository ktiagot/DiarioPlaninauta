import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, firstValueFrom, of, switchMap } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import {
  AnuncioCondicao,
  AnuncioDetalhe,
  AnuncioResumo,
  AnuncioTipo,
  BRACKETS,
  CONDICOES,
  DETALHES_BAZAR,
  ROTULO_DETALHE,
  buscaLigaMagic,
  ehLinkLigaMagic,
  ehLinkValido,
  normalizarLink,
} from '../../../core/bazar/bazar.models';
import { BazarService } from '../../../core/bazar/bazar.service';
import { prepararFoto } from '../../../core/bazar/imagem';
import { bannerSrc } from '../../../core/config/api.config';
import { PreconComandante, PreconListItem } from '../../../core/precons/precons.models';
import { PreconsService } from '../../../core/precons/precons.service';
import { artUrl } from '../../../core/scryfall/scryfall-art';
import { CartaScryfall, ScryfallService } from '../../../core/scryfall/scryfall.service';
import { UsersService } from '../../../core/users/users.service';
import { mensagemErro } from '../../../core/util/data-hora';
import { EstadoErroComponent } from '../../../shared/estado-erro/estado-erro';
import { ManaPipsComponent } from '../../../shared/mana-pips/mana-pips';
import { AnuncioCardComponent } from '../anuncio-card/anuncio-card';

const MAX_FOTOS = 6;

/** Pares que não fazem sentido juntos: marcar um desmarca o outro. */
const EXCLUSIVOS: Record<string, string> = {
  ACEITA_TROCA: 'APENAS_DINHEIRO',
  APENAS_DINHEIRO: 'ACEITA_TROCA',
  CARTAS_PTBR: 'CARTAS_EN',
  CARTAS_EN: 'CARTAS_PTBR',
};

interface FotoForm {
  chave: string;
  url: string;
  /** Foto já salva no servidor (modo edição). */
  id?: string;
  /** Foto nova, ainda só no navegador. */
  blob?: Blob;
}

type Passo = 0 | 1 | 2 | 3;

@Component({
  selector: 'app-bazar-anunciar',
  imports: [FormsModule, RouterLink, MatIconModule, ManaPipsComponent, AnuncioCardComponent, EstadoErroComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './anunciar.html',
  styleUrl: './anunciar.scss',
})
export class BazarAnunciarComponent implements OnDestroy {
  private readonly bazar = inject(BazarService);
  private readonly precons = inject(PreconsService);
  private readonly scryfall = inject(ScryfallService);
  private readonly users = inject(UsersService);
  private readonly session = inject(SessionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  protected readonly passos = ['Deck', 'Estado', 'Fotos', 'Preço e contato'];
  protected readonly condicoes = CONDICOES;
  protected readonly detalhesOpcoes = DETALHES_BAZAR.map((d) => ({ valor: d, rotulo: ROTULO_DETALHE[d] }));
  protected readonly maxFotos = MAX_FOTOS;
  protected readonly brackets = BRACKETS;

  /** id do anúncio em edição (null = novo). */
  protected readonly editandoId = signal<string | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erroCarga = signal<string | null>(null);
  protected readonly passo = signal<Passo>(0);
  protected readonly salvando = signal(false);
  protected readonly processandoFotos = signal(false);

  // passo 1: deck (precon ou montado) ou carta avulsa
  protected readonly categoria = signal<'DECK' | 'CARTA' | null>(null);
  protected readonly tipoDeck = signal<'PRECON' | 'MONTADO' | null>(null);
  protected readonly tipo = computed<AnuncioTipo | null>(() =>
    this.categoria() === 'CARTA' ? 'CARTA' : this.categoria() === 'DECK' ? this.tipoDeck() : null,
  );
  /** Deck montado: o comandante. Carta avulsa: a carta. */
  protected readonly carta = signal<CartaScryfall | null>(null);
  protected readonly buscaCarta = signal('');
  protected readonly resultadosCarta = signal<CartaScryfall[]>([]);
  protected readonly buscandoCarta = signal(false);
  protected readonly bracket = signal<number | null>(null);

  protected readonly busca = signal('');
  protected readonly resultados = signal<PreconListItem[]>([]);
  protected readonly buscando = signal(false);
  protected readonly precon = signal<PreconListItem | null>(null);
  protected readonly comandantes = signal<PreconComandante[]>([]);
  protected readonly comandanteId = signal<string | null>(null);

  // passo 2
  protected readonly condicao = signal<AnuncioCondicao | null>(null);
  protected readonly detalhes = signal<string[]>([]);

  // passo 3
  protected readonly fotos = signal<FotoForm[]>([]);
  protected readonly arrastando = signal<number | null>(null);

  // passo 4
  protected readonly preco = signal<number | null>(null);
  protected readonly descricao = signal('');
  protected readonly cidade = signal('');
  protected readonly estado = signal('');
  protected readonly contatoWhatsapp = signal(true);
  protected readonly semTelefone = signal(false);
  protected readonly linkLigaMagic = signal('');
  protected readonly linkListaCartas = signal('');
  // O erro do link só aparece depois que a pessoa sai do campo, não a cada letra digitada.
  protected readonly ligaTocado = signal(false);
  protected readonly listaTocado = signal(false);

  protected readonly linkLigaMagicInvalido = computed(
    () => !!this.linkLigaMagic().trim() && !ehLinkLigaMagic(this.linkLigaMagic()),
  );
  /** Deck montado só pode ser anunciado com a lista das cartas. */
  protected readonly linkListaObrigatorio = computed(() => this.tipo() === 'MONTADO');
  protected readonly linkListaInvalido = computed(() =>
    this.linkListaCartas().trim() ? !ehLinkValido(this.linkListaCartas()) : this.linkListaObrigatorio(),
  );

  private urlsLocais: string[] = [];

  protected readonly comandantePrincipal = computed(() => {
    const lista = this.comandantes();
    return lista.find((c) => c.id === this.comandanteId()) ?? lista.find((c) => c.isPrincipal) ?? lista[0] ?? null;
  });

  protected readonly cores = computed(() => {
    if (this.tipo() !== 'PRECON') return this.carta()?.cores ?? '';
    const set = new Set(this.comandantes().flatMap((c) => c.colorIdentity.split('')));
    return ['W', 'U', 'B', 'R', 'G'].filter((c) => set.has(c)).join('');
  });

  protected readonly passoValido = computed(() => {
    switch (this.passo()) {
      case 0:
        switch (this.tipo()) {
          case 'PRECON':
            return !!this.precon();
          case 'MONTADO':
            return !!this.carta() && !!this.bracket();
          case 'CARTA':
            return !!this.carta();
          default:
            return false;
        }
      case 1:
        return !!this.condicao();
      case 2:
        return !this.processandoFotos();
      default:
        return (
          (this.preco() ?? 0) >= 1 &&
          this.descricao().length <= 2000 &&
          !this.linkLigaMagicInvalido() &&
          !this.linkListaInvalido()
        );
    }
  });

  /** Card ao vivo com o que já foi preenchido. */
  protected readonly previa = computed<AnuncioResumo | null>(() => {
    const tipo = this.tipo();
    const p = tipo === 'PRECON' ? this.precon() : null;
    const carta = tipo && tipo !== 'PRECON' ? this.carta() : null;
    if (!p && !carta) return null;
    const c = this.comandantePrincipal();
    return {
      id: 'previa',
      tipo: tipo!,
      titulo: p ? p.nome : tipo === 'MONTADO' ? `Deck de ${carta!.name}` : carta!.name,
      bracket: tipo === 'MONTADO' ? this.bracket() : null,
      status: 'ATIVO',
      preco: Math.round((this.preco() ?? 0) * 100),
      condicao: this.condicao() ?? 'NOVO',
      detalhes: this.detalhes(),
      createdAt: new Date().toISOString(),
      vendidoEm: null,
      precon: p,
      comandante: carta
        ? { nome: carta.name, colorIdentity: carta.cores }
        : c
          ? { nome: c.comandante, colorIdentity: c.colorIdentity }
          : null,
      cores: this.cores(),
      capaUrl: this.fotos()[0]?.url ?? null,
      totalFotos: this.fotos().length,
    };
  });

  constructor() {
    toObservable(this.busca)
      .pipe(
        debounceTime(250),
        switchMap((q) => {
          this.buscando.set(true);
          return this.precons.search(q, true).pipe(catchError(() => of<PreconListItem[]>([])));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.resultados.set(r.slice(0, 30));
        this.buscando.set(false);
      });

    toObservable(this.buscaCarta)
      .pipe(
        debounceTime(300),
        switchMap((q) => {
          this.buscandoCarta.set(q.trim().length >= 2);
          return this.scryfall.buscarCartas(q.trim(), this.tipo() === 'MONTADO' ? 'is:commander' : '');
        }),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.resultadosCarta.set(r);
        this.buscandoCarta.set(false);
      });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editandoId.set(id);
      this.carregarEdicao(id);
    }

    const userId = this.session.getUserId();
    if (userId) {
      this.users.findById(userId).subscribe({
        next: (u) => {
          this.semTelefone.set((u.telefone ?? '').replace(/\D/g, '').length < 10);
          if (!id) this.cidade.set(u.cidade ?? '');
        },
      });
    }
  }

  ngOnDestroy(): void {
    this.urlsLocais.forEach((u) => URL.revokeObjectURL(u));
  }

  private carregarEdicao(id: string): void {
    this.carregando.set(true);
    this.bazar.detalhe(id).subscribe({
      next: (a) => {
        if (!a.souDono) {
          this.erroCarga.set('Só quem anunciou pode editar este anúncio.');
        } else if (a.status !== 'ATIVO' && a.status !== 'PAUSADO') {
          this.erroCarga.set('Anúncios vendidos ou removidos não podem ser editados.');
        } else {
          this.preencher(a);
        }
        this.carregando.set(false);
      },
      error: (err) => {
        this.erroCarga.set(mensagemErro(err, 'Não foi possível carregar o anúncio.'));
        this.carregando.set(false);
      },
    });
  }

  private preencher(a: AnuncioDetalhe): void {
    this.categoria.set(a.tipo === 'CARTA' ? 'CARTA' : 'DECK');
    this.tipoDeck.set(a.tipo === 'CARTA' ? null : a.tipo);
    this.bracket.set(a.bracket);
    if (a.tipo !== 'PRECON' && a.comandante) {
      this.carta.set({ name: a.comandante.nome, artCropUrl: artUrl(a.comandante.nome), cores: a.comandante.colorIdentity });
    }
    this.precon.set(a.precon);
    this.comandantes.set(
      a.comandantes.map((c, i) => ({
        id: c.id,
        comandante: c.nome,
        colorIdentity: c.colorIdentity,
        ordem: i + 1,
        isPartner: false,
        isPrincipal: c.isPrincipal,
      })),
    );
    this.comandanteId.set(a.comandantes.find((c) => c.isPrincipal)?.id ?? null);
    this.condicao.set(a.condicao);
    this.detalhes.set(a.detalhes);
    this.fotos.set(a.fotos.map((f) => ({ chave: f.id, id: f.id, url: bannerSrc(f.url)! })));
    this.preco.set(a.preco / 100);
    this.descricao.set(a.descricao);
    this.cidade.set(a.cidade ?? '');
    this.estado.set(a.estado ?? '');
    this.contatoWhatsapp.set(a.contatoWhatsapp);
    this.linkLigaMagic.set(a.linkLigaMagic ?? '');
    this.linkListaCartas.set(a.linkListaCartas ?? '');
    this.passo.set(1);
  }

  protected buscaLiga(nome: string): string {
    return buscaLigaMagic(nome);
  }

  protected arte(nome: string): string {
    return artUrl(nome);
  }

  // ── passo 1 ──
  protected escolherCategoria(c: 'DECK' | 'CARTA'): void {
    if (c === this.categoria()) return;
    this.categoria.set(c);
    this.tipoDeck.set(null);
    this.trocarCarta();
  }

  protected escolherTipoDeck(t: 'PRECON' | 'MONTADO'): void {
    if (t === this.tipoDeck()) return;
    this.tipoDeck.set(t);
    this.trocarCarta();
  }

  protected escolherCarta(c: CartaScryfall): void {
    this.carta.set(c);
  }

  protected trocarCarta(): void {
    this.carta.set(null);
    this.buscaCarta.set('');
    this.resultadosCarta.set([]);
  }

  /** Destaca, na lista de resultados, o comandante que casou com a busca. */
  protected bateComBusca(comandante: string): boolean {
    const q = this.busca().trim().toLocaleLowerCase('pt-BR');
    return q.length > 1 && comandante.toLocaleLowerCase('pt-BR').includes(q);
  }

  protected escolherPrecon(p: PreconListItem): void {
    this.precon.set(p);
    this.comandantes.set([]);
    this.comandanteId.set(null);
    this.precons.listComandantes(p.id, true).subscribe({
      next: (lista) => {
        this.comandantes.set(lista);
        this.comandanteId.set((lista.find((c) => c.isPrincipal) ?? lista[0])?.id ?? null);
      },
    });
  }

  protected trocarPrecon(): void {
    this.precon.set(null);
    this.comandantes.set([]);
  }

  // ── passo 2 ──
  protected alternarDetalhe(d: string): void {
    this.detalhes.update((lista) => {
      if (lista.includes(d)) return lista.filter((x) => x !== d);
      const oposto = EXCLUSIVOS[d];
      return [...lista.filter((x) => x !== oposto), d];
    });
  }

  // ── passo 3 ──
  protected async adicionarFotos(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const arquivos = Array.from(input.files ?? []);
    input.value = '';
    const vagas = MAX_FOTOS - this.fotos().length;
    if (!arquivos.length || vagas <= 0) return;
    if (arquivos.length > vagas) {
      this.snack.open(`Só cabem mais ${vagas} foto${vagas === 1 ? '' : 's'}. As demais ficaram de fora.`, 'OK', { duration: 5000 });
    }

    this.processandoFotos.set(true);
    try {
      const novas: FotoForm[] = [];
      for (const arq of arquivos.slice(0, vagas)) {
        const blob = await prepararFoto(arq);
        const url = URL.createObjectURL(blob);
        this.urlsLocais.push(url);
        novas.push({ chave: url, url, blob });
      }
      const id = this.editandoId();
      if (id) {
        // Na edição, a foto vai direto para o anúncio.
        const a = await firstValueFrom(this.bazar.enviarFotos(id, novas.map((n) => n.blob!)));
        this.fotos.set(a.fotos.map((f) => ({ chave: f.id, id: f.id, url: bannerSrc(f.url)! })));
      } else {
        this.fotos.update((f) => [...f, ...novas]);
      }
    } catch (err) {
      this.snack.open(mensagemErro(err, (err as Error)?.message || 'Não foi possível adicionar a foto.'), 'OK', { duration: 6000 });
    } finally {
      this.processandoFotos.set(false);
    }
  }

  protected removerFoto(i: number): void {
    const foto = this.fotos()[i];
    const id = this.editandoId();
    if (id && foto.id) {
      this.bazar.removerFoto(id, foto.id).subscribe({
        next: (a) => this.fotos.set(a.fotos.map((f) => ({ chave: f.id, id: f.id, url: bannerSrc(f.url)! }))),
        error: (err) => this.snack.open(mensagemErro(err, 'Não foi possível remover a foto.'), 'OK', { duration: 5000 }),
      });
      return;
    }
    this.fotos.update((f) => f.filter((_, j) => j !== i));
  }

  protected mover(de: number, para: number): void {
    const lista = [...this.fotos()];
    if (para < 0 || para >= lista.length || de === para) return;
    const [item] = lista.splice(de, 1);
    lista.splice(para, 0, item);
    this.fotos.set(lista);
    const id = this.editandoId();
    if (id && lista.every((f) => f.id)) {
      this.bazar.ordenarFotos(id, lista.map((f) => f.id!)).subscribe({
        error: (err) => this.snack.open(mensagemErro(err, 'Não foi possível reordenar.'), 'OK', { duration: 5000 }),
      });
    }
  }

  protected soltar(ev: DragEvent, para: number): void {
    ev.preventDefault();
    const de = this.arrastando();
    this.arrastando.set(null);
    if (de !== null) this.mover(de, para);
  }

  // ── navegação ──
  protected irPara(p: number): void {
    if (p < this.passo() || this.passoValido()) this.passo.set(p as Passo);
  }

  protected proximo(): void {
    if (!this.passoValido()) return;
    if (this.passo() < 3) {
      this.passo.update((p) => (p + 1) as Passo);
      window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    } else {
      this.salvar();
    }
  }

  protected anterior(): void {
    if (this.passo() > 0) this.passo.update((p) => (p - 1) as Passo);
  }

  private async salvar(): Promise<void> {
    if (this.salvando()) return;
    this.salvando.set(true);
    const payload = {
      comandantePrincipalId: this.comandanteId() ?? undefined,
      preco: Math.round((this.preco() ?? 0) * 100),
      condicao: this.condicao()!,
      detalhes: this.detalhes(),
      descricao: this.descricao().trim(),
      cidade: this.cidade().trim() || undefined,
      estado: this.estado().trim() || undefined,
      contatoWhatsapp: this.contatoWhatsapp(),
      // null limpa o link na edição
      linkLigaMagic: normalizarLink(this.linkLigaMagic()) || null,
      linkListaCartas: normalizarLink(this.linkListaCartas()) || null,
    };
    try {
      const editando = this.editandoId();
      let id: string;
      if (editando) {
        await firstValueFrom(this.bazar.atualizar(editando, payload));
        id = editando;
      } else {
        const tipo = this.tipo()!;
        const oQue =
          tipo === 'PRECON'
            ? { preconId: this.precon()!.id }
            : { cartaNome: this.carta()!.name, cartaCores: this.carta()!.cores, bracket: this.bracket() ?? undefined };
        const criado = await firstValueFrom(this.bazar.criar({ ...payload, tipo, ...oQue }));
        id = criado.id;
        const blobs = this.fotos().map((f) => f.blob!).filter(Boolean);
        if (blobs.length) {
          try {
            await firstValueFrom(this.bazar.enviarFotos(id, blobs));
          } catch (err) {
            this.snack.open(mensagemErro(err, 'O anúncio foi criado, mas as fotos não subiram. Tente de novo pela edição.'), 'OK', {
              duration: 8000,
            });
          }
        }
      }
      this.snack.open(editando ? 'Anúncio atualizado.' : 'Anúncio publicado na Feira do Rolo!', 'OK', { duration: 4000 });
      this.router.navigate(['/feira-do-rolo/anuncio', id]);
    } catch (err) {
      this.salvando.set(false);
      this.snack.open(mensagemErro(err, 'Não foi possível salvar o anúncio.'), 'OK', { duration: 6000 });
    }
  }
}
