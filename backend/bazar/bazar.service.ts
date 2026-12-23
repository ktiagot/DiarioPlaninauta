import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AnuncioEventoTipo, AnuncioStatus, AnuncioTipo, Prisma } from '@prisma/client';

import { AuthUser } from '../auth/strategies/jwt.strategy';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { ArquivoUpload, BazarFotosStorage } from './bazar-fotos.storage';
import { TagUsuario, tagsDoUsuario } from './bazar-tags';
import {
  DIAS_LEMBRETE_COMPRA,
  DIAS_LIMITE_CONFIRMACAO,
  DIAS_PRAZO_COMPRA,
  LIMITE_VITRINE,
  MAX_ANUNCIOS_ABERTOS,
  MAX_FOTOS_POR_ANUNCIO,
  MotivoRecusaCompra,
} from './bazar.constants';
import {
  AnuncioComIncludes,
  AnuncioResumo,
  INCLUDE_ANUNCIO,
  USUARIO_PUBLICO,
  UsuarioPublico,
  linkWhatsapp,
  tituloAnuncio,
  toResumo,
} from './bazar.mapper';
import {
  CreateAnuncioDto,
  ListarAnunciosQuery,
  MarcarVendidoDto,
  UpdateAnuncioDto,
} from './dto/bazar.dto';

type Tx = Prisma.TransactionClient;

const ABERTOS: AnuncioStatus[] = [AnuncioStatus.ATIVO, AnuncioStatus.PAUSADO];
/** Notificação que pede ao comprador para confirmar (o sino mostra os botões). */
const TIPO_NOTIF_COMPRA = 'bazar_compra';
/** Zera o acompanhamento da confirmação ao vender, trocar o comprador ou desfazer a venda. */
const SEM_CONFIRMACAO = { compraConfirmadaEm: null, lembreteCompraEm: null, compraExpiradaEm: null };

export interface VendedorResumo extends UsuarioPublico {
  cidade: string | null;
  estado: string | null;
  membroDesde: Date;
  vendasConfirmadas: number;
  anunciosAtivos: number;
  tags: TagUsuario[];
}

export interface AnuncioDetalhe extends AnuncioResumo {
  descricao: string;
  fotos: { id: string; url: string; ordem: number }[];
  comandantes: { id: string; nome: string; colorIdentity: string; isPrincipal: boolean }[];
  comandantePrincipalId: string | null;
  contatoWhatsapp: boolean;
  linkLigaMagic: string | null;
  linkListaCartas: string | null;
  souDono: boolean;
  souComprador: boolean;
  jaTenhoInteresse: boolean;
  compraConfirmadaEm: Date | null;
  compraExpiradaEm: Date | null;
  /** Denúncia que o usuário logado já fez deste anúncio. */
  minhaDenuncia?: { motivo: string; createdAt: Date } | null;
  totalInteressados?: number;
  comprador?: UsuarioPublico | null;
  vendedorPerfil?: VendedorResumo;
  outrosDoVendedor?: AnuncioResumo[];
}

@Injectable()
export class BazarService {
  private readonly logger = new Logger(BazarService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: BazarFotosStorage,
    private readonly notificacoes: NotificacoesService,
  ) {}

  // ───────────────────────── leitura ─────────────────────────

