import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AnuncioEventoTipo, AnuncioStatus, DenunciaMotivo, DenunciaStatus, Prisma } from '@prisma/client';

import { AuthUser } from '../auth/strategies/jwt.strategy';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { TagUsuario, tagsDosUsuarios } from './bazar-tags';
import { INCLUDE_ANUNCIO, USUARIO_PUBLICO, tituloAnuncio, toResumo } from './bazar.mapper';
import { BazarService } from './bazar.service';
import { AnalisarDenunciaDto, DenunciarAnuncioDto, ListarDenunciasQuery } from './dto/bazar.dto';

/** Só anúncios visíveis ao público podem ser denunciados. */
const DENUNCIAVEIS: AnuncioStatus[] = [AnuncioStatus.ATIVO, AnuncioStatus.VENDIDO];

const ROTULO_MOTIVO: Record<DenunciaMotivo, string> = {
  JA_VENDIDO: 'Já foi vendido',
  INFORMACAO_ERRADA: 'Informação errada',
  GOLPE: 'Parece golpe',
  OFENSIVO: 'Conteúdo ofensivo',
};

/** Dados de contato e cadastro: só saem nos endpoints de admin. */
const USUARIO_ADMIN = {
  ...USUARIO_PUBLICO,
  nome: true,
  sobrenome: true,
  email: true,
  telefone: true,
  cidade: true,
  estado: true,
  createdAt: true,
} as const;

@Injectable()
export class BazarDenunciasService {
  private readonly logger = new Logger(BazarDenunciasService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
    private readonly bazar: BazarService,
  ) {}

  // ───────────────────────── usuário ─────────────────────────

  async denunciar(anuncioId: string, dto: DenunciarAnuncioDto, user: AuthUser) {
    const a = await this.prisma.anuncioBazar.findUnique({
      where: { id: anuncioId },
      select: { status: true, vendedorId: true, tipo: true, cartaNome: true, precon: { select: { nome: true } } },
    });
    if (!a || !DENUNCIAVEIS.includes(a.status)) throw new NotFoundException('Anúncio não encontrado.');
    if (a.vendedorId === user.id) throw new BadRequestException('Você não pode denunciar o próprio anúncio.');

    const existente = await this.prisma.anuncioDenuncia.findUnique({
      where: { anuncioId_denuncianteId: { anuncioId, denuncianteId: user.id } },
      select: { id: true },
    });
    if (existente) throw new ConflictException('Você já denunciou este anúncio. A organização vai analisar.');

    const denuncia = await this.prisma.$transaction(async (tx) => {
      const d = await tx.anuncioDenuncia.create({
        data: { anuncioId, denuncianteId: user.id, motivo: dto.motivo, comentario: dto.comentario || null },
      });
      await tx.anuncioEvento.create({
        data: {
          anuncioId,
          atorId: user.id,
          tipo: AnuncioEventoTipo.DENUNCIADO,
          dados: { denunciaId: d.id, motivo: dto.motivo },
        },
      });
      return d;
    });

    await this.avisarAdmins(
      'Nova denúncia no Empório Planinauta',
      `${user.nick} denunciou o anúncio do ${tituloAnuncio(a)}: ${ROTULO_MOTIVO[dto.motivo]}.`,
      denuncia.id,
    );
    return { motivo: denuncia.motivo, createdAt: denuncia.createdAt };
  }

  // ───────────────────────── admin ─────────────────────────

  async listar(query: ListarDenunciasQuery) {
    const where: Prisma.AnuncioDenunciaWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.motivo) where.motivo = query.motivo;

