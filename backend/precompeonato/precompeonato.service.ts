import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Campeonato, CampeonatoStatus, FaseRodada } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PreconsService } from '../precons/precons.service';
import {
  comandanteFromInscricao,
  deckNomeFromInscricao,
  grupoNomeFromInscricao,
  inscricaoPreconInclude,
  inscricaoWithPreconInclude,
} from '../precons/mappers/to-precon-response';
import { findCampeonatoAtual } from './campeonato-atual';
import { estatisticasDoCampeonato } from './sorteio/ranking';
import { toDateOnly } from './date-only';
import { CreateInscricaoDto } from './dto/create-inscricao.dto';
import { CampeonatoAtualResponseDto } from './dto/campeonato-atual-response.dto';
import { InscricaoResponseDto } from './dto/inscricao-response.dto';
import { JogadorPrecompeonatoResponseDto } from './dto/jogador-precompeonato-response.dto';
import { CampeonatoPublicoDto } from './dto/campeonato-publico.dto';
import { HallDaFamaEntryDto } from './dto/hall-da-fama-response.dto';
import { InscritoAdminResponseDto } from './dto/inscrito-admin-response.dto';
import {
  EstatisticasFullResponseDto,
  MetagameDeckDto,
  MinhasEstatisticasDto,
  TopKillerDto,
} from './dto/estatisticas-response.dto';
import { MinhasMesasResponseDto, MinhasMesaDto } from './dto/minhas-mesas-response.dto';
import { DashboardMetricasResponseDto } from './dto/dashboard-metricas.dto';
import {
  toCampeonatoAtualResponse,
  toInscricaoResponse,
  toInscricaoResumo,
  toInscritoAdminResponse,
  toJogadorResponse,
  sortInscritosAdmin,
} from './mappers/to-precompeonato-response';

/** Mesa encerrada = todos os jogadores têm posicaoFinal (coluna finalizada foi dropada). */
const mesaTorneioFinalizadaWhere = {
  jogadores: {
    some: {},
    every: { posicaoFinal: { not: null } },
  },
};

function isMesaTorneioFinalizada(mesa: {
  jogadores: { posicaoFinal: number | null }[];
}): boolean {
  return (
    mesa.jogadores.length > 0 &&
    mesa.jogadores.every((j) => j.posicaoFinal != null)
  );
}

@Injectable()
export class PrecompeonatoService {
  private readonly logger = new Logger(PrecompeonatoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly preconsService: PreconsService,
  ) {}

  async getAtual(email?: string): Promise<CampeonatoAtualResponseDto> {
    // Público: rascunhos não aparecem até serem publicados.
    const campeonato = await findCampeonatoAtual(this.prisma, { publico: true });

    if (!campeonato) {
      throw new NotFoundException('Nenhum precompeonato encontrado.');
    }

    if (!email) {
      return toCampeonatoAtualResponse(campeonato);
    }

    const emailNormalized = email.trim().toLowerCase();
    const inscricao = await this.prisma.inscricao.findFirst({
      where: {
        campeonatoId: campeonato.id,
        email: { equals: emailNormalized, mode: 'insensitive' },
        ativo: true,
      },
      include: inscricaoPreconInclude,
    });

    return toCampeonatoAtualResponse(campeonato, {
      jaInscrito: !!inscricao,
      inscricao: inscricao ? toInscricaoResumo(inscricao) : null,
    });
  }