  async listar(query: ListarAnunciosQuery, user?: AuthUser): Promise<AnuncioResumo[]> {
    const logado = !!user;
    const where: Prisma.AnuncioBazarWhereInput = {
      status: query.incluirVendidos
        ? { in: [AnuncioStatus.ATIVO, AnuncioStatus.VENDIDO] }
        : AnuncioStatus.ATIVO,
    };
    if (query.detalhes?.length) where.detalhes = { hasEvery: query.detalhes };
    if (query.condicao?.length) where.condicao = { in: query.condicao };
    if (query.precoMin != null || query.precoMax != null) {
      where.preco = { gte: query.precoMin ?? undefined, lte: query.precoMax ?? undefined };
    }
    // Filtrar por vendedor revela quem vende: só para logado.
    if (query.vendedorId && logado) where.vendedorId = query.vendedorId;

    const ordem: Prisma.AnuncioBazarOrderByWithRelationInput[] =
      query.ordem === 'menor'
        ? [{ preco: 'asc' }]
        : query.ordem === 'maior'
          ? [{ preco: 'desc' }]
          : query.ordem === 'nome'
            ? // shortcut: precons A-Z primeiro, depois montados e cartas A-Z; ordenar pelo título exige ordenar em memória.
              [{ precon: { nome: 'asc' } }, { cartaNome: 'asc' }]
            : [{ createdAt: 'desc' }];
    // Vendidos sempre depois dos disponíveis.
    ordem.unshift({ status: 'asc' });

    const anuncios = await this.prisma.anuncioBazar.findMany({
      where,
      include: INCLUDE_ANUNCIO,
      orderBy: ordem,
      take: LIMITE_VITRINE,
    });

    let lista = anuncios.map((a) => ({ a, r: toResumo(a, logado) }));

    const cores = (query.cores ?? '').toUpperCase().split('').filter((c) => 'WUBRG'.includes(c));
    if (cores.length) lista = lista.filter(({ r }) => cores.every((c) => r.cores.includes(c)));

    const termo = query.q?.toLowerCase();
    if (termo) {
      lista = lista.filter(
        ({ a }) =>
          a.precon?.nome.toLowerCase().includes(termo) ||
          a.precon?.setNome.toLowerCase().includes(termo) ||
          a.precon?.comandantes.some((c) => c.comandante.toLowerCase().includes(termo)) ||
          a.cartaNome?.toLowerCase().includes(termo) ||
          (logado && a.vendedor.nick.toLowerCase().includes(termo)),
      );
    }
    return lista.map(({ r }) => r);
  }