    const [itens, porStatus] = await Promise.all([
      this.prisma.anuncioDenuncia.findMany({
        where,
        include: {
          anuncio: {
            include: {
              ...INCLUDE_ANUNCIO,
              vendedor: { select: { ...USUARIO_PUBLICO, email: true, cidade: true, estado: true } },
              _count: { select: { interesses: true, denuncias: true } },
            },
          },
          denunciante: { select: { ...USUARIO_PUBLICO, email: true } },
          analisadaPor: { select: USUARIO_PUBLICO },
        },
        // Abertas primeiro; dentro de cada grupo, as mais recentes.
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        take: 300,
      }),
      this.prisma.anuncioDenuncia.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);

    const contagem = { ABERTA: 0, PROCEDENTE: 0, IMPROCEDENTE: 0 } as Record<DenunciaStatus, number>;
    porStatus.forEach((p) => (contagem[p.status] = p._count._all));

    return {
      contagem,
      itens: itens.map((d) => ({
        id: d.id,
        motivo: d.motivo,
        comentario: d.comentario,
        status: d.status,
        createdAt: d.createdAt,
        analisadaEm: d.analisadaEm,
        resolucao: d.resolucao,
        analisadaPor: d.analisadaPor,
        denunciante: d.denunciante,
        anuncio: {
          ...toResumo(d.anuncio, true),
          vendedor: d.anuncio.vendedor,
          totalDenuncias: d.anuncio._count.denuncias,
        },
      })),
    };
  }

  async detalhe(id: string) {
    const d = await this.prisma.anuncioDenuncia.findUnique({
      where: { id },
      include: {
        anuncio: {
          include: {
            ...INCLUDE_ANUNCIO,
            _count: { select: { interesses: true, denuncias: true } },
            denuncias: {
              where: { id: { not: id } },
              select: {
                id: true,
                motivo: true,
                status: true,
                comentario: true,
                createdAt: true,
                denunciante: { select: USUARIO_PUBLICO },
              },
              orderBy: { createdAt: 'desc' },
            },
          },
        },
        denunciante: { select: USUARIO_ADMIN },
        analisadaPor: { select: USUARIO_PUBLICO },
      },
    });
    if (!d) throw new NotFoundException('Denúncia não encontrada.');

    const vendedorId = d.anuncio.vendedorId;
    const denuncianteId = d.denuncianteId;

    const [vendedor, tags, historicoDenunciante, historicoVendedor, vendasConfirmadas, anunciosAtivos, removidos] =
      await Promise.all([
        this.prisma.user.findUnique({ where: { id: vendedorId }, select: USUARIO_ADMIN }),
        tagsDosUsuarios(this.prisma, [vendedorId, denuncianteId]),
        // Quantas denúncias essa pessoa já fez, e quantas a organização deu razão.
        this.prisma.anuncioDenuncia.groupBy({ by: ['status'], where: { denuncianteId }, _count: { _all: true } }),
        // Denúncias recebidas em qualquer anúncio do vendedor.
        this.prisma.anuncioDenuncia.groupBy({ by: ['status'], where: { anuncio: { vendedorId } }, _count: { _all: true } }),
        this.prisma.anuncioBazar.count({ where: { vendedorId, compraConfirmadaEm: { not: null } } }),
        this.prisma.anuncioBazar.count({ where: { vendedorId, status: AnuncioStatus.ATIVO } }),
        this.prisma.anuncioBazar.count({ where: { vendedorId, status: AnuncioStatus.REMOVIDO } }),
      ]);

    return {
      id: d.id,
      motivo: d.motivo,
      comentario: d.comentario,
      status: d.status,
      createdAt: d.createdAt,
      analisadaEm: d.analisadaEm,
      resolucao: d.resolucao,
      analisadaPor: d.analisadaPor,
      anuncio: {
        ...toResumo(d.anuncio, true),
        descricao: d.anuncio.descricao,
        fotos: d.anuncio.fotos,
        linkLigaMagic: d.anuncio.linkLigaMagic,
        linkListaCartas: d.anuncio.linkListaCartas,
        removidoMotivo: d.anuncio.removidoMotivo,
        atualizadoEm: d.anuncio.updatedAt,
        totalInteressados: d.anuncio._count.interesses,
        outrasDenuncias: d.anuncio.denuncias,
      },
      denunciante: {
        ...d.denunciante,
        tags: tags.get(denuncianteId) ?? [],
        denuncias: this.resumoStatus(historicoDenunciante),
      },
      vendedor: {
        ...vendedor!,
        tags: tags.get(vendedorId) ?? ([] as TagUsuario[]),
        vendasConfirmadas,
        anunciosAtivos,
        anunciosRemovidos: removidos,
        denunciasRecebidas: this.resumoStatus(historicoVendedor),
      },
    };
  }