  async createInscricao(
    userId: string,
    dto: CreateInscricaoDto,
  ): Promise<InscricaoResponseDto> {
    if (dto.aceiteTermos !== true) {
      throw new BadRequestException('É necessário aceitar as regras do precompeonato.');
    }
    if (dto.aceitePrivacidade !== true) {
      throw new BadRequestException('É necessário aceitar a política de privacidade.');
    }
    if (dto.entrouDiscord !== true) {
      throw new BadRequestException(
        'É necessário confirmar que você entrou no Discord do Diário Planinauta.',
      );
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('Usuário não cadastrado no portal.');
    }

    if ((user.monthlyContribution ?? 0) < 15) {
      throw new ForbiddenException(
        'O tier mínimo para participar do Precompeonato é R$15/mês no APOIA.se.',
      );
    }

    const campeonato = await this.findCampeonatoAtualOrThrow();

    if (campeonato.status !== CampeonatoStatus.INSCRICOES_ABERTAS) {
      throw new ConflictException(
        'As inscrições para o precompeonato atual não estão abertas.',
      );
    }

    const existente = await this.prisma.inscricao.findUnique({
      where: {
        campeonatoId_userId: {
          campeonatoId: campeonato.id,
          userId: user.id,
        },
      },
    });

    if (existente) {
      throw new ConflictException('Você já está inscrito neste precompeonato.');
    }

    // Grupo: obrigatório e válido quando o campeonato usa grupos; proibido quando não usa.
    let grupoId: string | null = null;
    if (campeonato.usaGrupos) {
      if (!dto.grupoId) {
        throw new BadRequestException('Selecione um grupo para se inscrever.');
      }
      const grupo = await this.prisma.grupoCampeonato.findFirst({
        where: { id: dto.grupoId, campeonatoId: campeonato.id },
      });
      if (!grupo) {
        throw new BadRequestException('Grupo inválido para este campeonato.');
      }
      grupoId = grupo.id;
    }

    await this.preconsService.validateForInscricao(
      dto.preconId,
      dto.preconComandanteId,
      dto.preconComandante2Id,
    );
    const aceiteTermosEm = new Date();

    const inscricao = await this.prisma.$transaction(async (tx) => {
      const created = await tx.inscricao.create({
        data: {
          campeonatoId: campeonato.id,
          userId: user.id,
          email: user.email,
          // O nick do portal é o nick do Discord do usuário.
          discordNick: user.nick,
          preconId: dto.preconId,
          preconComandanteId: dto.preconComandanteId,
          preconComandante2Id: dto.preconComandante2Id ?? null,
          grupoId,
          aceiteTermos: true,
          aceiteTermosEm,
          aceitePrivacidade: true,
          entrouDiscord: true,
        },
        include: {
          ...inscricaoWithPreconInclude,
        },
      });

      if (!user.preCampeonatos.includes(campeonato.nome)) {
        await tx.user.update({
          where: { id: user.id },
          data: {
            preCampeonatos: [...user.preCampeonatos, campeonato.nome],
          },
        });
      }

      return created;
    });

    await this.notifyInscricaoConfirmada(user.id, campeonato);

    return toInscricaoResponse(inscricao);
  }

  /** Confirma ao jogador que a inscrição foi aceita. Best-effort. */
  private async notifyInscricaoConfirmada(
    userId: string,
    campeonato: Campeonato,
  ): Promise<void> {
    try {
      await this.prisma.notificacao.create({
        data: {
          userId,
          tipo: 'inscricao_confirmada',
          titulo: 'Inscrição confirmada',
          mensagem: `Sua inscrição em "${campeonato.nome} — ${campeonato.edicao}" foi confirmada. Boa sorte!`,
        },
      });
    } catch (err) {
      this.logger.error('Falha ao notificar inscrição confirmada.', err as Error);
    }
  }

  async listJogadores(campeonatoId?: string): Promise<JogadorPrecompeonatoResponseDto[]> {
    const campeonato = campeonatoId
      ? await this.prisma.campeonato.findUnique({ where: { id: campeonatoId } })
      : await this.findCampeonatoAtualOrThrow();

    if (!campeonato) {
      throw new NotFoundException('Campeonato não encontrado.');
    }

    const inscricoes = await this.prisma.inscricao.findMany({
      where: {
        campeonatoId: campeonato.id,
        ativo: true,
      },
      include: {
        ...inscricaoWithPreconInclude,
        mesas: {
          include: {
            mesa: {
              include: {
                rodada: { select: { numero: true } },
              },
            },
          },
        },
      },
      orderBy: [{ posicao: 'asc' }, { pontos: 'desc' }],
    });

    // Eliminações, PC e OPC calculados a partir das mesas das rodadas finalizadas.
    const stats = await estatisticasDoCampeonato(
      this.prisma,
      campeonato.id,
      inscricoes.map((i) => ({
        id: i.id,
        pontosAjuste: i.pontosAjuste,
        ativo: i.ativo,
        updatedAt: i.updatedAt,
      })),
    );

    // Prisma puts nulls first on ASC by default in PostgreSQL; re-sort nulls last.
    const jogadores = inscricoes.map((i) => toJogadorResponse(i, stats.get(i.id)));
    return jogadores.sort((a, b) => {
      if (a.posicao == null && b.posicao == null) {
        return b.pontos - a.pontos;
      }
      if (a.posicao == null) return 1;
      if (b.posicao == null) return -1;
      if (a.posicao !== b.posicao) return a.posicao - b.posicao;
      return b.pontos - a.pontos;
    });
  }