  async detalhe(id: string, user?: AuthUser): Promise<AnuncioDetalhe> {
    const a = await this.prisma.anuncioBazar.findUnique({
      where: { id },
      include: { ...INCLUDE_ANUNCIO, comprador: { select: USUARIO_PUBLICO } },
    });
    const souDono = !!user && a?.vendedorId === user.id;
    // Ativo e vendido são públicos; pausado e removido, só para o dono e o admin.
    const publico = a?.status === AnuncioStatus.ATIVO || a?.status === AnuncioStatus.VENDIDO;
    if (!a || (!publico && !souDono && !user?.isAdmin)) {
      throw new NotFoundException('Anúncio não encontrado.');
    }

    const logado = !!user;
    const souComprador = !!user && a.compradorId === user.id;
    const base: AnuncioDetalhe = {
      ...toResumo(a, logado),
      descricao: a.descricao,
      fotos: a.fotos,
      comandantes: a.precon
        ? a.precon.comandantes.map((c) => ({
            id: c.id,
            nome: c.comandante,
            colorIdentity: c.colorIdentity,
            isPrincipal: c.id === (a.comandantePrincipalId ?? a.precon.comandantes.find((x) => x.isPrincipal)?.id ?? a.precon.comandantes[0]?.id),
          }))
        : a.cartaNome
          ? [{ id: 'carta', nome: a.cartaNome, colorIdentity: a.cartaCores ?? '', isPrincipal: true }]
          : [],
      comandantePrincipalId: a.comandantePrincipalId,
      contatoWhatsapp: a.contatoWhatsapp,
      linkLigaMagic: a.linkLigaMagic,
      linkListaCartas: a.linkListaCartas,
      souDono,
      souComprador,
      jaTenhoInteresse: false,
      compraConfirmadaEm: a.compraConfirmadaEm, compraExpiradaEm: a.compraExpiradaEm,
    };
    if (!user) return base;

    const [interesse, minhaDenuncia, vendedorPerfil, outros] = await Promise.all([
      this.prisma.anuncioInteresse.findUnique({
        where: { anuncioId_userId: { anuncioId: id, userId: user.id } },
      }),
      this.prisma.anuncioDenuncia.findUnique({
        where: { anuncioId_denuncianteId: { anuncioId: id, denuncianteId: user.id } },
        select: { motivo: true, createdAt: true },
      }),
      this.vendedorResumo(a.vendedorId),
      this.prisma.anuncioBazar.findMany({
        where: { vendedorId: a.vendedorId, status: AnuncioStatus.ATIVO, id: { not: id } },
        include: INCLUDE_ANUNCIO,
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
    ]);

    return {
      ...base,
      jaTenhoInteresse: !!interesse,
      minhaDenuncia,
      totalInteressados: souDono || user.isAdmin ? a._count.interesses : undefined,
      comprador: souDono || souComprador || user.isAdmin ? a.comprador : undefined,
      vendedorPerfil,
      outrosDoVendedor: outros.map((o) => toResumo(o, true)),
    };
  }

  async vendedor(userId: string): Promise<VendedorResumo & { aVenda: AnuncioResumo[]; vendidos: AnuncioResumo[] }> {
    const perfil = await this.vendedorResumo(userId);
    const anuncios = await this.prisma.anuncioBazar.findMany({
      where: { vendedorId: userId, status: { in: [AnuncioStatus.ATIVO, AnuncioStatus.VENDIDO] } },
      include: INCLUDE_ANUNCIO,
      orderBy: { createdAt: 'desc' },
    });
    return {
      ...perfil,
      aVenda: anuncios.filter((a) => a.status === AnuncioStatus.ATIVO).map((a) => toResumo(a, true)),
      vendidos: anuncios.filter((a) => a.status === AnuncioStatus.VENDIDO).map((a) => toResumo(a, true)),
    };
  }

  async meus(userId: string) {
    const [anuncios, compras] = await Promise.all([
      this.prisma.anuncioBazar.findMany({
        where: { vendedorId: userId },
        include: {
          ...INCLUDE_ANUNCIO,
          comprador: { select: USUARIO_PUBLICO },
          interesses: {
            select: { createdAt: true, user: { select: USUARIO_PUBLICO } },
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: [{ updatedAt: 'desc' }],
      }),
      this.prisma.anuncioBazar.findMany({
        where: { compradorId: userId },
        include: INCLUDE_ANUNCIO,
        orderBy: { vendidoEm: 'desc' },
      }),
    ]);
    return {
      anuncios: anuncios.map((a) => ({
        ...toResumo(a, true),
        removidoMotivo: a.removidoMotivo,
        comprador: a.comprador,
        compraConfirmadaEm: a.compraConfirmadaEm, compraExpiradaEm: a.compraExpiradaEm,
        interessados: a.interesses.map((i) => ({ ...i.user, createdAt: i.createdAt })),
      })),
      compras: compras.map((a) => ({ ...toResumo(a, true), compraConfirmadaEm: a.compraConfirmadaEm, compraExpiradaEm: a.compraExpiradaEm })),
    };
  }

  // ───────────────────────── escrita (dono) ─────────────────────────

  async criar(dto: CreateAnuncioDto, user: AuthUser): Promise<AnuncioDetalhe> {
    const tipo = dto.tipo ?? AnuncioTipo.PRECON;
    if (tipo === AnuncioTipo.PRECON) {
      const precon = await this.prisma.precon.findUnique({
        where: { id: dto.preconId },
        select: { id: true, comandantes: { select: { id: true } } },
      });
      if (!precon) throw new NotFoundException('Precon não encontrado no catálogo.');
      if (dto.comandantePrincipalId && !precon.comandantes.some((c) => c.id === dto.comandantePrincipalId)) {
        throw new BadRequestException('O comandante escolhido não é deste precon.');
      }
    } else if (tipo === AnuncioTipo.MONTADO && !dto.linkListaCartas) {
      throw new BadRequestException('Deck montado precisa do link da lista de cartas.');
    }
    await this.garantirLimiteAbertos(user.id);

    const perfil = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { cidade: true, estado: true },
    });

    const criado = await this.prisma.$transaction(async (tx) => {
      const a = await tx.anuncioBazar.create({
        data: {
          vendedorId: user.id,
          tipo,
          preconId: tipo === AnuncioTipo.PRECON ? dto.preconId : null,
          comandantePrincipalId: tipo === AnuncioTipo.PRECON ? (dto.comandantePrincipalId ?? null) : null,
          cartaNome: tipo === AnuncioTipo.PRECON ? null : dto.cartaNome,
          cartaCores: tipo === AnuncioTipo.PRECON ? null : (dto.cartaCores ?? ''),
          bracket: tipo === AnuncioTipo.MONTADO ? dto.bracket : null,
          preco: dto.preco,
          condicao: dto.condicao,
          detalhes: dto.detalhes ?? [],
          descricao: dto.descricao ?? '',
          cidade: dto.cidade || perfil?.cidade || null,
          estado: dto.estado || perfil?.estado || null,
          contatoWhatsapp: dto.contatoWhatsapp ?? true,
          linkLigaMagic: dto.linkLigaMagic ?? null,
          linkListaCartas: dto.linkListaCartas ?? null,
        },
      });
      await this.evento(tx, a.id, user.id, AnuncioEventoTipo.CRIADO, { preco: dto.preco });
      return a;
    });
    return this.detalhe(criado.id, user);
  }

  async atualizar(id: string, dto: UpdateAnuncioDto, user: AuthUser): Promise<AnuncioDetalhe> {
    const a = await this.doDono(id, user);
    this.exigirAberto(a.status);
    if (a.tipo === AnuncioTipo.MONTADO && dto.linkListaCartas === null) {
      throw new BadRequestException('Deck montado precisa do link da lista de cartas.');
    }
    if (dto.comandantePrincipalId) {
      if (!a.preconId) throw new BadRequestException('Só anúncio de precon tem comandante para escolher.');
      const ok = await this.prisma.preconComandante.count({
        where: { id: dto.comandantePrincipalId, preconId: a.preconId },
      });
      if (!ok) throw new BadRequestException('O comandante escolhido não é deste precon.');
    }

    const mudancas: Record<string, { de: unknown; para: unknown }> = {};
    for (const campo of Object.keys(dto) as (keyof UpdateAnuncioDto)[]) {
      const antes = (a as unknown as Record<string, unknown>)[campo];
      const depois = dto[campo];
      if (depois !== undefined && JSON.stringify(antes) !== JSON.stringify(depois)) {
        mudancas[campo] = { de: antes, para: depois };
      }
    }

    if (Object.keys(mudancas).length) {
      await this.prisma.$transaction(async (tx) => {
        await tx.anuncioBazar.update({ where: { id }, data: { ...dto } });
        await this.evento(tx, id, user.id, AnuncioEventoTipo.EDITADO, mudancas as Prisma.InputJsonValue);
      });
    }
    return this.detalhe(id, user);
  }

  async adicionarFotos(id: string, files: ArquivoUpload[], user: AuthUser): Promise<AnuncioDetalhe> {
    if (!files?.length) throw new BadRequestException('Envie ao menos uma foto no campo fotos.');
    const a = await this.doDono(id, user);
    this.exigirAberto(a.status);
    files.forEach((f) => this.storage.validar(f));

    const atuais = await this.prisma.anuncioFoto.count({ where: { anuncioId: id } });
    if (atuais + files.length > MAX_FOTOS_POR_ANUNCIO) {
      throw new BadRequestException(`Cada anúncio pode ter até ${MAX_FOTOS_POR_ANUNCIO} fotos.`);
    }

    const urls: string[] = [];
    for (const f of files) urls.push(await this.storage.salvar(id, f));

    await this.prisma.$transaction(async (tx) => {
      await tx.anuncioFoto.createMany({
        data: urls.map((url, i) => ({ anuncioId: id, url, ordem: atuais + i })),
      });
      await this.evento(tx, id, user.id, AnuncioEventoTipo.FOTO_ADICIONADA, { quantidade: urls.length });
    });
    return this.detalhe(id, user);
  }

  async removerFoto(id: string, fotoId: string, user: AuthUser): Promise<AnuncioDetalhe> {
    const a = await this.doDono(id, user);
    this.exigirAberto(a.status);
    const foto = await this.prisma.anuncioFoto.findFirst({ where: { id: fotoId, anuncioId: id } });
    if (!foto) throw new NotFoundException('Foto não encontrada.');

    await this.prisma.$transaction(async (tx) => {
      await tx.anuncioFoto.delete({ where: { id: fotoId } });
      await this.evento(tx, id, user.id, AnuncioEventoTipo.FOTO_REMOVIDA, { url: foto.url });
    });
    await this.storage.apagar(foto.url);
    return this.detalhe(id, user);
  }

  async ordenarFotos(id: string, ids: string[], user: AuthUser): Promise<AnuncioDetalhe> {
    const a = await this.doDono(id, user);
    this.exigirAberto(a.status);
    const fotos = await this.prisma.anuncioFoto.findMany({ where: { anuncioId: id }, select: { id: true } });
    const atuais = new Set(fotos.map((f) => f.id));
    if (ids.length !== atuais.size || !ids.every((x) => atuais.has(x))) {
      throw new BadRequestException('A nova ordem precisa ter exatamente as fotos do anúncio.');
    }
    await this.prisma.$transaction(
      ids.map((fotoId, ordem) => this.prisma.anuncioFoto.update({ where: { id: fotoId }, data: { ordem } })),
    );
    return this.detalhe(id, user);
  }

  async alterarStatus(id: string, acao: 'pausar' | 'reativar', user: AuthUser): Promise<AnuncioDetalhe> {
    const a = await this.doDono(id, user);
    if (acao === 'pausar') {
      if (a.status !== AnuncioStatus.ATIVO) throw new ConflictException('Só anúncios ativos podem ser pausados.');
    } else if (a.status !== AnuncioStatus.PAUSADO) {
      throw new ConflictException('Só anúncios pausados podem ser reativados.');
    }
    const status = acao === 'pausar' ? AnuncioStatus.PAUSADO : AnuncioStatus.ATIVO;
    await this.prisma.$transaction(async (tx) => {
      await tx.anuncioBazar.update({ where: { id }, data: { status } });
      await this.evento(
        tx,
        id,
        user.id,
        acao === 'pausar' ? AnuncioEventoTipo.PAUSADO : AnuncioEventoTipo.REATIVADO,
      );
    });
    return this.detalhe(id, user);
  }

  async marcarVendido(id: string, dto: MarcarVendidoDto, user: AuthUser): Promise<AnuncioDetalhe> {
    const a = await this.doDono(id, user);
    // Vendido e ainda sem confirmação: o vendedor pode trocar o comprador.
    const troca = a.status === AnuncioStatus.VENDIDO;
    if (troca && a.compraConfirmadaEm) throw new ConflictException('A compra já foi confirmada pelo comprador.');
    if (!troca) this.exigirAberto(a.status);
    if (dto.compradorId) {
      const interessado = await this.prisma.anuncioInteresse.findUnique({
        where: { anuncioId_userId: { anuncioId: id, userId: dto.compradorId } },
      });
      if (!interessado) throw new BadRequestException('O comprador precisa estar entre os interessados.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.anuncioBazar.update({
        where: { id },
        data: {
          status: AnuncioStatus.VENDIDO,
          compradorId: dto.compradorId ?? null,
          vendidoEm: new Date(),
          ...SEM_CONFIRMACAO,
        },
      });
      await this.evento(tx, id, user.id, AnuncioEventoTipo.VENDIDO, {
        compradorId: dto.compradorId ?? null,
        ...(troca ? { compradorAnterior: a.compradorId } : {}),
      });
    });

    const deck = await this.nomeDeck(id);
    if (troca && a.compradorId && a.compradorId !== dto.compradorId) {
      await this.avisarVendaDesfeita(a.compradorId, deck, user.nick, id);
    }
    if (dto.compradorId && dto.compradorId !== (troca ? a.compradorId : null)) {
      await this.notificar(dto.compradorId, 'Confirme sua compra na Feira do Rolo', `${user.nick} marcou você como comprador do ${deck}. Confirme se a compra aconteceu.`, id, TIPO_NOTIF_COMPRA);
    }
    return this.detalhe(id, user);
  }