  async analisar(id: string, dto: AnalisarDenunciaDto, admin: AuthUser) {
    const d = await this.prisma.anuncioDenuncia.findUnique({
      where: { id },
      select: {
        status: true,
        anuncioId: true,
        denuncianteId: true,
        anuncio: { select: { status: true, tipo: true, cartaNome: true, precon: { select: { nome: true } } } },
      },
    });
    if (!d) throw new NotFoundException('Denúncia não encontrada.');
    if (d.status !== DenunciaStatus.ABERTA) throw new ConflictException('Esta denúncia já foi analisada.');
    const procedente = dto.decisao === DenunciaStatus.PROCEDENTE;
    if (dto.removerAnuncio && !procedente) {
      throw new BadRequestException('Só dá para remover o anúncio numa denúncia procedente.');
    }
    const remover = procedente && !!dto.removerAnuncio && d.anuncio.status !== AnuncioStatus.REMOVIDO;

    // Com o anúncio removido, as outras denúncias abertas dele perdem o objeto:
    // fecham como procedentes, com a mesma anotação.
    const encerrar = remover
      ? await this.prisma.anuncioDenuncia.findMany({
          where: { anuncioId: d.anuncioId, status: DenunciaStatus.ABERTA },
          select: { id: true, denuncianteId: true },
        })
      : [{ id, denuncianteId: d.denuncianteId }];

    const agora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.anuncioDenuncia.updateMany({
        where: { id: { in: encerrar.map((e) => e.id) }, status: DenunciaStatus.ABERTA },
        data: { status: dto.decisao, analisadaPorId: admin.id, analisadaEm: agora, resolucao: dto.resolucao },
      });
      await tx.anuncioEvento.create({
        data: {
          anuncioId: d.anuncioId,
          atorId: admin.id,
          tipo: AnuncioEventoTipo.DENUNCIA_ANALISADA,
          dados: { denunciaId: id, decisao: dto.decisao, resolucao: dto.resolucao, encerradas: encerrar.length },
        },
      });
    });

    if (remover) await this.bazar.removerAdmin(d.anuncioId, dto.resolucao, admin);

    const deck = tituloAnuncio(d.anuncio);
    for (const e of encerrar) {
      await this.notificar(
        e.denuncianteId,
        'Sua denúncia foi analisada',
        procedente
          ? `Obrigado! A organização analisou sua denúncia do anúncio do ${deck} e tomou providências.`
          : `A organização analisou sua denúncia do anúncio do ${deck} e não encontrou problema.`,
        d.anuncioId,
      );
    }
    return { ok: true, encerradas: encerrar.length, anuncioRemovido: remover };
  }

  // ───────────────────────── apoio ─────────────────────────

  private resumoStatus(grupos: { status: DenunciaStatus; _count: { _all: number } }[]) {
    const r = { total: 0, abertas: 0, procedentes: 0, improcedentes: 0 };
    for (const g of grupos) {
      r.total += g._count._all;
      if (g.status === DenunciaStatus.ABERTA) r.abertas = g._count._all;
      if (g.status === DenunciaStatus.PROCEDENTE) r.procedentes = g._count._all;
      if (g.status === DenunciaStatus.IMPROCEDENTE) r.improcedentes = g._count._all;
    }
    return r;
  }

  private async avisarAdmins(titulo: string, mensagem: string, denunciaId: string) {
    const admins = await this.prisma.user.findMany({ where: { isAdmin: true }, select: { id: true } });
    for (const a of admins) {
      try {
        await this.notificacoes.criar({
          userId: a.id,
          tipo: 'bazar',
          titulo,
          mensagem,
          referenciaTipo: 'denuncia_bazar',
          referenciaId: denunciaId,
        });
      } catch (err) {
        this.logger.warn(`Falha ao avisar admin ${a.id}: ${(err as Error).message}`);
      }
    }
  }

  private async notificar(userId: string, titulo: string, mensagem: string, anuncioId: string) {
    try {
      await this.notificacoes.criar({
        userId,
        tipo: 'bazar',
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