  /** Campeonatos publicados (não rascunho), para filtros públicos de ranking. */
  async listCampeonatosPublicos(): Promise<CampeonatoPublicoDto[]> {
    const campeonatos = await this.prisma.campeonato.findMany({
      where: { status: { not: CampeonatoStatus.RASCUNHO } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, nome: true, edicao: true },
    });
    return campeonatos;
  }

  /**
   * Hall da Fama: campeões (posição 1) de cada campeonato ENCERRADO, do mais
   * recente ao mais antigo. Campeonato encerrado sem campeão definido ainda
   * aparece com os campos de campeão nulos.
   */
  async getHallDaFama(): Promise<HallDaFamaEntryDto[]> {
    const campeonatos = await this.prisma.campeonato.findMany({
      where: { status: CampeonatoStatus.ENCERRADO },
      orderBy: { dataInicio: 'desc' },
      include: {
        inscricoes: {
          where: { posicao: 1 },
          take: 1,
          include: inscricaoWithPreconInclude,
        },
      },
    });

    return campeonatos.map((c) => {
      const campeao = c.inscricoes[0] ?? null;
      return {
        campeonatoId: c.id,
        campeonatoNome: c.nome,
        edicao: c.edicao,
        dataInicio: toDateOnly(c.dataInicio),
        campeaoNome: campeao?.user.nome ?? null,
        campeaoNick: campeao?.user.nick ?? null,
        comandante: campeao ? comandanteFromInscricao(campeao) : null,
        deckNome: campeao ? deckNomeFromInscricao(campeao) : null,
        grupo: campeao ? grupoNomeFromInscricao(campeao) : null,
        pontos: campeao?.pontos ?? null,
      };
    });
  }