  /** Vendedor desfaz a venda ainda não confirmada: o anúncio volta para a vitrine. */
  async cancelarVenda(id: string, user: AuthUser): Promise<AnuncioDetalhe> {
    const a = await this.doDono(id, user);
    if (a.status !== AnuncioStatus.VENDIDO) throw new ConflictException('Este anúncio não está marcado como vendido.');
    if (a.compraConfirmadaEm) throw new ConflictException('A compra já foi confirmada pelo comprador.');

    await this.prisma.$transaction(async (tx) => {
      await tx.anuncioBazar.update({
        where: { id },
        data: { status: AnuncioStatus.ATIVO, compradorId: null, vendidoEm: null, ...SEM_CONFIRMACAO },
      });
      await this.evento(tx, id, user.id, AnuncioEventoTipo.VENDA_CANCELADA, { compradorId: a.compradorId });
    });
    if (a.compradorId) await this.avisarVendaDesfeita(a.compradorId, await this.nomeDeck(id), user.nick, id);
    return this.detalhe(id, user);
  }

  private async avisarVendaDesfeita(compradorId: string, deck: string, vendedorNick: string, id: string) {
    await this.fecharPedidosDeConfirmacao(compradorId, id);
    await this.notificar(compradorId, 'Venda desfeita na Feira do Rolo', `${vendedorNick} desfez a venda do ${deck} para você. Não é preciso confirmar.`, id);
  }

  /** Some com os botões de confirmar no sino depois que o pedido deixou de valer. */
  private async fecharPedidosDeConfirmacao(compradorId: string, anuncioId: string) {
    await this.prisma.notificacao.updateMany({
      where: { userId: compradorId, tipo: TIPO_NOTIF_COMPRA, referenciaId: anuncioId, lida: false },
      data: { lida: true },
    });
  }

  /**
   * Rodado pelo agendador: lembra o comprador no 3º dia e encerra o prazo no 7º.
   * Depois do prazo a venda não conta no perfil, mas o comprador ainda pode confirmar até o 30º dia.
   */
  async processarConfirmacoesPendentes(agora = new Date()): Promise<{ lembretes: number; expiradas: number }> {
    const dias = (n: number) => new Date(agora.getTime() - n * 86_400_000);
    const pendente = { status: AnuncioStatus.VENDIDO, compradorId: { not: null }, compraConfirmadaEm: null, compraExpiradaEm: null };

    const expirar = await this.prisma.anuncioBazar.findMany({
      where: { ...pendente, vendidoEm: { lte: dias(DIAS_PRAZO_COMPRA) } },
      select: { id: true, vendedorId: true, compradorId: true },
    });
    for (const a of expirar) {
      await this.prisma.$transaction(async (tx) => {
        await tx.anuncioBazar.update({ where: { id: a.id }, data: { compraExpiradaEm: agora } });
        await this.evento(tx, a.id, a.compradorId!, AnuncioEventoTipo.COMPRA_EXPIRADA, { automatico: true });
      });
      const deck = await this.nomeDeck(a.id);
      await this.notificar(
        a.vendedorId,
        'Comprador não confirmou a compra',
        `O prazo de ${DIAS_PRAZO_COMPRA} dias para confirmar a compra do ${deck} terminou. A venda continua registrada, mas só conta no seu perfil se o comprador confirmar.`,
        a.id,
      );
    }

    const lembrar = await this.prisma.anuncioBazar.findMany({
      where: { ...pendente, lembreteCompraEm: null, vendidoEm: { lte: dias(DIAS_LEMBRETE_COMPRA), gt: dias(DIAS_PRAZO_COMPRA) } },
      select: { id: true, compradorId: true, vendedor: { select: { nick: true } } },
    });
    for (const a of lembrar) {
      await this.prisma.anuncioBazar.update({ where: { id: a.id }, data: { lembreteCompraEm: agora } });
      const deck = await this.nomeDeck(a.id);
      await this.notificar(
        a.compradorId!,
        'Lembrete: confirme sua compra',
        `${a.vendedor.nick} marcou você como comprador do ${deck}. Confirme se a compra aconteceu.`,
        a.id,
        TIPO_NOTIF_COMPRA,
      );
    }
    return { lembretes: lembrar.length, expiradas: expirar.length };
  }