  /**
   * Ranking geral agregado por jogador, somando os pontos de todas as
   * inscrições ativas em todos os campeonatos publicados.
   */
  async getRankingGeral(): Promise<JogadorPrecompeonatoResponseDto[]> {
    const inscricoes = await this.prisma.inscricao.findMany({
      where: {
        ativo: true,
        campeonato: { status: { not: CampeonatoStatus.RASCUNHO } },
      },
      select: {
        userId: true,
        pontos: true,
        user: { select: { nome: true, nick: true } },
        mesas: { select: { kills: true } },
      },
    });

    // Agrega por usuário.
    const porUser = new Map<
      string,
      { nome: string; nick: string; pontos: number; kills: number }
    >();

    for (const i of inscricoes) {
      const atual = porUser.get(i.userId) ?? {
        nome: i.user.nome,
        nick: i.user.nick,
        pontos: 0,
        kills: 0,
      };
      atual.pontos += i.pontos;
      atual.kills += i.mesas.reduce((acc, m) => acc + m.kills, 0);
      porUser.set(i.userId, atual);
    }

    const linhas = [...porUser.entries()]
      .map(([userId, v]) => ({ userId, ...v }))
      .sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome));

    return linhas.map((l, idx) => ({
      id: l.userId,
      deckUrl: null,
      deckNome: '',
      comandante: '',
      grupo: null,
      nomeJogador: l.nome,
      nick: l.nick,
      discordNick: '',
      posicao: idx + 1,
      rodadaAtual: null,
      mesaAtual: null,
      pontos: l.pontos,
      eliminacoes: l.kills,
      pc: null,
      opc: null,
    }));
  }

  async listInscritosAdmin(): Promise<InscritoAdminResponseDto[]> {
    const campeonato = await this.findCampeonatoAtualOrThrow();

    const inscricoes = await this.prisma.inscricao.findMany({
      where: { campeonatoId: campeonato.id },
      include: {
        ...inscricaoWithPreconInclude,
        mesas: {
          where: { mesa: mesaTorneioFinalizadaWhere },
          select: { posicaoFinal: true },
        },
      },
    });

    const inscritos = inscricoes.map(toInscritoAdminResponse);
    return sortInscritosAdmin(inscritos);
  }

  async setInscricaoAtivo(
    inscricaoId: string,
    ativo: boolean,
  ): Promise<InscritoAdminResponseDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();

    if (campeonato.status === CampeonatoStatus.ENCERRADO) {
      throw new ConflictException(
        'Não é possível alterar inscrições de um campeonato encerrado.',
      );
    }

    const inscricao = await this.prisma.inscricao.findFirst({
      where: { id: inscricaoId, campeonatoId: campeonato.id },
      include: {
        ...inscricaoWithPreconInclude,
        mesas: {
          where: { mesa: mesaTorneioFinalizadaWhere },
          select: { posicaoFinal: true },
        },
      },
    });

    if (!inscricao) {
      throw new NotFoundException('Inscrição não encontrada.');
    }

    if (inscricao.ativo === ativo) {
      return toInscritoAdminResponse(inscricao);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.inscricao.update({
        where: { id: inscricao.id },
        data: { ativo },
      });

      if (!ativo) {
        await this.removeCheckInsPendentes(tx, campeonato.id, inscricao.id);
      }
    });

    const updated = await this.prisma.inscricao.findUniqueOrThrow({
      where: { id: inscricao.id },
      include: {
        ...inscricaoWithPreconInclude,
        mesas: {
          where: { mesa: mesaTorneioFinalizadaWhere },
          select: { posicaoFinal: true },
        },
      },
    });

    return toInscritoAdminResponse(updated);
  }

  async getEstatisticas(userId?: string): Promise<EstatisticasFullResponseDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();

    const [gerais, metagame, topKillers] = await Promise.all([
      this.buildEstatisticasGerais(campeonato.id),
      this.buildMetagame(campeonato.id),
      this.buildTopKillers(campeonato.id),
    ]);

    const minhas = userId
      ? await this.buildMinhasEstatisticas(campeonato.id, userId)
      : null;

    return { gerais, metagame, topKillers, ...(minhas ? { minhas } : {}) };
  }

  private async buildEstatisticasGerais(campeonatoId: string) {
    const [totalPartidas, totalJogadores, totalRodadas, decksDistintos] =
      await Promise.all([
        this.prisma.mesaTorneio.count({
          where: {
            ...mesaTorneioFinalizadaWhere,
            rodada: { campeonatoId },
          },
        }),
        this.prisma.inscricao.count({
          where: { campeonatoId, ativo: true },
        }),
        this.prisma.rodada.count({
          where: { campeonatoId },
        }),
        this.prisma.inscricao.findMany({
          where: { campeonatoId, ativo: true },
          select: { preconId: true },
          distinct: ['preconId'],
        }),
      ]);

    return {
      totalPartidas,
      totalJogadores,
      totalRodadas,
      totalDecks: decksDistintos.length,
    };
  }

  private async buildMetagame(campeonatoId: string): Promise<MetagameDeckDto[]> {
    const inscricoes = await this.prisma.inscricao.findMany({
      where: { campeonatoId, ativo: true },
      select: {
        id: true,
        preconId: true,
        precon: { select: { nome: true } },
        preconComandante: { select: { comandante: true } },
        mesas: {
          where: { mesa: mesaTorneioFinalizadaWhere },
          select: { posicaoFinal: true },
        },
      },
    });

    const deckMap = new Map<
      string,
      { deckNome: string; comandante: string; vezesUsado: number; vitorias: number; partidas: number }
    >();

    for (const inscricao of inscricoes) {
      const key = inscricao.preconId;
      const deckNome = inscricao.precon.nome;
      const comandante = inscricao.preconComandante.comandante;
      const existing = deckMap.get(key);

      const partidasJogadas = inscricao.mesas.length;
      const vitoriasCount = inscricao.mesas.filter((m) => m.posicaoFinal === 1).length;

      if (existing) {
        existing.vezesUsado += 1;
        existing.partidas += partidasJogadas;
        existing.vitorias += vitoriasCount;
      } else {
        deckMap.set(key, {
          deckNome,
          comandante,
          vezesUsado: 1,
          partidas: partidasJogadas,
          vitorias: vitoriasCount,
        });
      }
    }

    return Array.from(deckMap.values())
      .map((d) => ({
        deckNome: d.deckNome,
        comandante: d.comandante,
        vezesUsado: d.vezesUsado,
        vitorias: d.vitorias,
        winRate: d.partidas > 0 ? Math.round((d.vitorias / d.partidas) * 100 * 10) / 10 : 0,
      }))
      .sort((a, b) => b.vezesUsado - a.vezesUsado);
  }

  private async buildTopKillers(campeonatoId: string): Promise<TopKillerDto[]> {
    const jogadores = await this.prisma.mesaTorneioJogador.findMany({
      where: {
        mesa: { rodada: { campeonatoId }, ...mesaTorneioFinalizadaWhere },
        kills: { gt: 0 },
      },
      select: {
        kills: true,
        inscricao: {
          select: {
            user: { select: { nick: true } },
          },
        },
      },
    });

    const killsMap = new Map<string, number>();
    for (const j of jogadores) {
      const nick = j.inscricao.user.nick;
      killsMap.set(nick, (killsMap.get(nick) ?? 0) + j.kills);
    }

    return Array.from(killsMap.entries())
      .map(([nick, totalKills]) => ({ nick, totalKills }))
      .sort((a, b) => b.totalKills - a.totalKills)
      .slice(0, 5);
  }

  private async buildMinhasEstatisticas(
    campeonatoId: string,
    userId: string,
  ): Promise<MinhasEstatisticasDto | null> {
    const inscricao = await this.prisma.inscricao.findFirst({
      where: { campeonatoId, userId, ativo: true },
      select: {
        id: true,
        precon: { select: { nome: true } },
        mesas: {
          where: { mesa: mesaTorneioFinalizadaWhere },
          select: { posicaoFinal: true, kills: true },
        },
      },
    });

    if (!inscricao) return null;

    const partidas = inscricao.mesas.length;
    const vitorias = inscricao.mesas.filter((m) => m.posicaoFinal === 1).length;
    const kills = inscricao.mesas.reduce((sum, m) => sum + m.kills, 0);
    const winRate = partidas > 0 ? Math.round((vitorias / partidas) * 100 * 10) / 10 : 0;

    // Buscar todas as inscrições do usuário neste campeonato (em caso de reinscrição com deck diferente)
    const todasInscricoes = await this.prisma.inscricao.findMany({
      where: { campeonatoId, userId },
      select: {
        precon: { select: { nome: true } },
        mesas: {
          where: { mesa: mesaTorneioFinalizadaWhere },
          select: { posicaoFinal: true },
        },
      },
    });

    const deckStats = new Map<string, { partidas: number; vitorias: number }>();
    for (const insc of todasInscricoes) {
      const key = insc.precon.nome;
      const existing = deckStats.get(key) ?? { partidas: 0, vitorias: 0 };
      existing.partidas += insc.mesas.length;
      existing.vitorias += insc.mesas.filter((m) => m.posicaoFinal === 1).length;
      deckStats.set(key, existing);
    }

    const decksMaisUsados = Array.from(deckStats.entries())
      .map(([deckNome, stats]) => ({
        deckNome,
        partidas: stats.partidas,
        vitorias: stats.vitorias,
      }))
      .sort((a, b) => b.partidas - a.partidas);

    return { partidas, vitorias, kills, winRate, decksMaisUsados };
  }

  async getDashboardMetricas(): Promise<DashboardMetricasResponseDto> {
    const [
      totalUsuarios,
      apoiadoresAtivos,
      exApoiadores,
      campeonatosRealizados,
      totalRodadas,
      totalPartidas,
      totalMesasCasuais,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isApoiadorAtivo: true } }),
      this.prisma.user.count({ where: { isExApoiador: true } }),
      this.prisma.campeonato.count(),
      this.prisma.rodada.count(),
      this.prisma.mesaTorneio.count({ where: mesaTorneioFinalizadaWhere }),
      this.prisma.mesa.count(),
    ]);

    // Evolução por rodada (campeonato atual)
    const campeonato = await findCampeonatoAtual(this.prisma);

    let evolucaoRodadas: { label: string; jogadores: number; mesas: number }[] = [];
    let metagameDistribuicao: { comandante: string; quantidade: number }[] = [];
    let topKillsPorRodada: { label: string; kills: number }[] = [];

    if (campeonato) {
      const rodadas = await this.prisma.rodada.findMany({
        where: { campeonatoId: campeonato.id },
        orderBy: { numero: 'asc' },
        include: {
          mesas: {
            where: mesaTorneioFinalizadaWhere,
            include: {
              jogadores: { select: { kills: true } },
            },
          },
        },
      });

      evolucaoRodadas = rodadas.map((r) => ({
        label: `Rodada ${r.numero}`,
        jogadores: r.mesas.reduce((sum, m) => sum + m.jogadores.length, 0),
        mesas: r.mesas.length,
      }));

      topKillsPorRodada = rodadas.map((r) => ({
        label: `Rodada ${r.numero}`,
        kills: r.mesas.reduce(
          (sum, m) => sum + m.jogadores.reduce((s, j) => s + j.kills, 0),
          0,
        ),
      }));

      // Metagame distribuição
      const inscricoes = await this.prisma.inscricao.findMany({
        where: { campeonatoId: campeonato.id, ativo: true },
        select: {
          preconComandante: { select: { comandante: true } },
        },
      });

      const cmdMap = new Map<string, number>();
      for (const i of inscricoes) {
        const cmd = i.preconComandante.comandante.trim();
        cmdMap.set(cmd, (cmdMap.get(cmd) ?? 0) + 1);
      }

      metagameDistribuicao = Array.from(cmdMap.entries())
        .map(([comandante, quantidade]) => ({ comandante, quantidade }))
        .sort((a, b) => b.quantidade - a.quantidade)
        .slice(0, 10);
    }

    return {
      gerais: {
        totalUsuarios,
        apoiadoresAtivos,
        exApoiadores,
        campeonatosRealizados,
        totalRodadas,
        totalPartidas,
        totalMesasCasuais,
      },
      evolucaoRodadas,
      metagameDistribuicao,
      topKillsPorRodada,
    };
  }

  async getMinhasMesas(userId: string): Promise<MinhasMesasResponseDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();

    const inscricao = await this.prisma.inscricao.findFirst({
      where: {
        campeonatoId: campeonato.id,
        userId,
        ativo: true,
      },
      select: { id: true },
    });

    if (!inscricao) {
      return { mesas: [] };
    }

    const mesasJogador = await this.prisma.mesaTorneioJogador.findMany({
      where: { inscricaoId: inscricao.id },
      include: {
        mesa: {
          include: {
            rodada: { select: { numero: true } },
            jogadores: {
              include: {
                inscricao: {
                  include: {
                    user: { select: { nick: true } },
                    precon: { select: { nome: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { mesa: { rodada: { numero: 'asc' } } },
    });

    const mesas: MinhasMesaDto[] = mesasJogador.map((mj) => ({
      id: mj.mesa.id,
      rodadaNumero: mj.mesa.rodada.numero,
      numeroMesa: mj.mesa.numeroMesa,
      finalizada: isMesaTorneioFinalizada(mj.mesa),
      minhaPosicaoFinal: mj.posicaoFinal,
      jogadores: mj.mesa.jogadores.map((j) => ({
        nick: j.inscricao.user.nick,
        deckNome: j.inscricao.precon.nome,
        posicaoFinal: j.posicaoFinal,
      })),
    }));

    return { mesas };
  }

  private async findCampeonatoAtualOrThrow(): Promise<Campeonato> {
    const campeonato = await findCampeonatoAtual(this.prisma);

    if (!campeonato) {
      throw new NotFoundException('Nenhum precompeonato encontrado.');
    }

    return campeonato;
  }

  /** Rodada suíça aberta para check-in (sem mesas sorteadas). */
  private async findRodadaCheckIn(campeonatoId: string) {
    const rodadas = await this.prisma.rodada.findMany({
      where: { campeonatoId, finalizada: false, fase: FaseRodada.SUICA },
      orderBy: { numero: 'asc' },
      include: { _count: { select: { mesas: true } } },
    });
    return rodadas.find((r) => r._count.mesas === 0) ?? null;
  }

  private async removeCheckInsPendentes(
    tx: Pick<PrismaService, 'checkInRodada'>,
    campeonatoId: string,
    inscricaoId: string,
  ): Promise<void> {
    const rodada = await this.findRodadaCheckIn(campeonatoId);
    if (!rodada) return;

    await tx.checkInRodada.deleteMany({
      where: { rodadaId: rodada.id, inscricaoId },
    });
  }
}