  // ───────────────────────── comprador / interessado ─────────────────────────

  async registrarInteresse(id: string, user: AuthUser): Promise<{ whatsappUrl: string | null; jaRegistrado: boolean }> {
    const a = await this.prisma.anuncioBazar.findUnique({
      where: { id },
      select: {
        status: true,
        vendedorId: true,
        contatoWhatsapp: true,
        tipo: true,
        cartaNome: true,
        precon: { select: { nome: true } },
        vendedor: { select: { telefone: true, ddi: true } },
      },
    });
    if (!a || a.status !== AnuncioStatus.ATIVO) throw new NotFoundException('Anúncio não está disponível.');
    if (a.vendedorId === user.id) throw new BadRequestException('Este anúncio é seu.');

    const existente = await this.prisma.anuncioInteresse.findUnique({
      where: { anuncioId_userId: { anuncioId: id, userId: user.id } },
    });
    if (!existente) {
      await this.prisma.$transaction(async (tx) => {
        await tx.anuncioInteresse.create({ data: { anuncioId: id, userId: user.id } });
        await this.evento(tx, id, user.id, AnuncioEventoTipo.INTERESSE);
      });
      await this.notificar(a.vendedorId, 'Novo interessado na Feira do Rolo', `${user.nick} tem interesse no seu ${tituloAnuncio(a)}.`, id);
    }

    return {
      whatsappUrl: a.contatoWhatsapp ? linkWhatsapp(a.vendedor.telefone, tituloAnuncio(a), a.vendedor.ddi) : null,
      jaRegistrado: !!existente,
    };
  }

  async responderCompra(id: string, confirmar: boolean, user: AuthUser, motivo?: MotivoRecusaCompra): Promise<AnuncioDetalhe> {
    const a = await this.prisma.anuncioBazar.findUnique({ where: { id } });
    if (!a || a.status !== AnuncioStatus.VENDIDO || a.compradorId !== user.id) {
      throw new ForbiddenException('Você não foi indicado como comprador deste anúncio.');
    }
    if (a.compraConfirmadaEm) throw new ConflictException('Esta compra já foi confirmada.');
    if (a.vendidoEm && a.vendidoEm.getTime() < Date.now() - DIAS_LIMITE_CONFIRMACAO * 86_400_000) {
      throw new ConflictException(`O prazo de ${DIAS_LIMITE_CONFIRMACAO} dias para responder esta compra terminou.`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.anuncioBazar.update({
        where: { id },
        data: confirmar
          ? { compraConfirmadaEm: new Date(), compraExpiradaEm: null }
          : { status: AnuncioStatus.ATIVO, compradorId: null, vendidoEm: null, ...SEM_CONFIRMACAO },
      });
      await this.evento(
        tx,
        id,
        user.id,
        confirmar ? AnuncioEventoTipo.COMPRA_CONFIRMADA : AnuncioEventoTipo.COMPRA_RECUSADA,
        confirmar ? (a.compraExpiradaEm ? { foraDoPrazo: true } : undefined) : motivo ? { motivo } : undefined,
      );
    });
    await this.fecharPedidosDeConfirmacao(user.id, id);

    const deck = await this.nomeDeck(id);
    await this.notificar(
      a.vendedorId,
      confirmar ? 'Venda confirmada na Feira do Rolo' : 'Comprador não confirmou a compra',
      confirmar
        ? `${user.nick} confirmou a compra do ${deck}.`
        : `${user.nick} disse que não comprou o ${deck}. O anúncio voltou a ficar ativo.`,
      id,
    );
    return this.detalhe(id, user);
  }

  // ───────────────────────── admin ─────────────────────────

  async listarAdmin(q?: string, status?: AnuncioStatus, userId?: string, confirmacao?: 'AGUARDANDO' | 'NAO_CONFIRMADA') {
    const where: Prisma.AnuncioBazarWhereInput = {};
    if (status) where.status = status;
    if (confirmacao) {
      Object.assign(where, {
        status: AnuncioStatus.VENDIDO,
        compradorId: { not: null },
        compraConfirmadaEm: null,
        compraExpiradaEm: confirmacao === 'AGUARDANDO' ? null : { not: null },
      });
    }
    if (userId) {
      where.OR = [{ vendedorId: userId }, { compradorId: userId }, { interesses: { some: { userId } } }];
    }
    if (q) {
      const termo = { contains: q, mode: 'insensitive' as const };
      where.AND = [
        {
          OR: [
            { precon: { nome: termo } },
            { cartaNome: termo },
            { vendedor: { nick: termo } },
            { vendedor: { email: termo } },
            { comprador: { nick: termo } },
          ],
        },
      ];
    }
    const anuncios = await this.prisma.anuncioBazar.findMany({
      where,
      include: {
        ...INCLUDE_ANUNCIO,
        vendedor: { select: { ...USUARIO_PUBLICO, nome: true, sobrenome: true, email: true, cidade: true, estado: true } },
        comprador: { select: { ...USUARIO_PUBLICO, nome: true, sobrenome: true, email: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    });
    return anuncios.map((a) => ({
      ...toResumo(a, true),
      vendedor: a.vendedor,
      comprador: a.comprador,
      compraConfirmadaEm: a.compraConfirmadaEm, compraExpiradaEm: a.compraExpiradaEm,
      removidoMotivo: a.removidoMotivo,
      totalInteressados: a._count.interesses,
      atualizadoEm: a.updatedAt,
    }));
  }

  async eventosAdmin(id: string) {
    const a = await this.prisma.anuncioBazar.findUnique({
      where: { id },
      select: {
        id: true,
        fotos: { select: { id: true, url: true }, orderBy: { ordem: 'asc' } },
        interesses: {
          select: { createdAt: true, user: { select: { ...USUARIO_PUBLICO, email: true } } },
          orderBy: { createdAt: 'asc' },
        },
        eventos: {
          select: {
            id: true,
            tipo: true,
            dados: true,
            createdAt: true,
            ator: { select: { ...USUARIO_PUBLICO, email: true, isAdmin: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!a) throw new NotFoundException('Anúncio não encontrado.');
    return a;
  }

  async usuarioAdmin(userId: string) {
    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, nick: true, nome: true, sobrenome: true, email: true, foto: true, createdAt: true },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado.');
    const [anuncios, compras, interesses] = await Promise.all([
      this.prisma.anuncioBazar.findMany({ where: { vendedorId: userId }, include: INCLUDE_ANUNCIO, orderBy: { createdAt: 'desc' } }),
      this.prisma.anuncioBazar.findMany({ where: { compradorId: userId }, include: INCLUDE_ANUNCIO, orderBy: { vendidoEm: 'desc' } }),
      this.prisma.anuncioInteresse.findMany({
        where: { userId },
        include: { anuncio: { include: INCLUDE_ANUNCIO } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      usuario,
      anuncios: anuncios.map((a) => toResumo(a, true)),
      compras: compras.map((a) => ({ ...toResumo(a, true), compraConfirmadaEm: a.compraConfirmadaEm, compraExpiradaEm: a.compraExpiradaEm })),
      interesses: interesses.map((i) => ({ createdAt: i.createdAt, anuncio: toResumo(i.anuncio, true) })),
    };
  }

  async removerAdmin(id: string, motivo: string, admin: AuthUser) {
    const a = await this.prisma.anuncioBazar.findUnique({ where: { id }, select: { status: true, vendedorId: true } });
    if (!a) throw new NotFoundException('Anúncio não encontrado.');
    if (a.status === AnuncioStatus.REMOVIDO) throw new ConflictException('Anúncio já removido.');

    await this.prisma.$transaction(async (tx) => {
      await tx.anuncioBazar.update({ where: { id }, data: { status: AnuncioStatus.REMOVIDO, removidoMotivo: motivo } });
      await this.evento(tx, id, admin.id, AnuncioEventoTipo.REMOVIDO_ADMIN, { motivo, statusAnterior: a.status });
    });
    const deck = await this.nomeDeck(id);
    await this.notificar(a.vendedorId, 'Seu anúncio foi removido da Feira do Rolo', `O anúncio do ${deck} foi removido pela organização. Motivo: ${motivo}`, id);
    return { ok: true };
  }

  // ───────────────────────── apoio ─────────────────────────

  private async vendedorResumo(userId: string): Promise<VendedorResumo> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { ...USUARIO_PUBLICO, cidade: true, estado: true, createdAt: true },
    });
    if (!u) throw new NotFoundException('Vendedor não encontrado.');
    const [vendasConfirmadas, anunciosAtivos, tags] = await Promise.all([
      this.prisma.anuncioBazar.count({ where: { vendedorId: userId, compraConfirmadaEm: { not: null } } }),
      this.prisma.anuncioBazar.count({ where: { vendedorId: userId, status: AnuncioStatus.ATIVO } }),
      tagsDoUsuario(this.prisma, userId),
    ]);
    return {
      id: u.id,
      nick: u.nick,
      foto: u.foto,
      cidade: u.cidade,
      estado: u.estado,
      membroDesde: u.createdAt,
      vendasConfirmadas,
      anunciosAtivos,
      tags,
    };
  }

  private async doDono(id: string, user: AuthUser) {
    const a = await this.prisma.anuncioBazar.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('Anúncio não encontrado.');
    if (a.vendedorId !== user.id) throw new ForbiddenException('Só quem anunciou pode alterar este anúncio.');
    return a;
  }

  private exigirAberto(status: AnuncioStatus) {
    if (!ABERTOS.includes(status)) {
      throw new ConflictException('Anúncio vendido ou removido não pode ser alterado.');
    }
  }

  private async garantirLimiteAbertos(userId: string) {
    const abertos = await this.prisma.anuncioBazar.count({
      where: { vendedorId: userId, status: { in: ABERTOS } },
    });
    if (abertos >= MAX_ANUNCIOS_ABERTOS) {
      throw new ConflictException(`Você já tem ${MAX_ANUNCIOS_ABERTOS} anúncios abertos. Pause ou venda algum antes.`);
    }
  }

  private evento(tx: Tx, anuncioId: string, atorId: string, tipo: AnuncioEventoTipo, dados?: Prisma.InputJsonValue) {
    return tx.anuncioEvento.create({ data: { anuncioId, atorId, tipo, dados } });
  }

  private async nomeDeck(id: string): Promise<string> {
    const a = await this.prisma.anuncioBazar.findUnique({
      where: { id },
      select: { tipo: true, cartaNome: true, precon: { select: { nome: true } } },
    });
    return a ? tituloAnuncio(a) : 'anúncio';
  }

  /** Notificação nunca derruba a operação principal. */
  private async notificar(userId: string, titulo: string, mensagem: string, anuncioId: string, tipo = 'bazar') {
    try {
      await this.notificacoes.criar({
        userId,
        tipo,
        titulo,
        mensagem,
        referenciaTipo: 'anuncio_bazar',
        referenciaId: anuncioId,
      });
    } catch (err) {
      this.logger.warn(`Falha ao notificar ${userId}: ${(err as Error).message}`);
    }
  }
}

export type { AnuncioComIncludes };
