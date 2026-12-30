import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Campeonato, CampeonatoStatus, FaseRodada, Prisma, Rodada } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { hojeRangeUtc } from '../../common/date-range.util';
import {
  CHECKIN_HORA_LIMITE,
  checkInEncerrado,
  prazoCheckIn,
  prazoCheckInLabel,
} from '../constants/checkin';
import { CreateRodadaDto } from '../dto/create-rodada.dto';
import {
  AbrirRodadaContextDto,
  RodadaListItemDto,
  RodadasListResponseDto,
} from '../dto/rodadas-list.dto';
import {
  CheckInStatusDto,
  SorteioMesaDto,
  SorteioSnapshotDto,
} from '../dto/sorteio.dto';
import { RodadaAtualDto } from '../dto/rodada-atual.dto';
import { ProximaRodadaDto } from '../dto/proxima-rodada.dto';
import { SubmitTorneioMesaResultadoDto } from '../dto/submit-torneio-mesa-resultado.dto';
import {
  opponentKey,
  sortearMesasSuico,
  SorteioPlayer,
} from './swiss-pairing';
import { recalcularRanking } from './ranking';
import { TOTAL_RODADAS_SUICAS, tituloRodada } from '../constants/mata-mata';
import { RodadaResumoDto } from '../dto/rodada-resumo.dto';
import { findCampeonatoAtual } from '../campeonato-atual';
import {
  comandanteFromInscricao,
  deckNomeFromInscricao,
  grupoNomeFromInscricao,
  inscricaoPreconInclude,
  inscricaoWithPreconInclude,
} from '../../precons/mappers/to-precon-response';

type InscricaoComUser = Prisma.InscricaoGetPayload<{
  include: typeof inscricaoWithPreconInclude;
}>;

export type ResultadoActor = { id: string; isAdmin: boolean };

/** Mesa com reporte: todos os jogadores têm posicaoFinal. */
function isMesaTorneioReportada(mesa: {
  jogadores: { posicaoFinal: number | null }[];
}): boolean {
  return (
    mesa.jogadores.length > 0 &&
    mesa.jogadores.every((j) => j.posicaoFinal != null)
  );
}

function isMesaTorneioValidada(mesa: { validada: boolean }): boolean {
  return mesa.validada === true;
}

function formatDataRodada(date: Date): string {
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class SorteioService {
  private readonly logger = new Logger(SorteioService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getSnapshot(): Promise<SorteioSnapshotDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    const rodadaCheckIn = await this.findRodadaCheckIn(campeonato.id);
    const rodadaComMesas = await this.findLatestRodadaComMesas(campeonato.id, FaseRodada.SUICA);

    const checkInSource = rodadaCheckIn ?? rodadaComMesas;
    const inscricoes = await this.loadInscricoes(campeonato.id);
    const checkInIds = checkInSource
      ? new Set(
          (
            await this.prisma.checkInRodada.findMany({
              where: { rodadaId: checkInSource.id },
              select: { inscricaoId: true },
            })
          ).map((c) => c.inscricaoId),
        )
      : new Set<string>();

    const eliminacoesMap = await this.buildEliminacoesMap(campeonato.id);
    const mesas = rodadaComMesas ? await this.loadMesasDto(rodadaComMesas.id) : [];

    const rodadaExibida = rodadaCheckIn ?? rodadaComMesas;
    const jaSorteada = !rodadaCheckIn && mesas.length > 0;
    const totalCheckIns = checkInIds.size;

    let podeSortear = false;
    let podeReSortear = false;

    if (rodadaCheckIn) {
      const prevOk = await this.isPreviousRodadaComplete(
        campeonato.id,
        rodadaCheckIn.numero,
      );
      podeSortear =
        prevOk &&
        totalCheckIns >= 3 &&
        (await this.countMesas(rodadaCheckIn.id)) === 0;
    }

    if (rodadaComMesas && !rodadaComMesas.finalizada) {
      const mesasDb = await this.prisma.mesaTorneio.findMany({
        where: { rodadaId: rodadaComMesas.id },
        include: { jogadores: true },
      });
      const hasResults = mesasDb.some((m) =>
        m.jogadores.some((j) => j.posicaoFinal != null),
      );
      podeReSortear = mesasDb.length > 0 && !hasResults;
    }

    return {
      campeonatoId: campeonato.id,
      campeonatoNome: campeonato.nome,
      rodadaId: rodadaExibida?.id ?? null,
      rodadaNumero: rodadaExibida?.numero ?? null,
      dataRodada: rodadaExibida ? formatDataRodada(rodadaExibida.dataRodada) : null,
      jaSorteada,
      totalCheckIns,
      podeSortear,
      podeReSortear,
      jogadores: inscricoes.map((i, index) => ({
        id: i.id,
        nomeJogador: i.user.nome,
        nick: i.user.nick,
        discordNick: i.discordNick,
        deckNome: deckNomeFromInscricao(i),
        comandante: comandanteFromInscricao(i),
        grupo: grupoNomeFromInscricao(i),
        deckUrl: i.deckUrl,
        pontos: i.pontos,
        posicao: i.posicao ?? index + 1,
        eliminacoes: eliminacoesMap.get(i.id) ?? 0,
        checkIn: checkInIds.has(i.id),
      })),
      mesas,
    };
  }

  async listRodadas(campeonatoId?: string): Promise<RodadasListResponseDto> {
    const campeonato = campeonatoId
      ? await this.findCampeonatoOrThrow(campeonatoId)
      : await this.findCampeonatoAtualOrThrow();
    const contexto = await this.buildAbrirRodadaContext(campeonato.id);

    const rodadas = await this.prisma.rodada.findMany({
      where: { campeonatoId: campeonato.id },
      orderBy: { numero: 'desc' },
      include: {
        mesas: {
          orderBy: { numeroMesa: 'asc' },
          include: {
            jogadores: {
              include: {
                inscricao: {
                  include: {
                    user: { select: { nick: true } },
                    ...inscricaoPreconInclude,
                  },
                },
              },
            },
          },
        },
        _count: { select: { checkIns: true } },
      },
    });

    const items: RodadaListItemDto[] = rodadas.map((r) => {
      let status: RodadaListItemDto['status'];
      if (r.finalizada) {
        status = 'FINALIZADA';
      } else if (r.mesas.length > 0) {
        status = 'EM_ANDAMENTO';
      } else {
        status = 'CHECK_IN';
      }

      let mesasPendentes = 0;
      let mesasFinalizadas = 0;
      const mesas = r.mesas.map((m) => {
        const pendente = !isMesaTorneioValidada(m);
        if (pendente) mesasPendentes++;
        else mesasFinalizadas++;
        return {
          id: m.id,
          numeroMesa: m.numeroMesa,
          pendente,
          jogadores: m.jogadores.map((j) => ({
            inscricaoId: j.inscricaoId,
            nick: j.inscricao.user.nick,
            comandante: comandanteFromInscricao(j.inscricao),
          })),
        };
      });

      return {
        id: r.id,
        numero: r.numero,
        fase: r.fase,
        titulo: tituloRodada(r),
        dataRodada: formatDataRodada(r.dataRodada),
        status,
        totalCheckIns: r._count.checkIns,
        mesasPendentes,
        mesasFinalizadas,
        mesas,
      };
    });

    return { contexto, rodadas: items };
  }

  async abrirRodada(dto: CreateRodadaDto): Promise<SorteioSnapshotDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    this.assertCampeonatoNotEncerrado(campeonato);

    const existingCheckIn = await this.findRodadaCheckIn(campeonato.id);
    if (existingCheckIn) {
      throw new ConflictException(
        'Já existe uma rodada aberta para check-in. Finalize o sorteio ou aguarde.',
      );
    }

    const duplicate = await this.prisma.rodada.findUnique({
      where: {
        campeonatoId_numero: {
          campeonatoId: campeonato.id,
          numero: dto.numero,
        },
      },
    });
    if (duplicate) {
      throw new ConflictException(
        `Já existe a rodada ${dto.numero} neste campeonato.`,
      );
    }

    const prevOk = await this.isPreviousRodadaComplete(
      campeonato.id,
      dto.numero,
    );
    if (!prevOk) {
      throw new ConflictException(
        'Existem mesas pendentes na rodada anterior. Finalize-as antes de abrir uma nova rodada.',
      );
    }

    const dataRodada = new Date(`${dto.dataRodada}T12:00:00.000Z`);

    const rodada = await this.prisma.rodada.create({
      data: {
        campeonatoId: campeonato.id,
        numero: dto.numero,
        dataRodada,
        ativa: false,
      },
    });

    await this.notifyRodadaNova(campeonato, rodada);

    return this.getSnapshot();
  }

  async adminToggleCheckIn(
    inscricaoId: string,
    checkIn: boolean,
  ): Promise<SorteioSnapshotDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    this.assertCampeonatoNotEncerrado(campeonato);

    const rodada = await this.findRodadaCheckIn(campeonato.id);
    if (!rodada) {
      throw new ConflictException('Nenhuma rodada aberta para check-in.');
    }

    if ((await this.countMesas(rodada.id)) > 0) {
      throw new ConflictException(
        'As mesas desta rodada já foram sorteadas. Check-in encerrado.',
      );
    }
    this.assertPrazoCheckIn(rodada);

    const inscricao = await this.prisma.inscricao.findFirst({
      where: {
        id: inscricaoId,
        campeonatoId: campeonato.id,
        ativo: true,
      },
    });

    if (!inscricao) {
      throw new NotFoundException('Inscrição não encontrada ou inativa.');
    }

    if (checkIn) {
      await this.prisma.checkInRodada.upsert({
        where: {
          rodadaId_inscricaoId: {
            rodadaId: rodada.id,
            inscricaoId: inscricao.id,
          },
        },
        create: { rodadaId: rodada.id, inscricaoId: inscricao.id },
        update: {},
      });
    } else {
      await this.prisma.checkInRodada.deleteMany({
        where: { rodadaId: rodada.id, inscricaoId: inscricao.id },
      });
    }

    return this.getSnapshot();
  }

  async reSortearMesas(): Promise<SorteioSnapshotDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    this.assertCampeonatoNotEncerrado(campeonato);

    const rodada = await this.findLatestRodadaComMesas(campeonato.id, FaseRodada.SUICA);
    if (!rodada) {
      throw new BadRequestException('Nenhuma rodada sorteada para re-sortear.');
    }

    if (rodada.finalizada) {
      throw new ConflictException('Esta rodada já foi finalizada.');
    }

    const mesas = await this.prisma.mesaTorneio.findMany({
      where: { rodadaId: rodada.id },
      include: { jogadores: true },
    });

    if (mesas.length === 0) {
      throw new BadRequestException('Esta rodada ainda não possui mesas sorteadas.');
    }

    const hasResults = mesas.some((m) =>
      m.jogadores.some((j) => j.posicaoFinal != null),
    );
    if (hasResults) {
      throw new ConflictException(
        'Não é possível re-sortear: já existem resultados registrados.',
      );
    }

    // Apagar as mesas antigas e recriar acontece na mesma transação (dentro de
    // executeSorteio) para não deixar a rodada sem mesas se o sorteio falhar.
    // Não notifica: re-sorteio não deve gerar avisos duplicados.
    await this.executeSorteio(campeonato, rodada, {
      apagarMesasExistentes: true,
      notificar: false,
    });

    return this.getSnapshot();
  }

  /**
   * Próxima rodada agendada (não finalizada, dataRodada >= hoje) do campeonato
   * público mais recente. Resiliente: retorna null se não houver campeonato
   * publicado ou rodada futura. Usado para o aviso na página do precompeonato.
   */
  async getProximaRodada(): Promise<ProximaRodadaDto | null> {
    const campeonato = await findCampeonatoAtual(this.prisma, { publico: true });
    if (!campeonato) return null;

    const { inicio } = hojeRangeUtc();
    const rodada = await this.prisma.rodada.findFirst({
      where: {
        campeonatoId: campeonato.id,
        finalizada: false,
        dataRodada: { gte: inicio },
      },
      orderBy: [{ dataRodada: 'asc' }, { numero: 'asc' }],
    });
    if (!rodada) return null;

    const diffMs = rodada.dataRodada.getTime() - inicio.getTime();
    const diasRestantes = Math.max(0, Math.round(diffMs / (24 * 60 * 60 * 1000)));

    return {
      numero: rodada.numero,
      fase: rodada.fase,
      titulo: tituloRodada(rodada),
      dataRodada: formatDataRodada(rodada.dataRodada),
      diasRestantes,
    };
  }

  /** Rodadas já sorteadas do campeonato atual (histórico para os inscritos). */
  async listarRodadasResumo(): Promise<RodadaResumoDto[]> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    const rodadas = await this.prisma.rodada.findMany({
      where: { campeonatoId: campeonato.id, mesas: { some: {} } },
      orderBy: { numero: 'asc' },
      include: { _count: { select: { mesas: true } } },
    });
    return rodadas.map((r) => ({
      id: r.id,
      numero: r.numero,
      fase: r.fase,
      titulo: tituloRodada(r),
      dataRodada: formatDataRodada(r.dataRodada),
      finalizada: r.finalizada,
      totalMesas: r._count.mesas,
    }));
  }

  /**
   * Rodada ativa (ou a última com mesas). Com `numero`, devolve aquela rodada
   * do campeonato atual (usado nas abas de histórico).
   */
  async getRodadaAtual(numero?: number): Promise<RodadaAtualDto | null> {
    const campeonato = await this.findCampeonatoAtualOrThrow();

    if (numero !== undefined) {
      const escolhida = await this.prisma.rodada.findFirst({
        where: { campeonatoId: campeonato.id, numero, mesas: { some: {} } },
      });
      if (!escolhida) {
        throw new NotFoundException('Rodada não encontrada.');
      }
      return this.buildRodadaDto(escolhida);
    }


    const ativa = await this.prisma.rodada.findFirst({
      where: {
        campeonatoId: campeonato.id,
        ativa: true,
        mesas: { some: {} },
      },
      orderBy: { numero: 'desc' },
    });

    const rodada =
      ativa ?? (await this.findLatestRodadaComMesas(campeonato.id));

    if (!rodada) {
      return null;
    }

    return this.buildRodadaDto(rodada);
  }

  /** Detalhe completo de qualquer rodada, de qualquer campeonato (admin). */
  async getRodadaDetalhe(rodadaId: string): Promise<RodadaAtualDto> {
    const rodada = await this.prisma.rodada.findUnique({ where: { id: rodadaId } });
    if (!rodada) {
      throw new NotFoundException('Rodada não encontrada.');
    }
    return this.buildRodadaDto(rodada);
  }

  private async buildRodadaDto(rodada: Rodada): Promise<RodadaAtualDto> {
    const mesas = await this.prisma.mesaTorneio.findMany({
      where: { rodadaId: rodada.id },
      orderBy: { numeroMesa: 'asc' },
      include: {
        jogadores: {
          // Cabeça de chave primeiro (mata-mata), depois pela classificação.
          orderBy: [{ cabecaChave: 'desc' }, { inscricao: { posicao: 'asc' } }],
          include: {
            inscricao: {
              include: inscricaoWithPreconInclude,
            },
          },
        },
      },
    });

    const todasValidadas =
      mesas.length > 0 && mesas.every((m) => isMesaTorneioValidada(m));

    return {
      id: rodada.id,
      numero: rodada.numero,
      fase: rodada.fase,
      titulo: tituloRodada(rodada),
      dataRodada: formatDataRodada(rodada.dataRodada),
      ativa: rodada.ativa,
      finalizada: rodada.finalizada,
      podeFinalizar: !rodada.finalizada && todasValidadas,
      mesas: mesas.map((m) => ({
        id: m.id,
        numeroMesa: m.numeroMesa,
        finalizada: isMesaTorneioReportada(m),
        validada: m.validada,
        validadaEm: m.validadaEm?.toISOString() ?? null,
        linkPartida: m.linkPartida,
        empate: m.empate,
        empatadosInscricaoIds: m.empatadosInscricaoIds,
        jogadores: m.jogadores.map((j) => ({
          inscricaoId: j.inscricao.id,
          nome: j.inscricao.user.nome,
          nickname: j.inscricao.user.nick,
          comandante: comandanteFromInscricao(j.inscricao),
          deckNome: deckNomeFromInscricao(j.inscricao),
          deckUrl: j.inscricao.deckUrl,
          grupo: grupoNomeFromInscricao(j.inscricao),
          rankingCampeonato: j.inscricao.posicao,
          posicaoFinal: j.posicaoFinal,
          kills: j.kills,
          cabecaChave: j.cabecaChave,
        })),
      })),
    };
  }

  /**
   * Salva só o link da partida de uma mesa de torneio. Mesmas regras de quem
   * pode gravar o resultado: jogador da mesa ou admin; rodada finalizada só admin.
   */
  async salvarLinkMesa(
    mesaId: string,
    linkPartida: string,
    actor: ResultadoActor,
  ): Promise<RodadaAtualDto> {
    const mesa = await this.prisma.mesaTorneio.findUnique({
      where: { id: mesaId },
      include: {
        jogadores: { include: { inscricao: { select: { userId: true } } } },
        rodada: true,
      },
    });

    if (!mesa) {
      throw new NotFoundException('Mesa não encontrada.');
    }

    if (mesa.rodada.finalizada && !actor.isAdmin) {
      throw new ConflictException('A rodada já foi finalizada.');
    }

    const naMesa = mesa.jogadores.some((j) => j.inscricao.userId === actor.id);
    if (!actor.isAdmin && !naMesa) {
      throw new ForbiddenException(
        'Apenas jogadores desta mesa ou admin podem alterar o link.',
      );
    }

    await this.prisma.mesaTorneio.update({
      where: { id: mesaId },
      data: { linkPartida: linkPartida.trim() },
    });

    return this.buildRodadaDto(mesa.rodada);
  }

  async submitMesaResultado(
    mesaId: string,
    dto: SubmitTorneioMesaResultadoDto,
    actor: ResultadoActor,
  ): Promise<RodadaAtualDto> {
    const mesa = await this.prisma.mesaTorneio.findUnique({
      where: { id: mesaId },
      include: {
        jogadores: {
          include: { inscricao: { select: { userId: true } } },
        },
        rodada: true,
      },
    });

    if (!mesa) {
      throw new NotFoundException('Mesa não encontrada.');
    }

    // Rodada finalizada só pode ser corrigida por admin (ranking é recalculado).
    if (mesa.rodada.finalizada && !actor.isAdmin) {
      throw new ConflictException('A rodada já foi finalizada.');
    }

    const naMesa = mesa.jogadores.some((j) => j.inscricao.userId === actor.id);
    if (!actor.isAdmin && !naMesa) {
      throw new ForbiddenException(
        'Apenas jogadores desta mesa ou admin podem gravar o resultado.',
      );
    }

    if (mesa.validada && !actor.isAdmin) {
      throw new ConflictException('Esta mesa já foi validada.');
    }

    const alocados = new Set(mesa.jogadores.map((j) => j.inscricaoId));
    const payloadIds = dto.jogadores.map((j) => j.inscricaoId);

    if (payloadIds.length !== alocados.size) {
      throw new BadRequestException(
        'Informe o resultado de todos os jogadores da mesa.',
      );
    }

    for (const id of payloadIds) {
      if (!alocados.has(id)) {
        throw new BadRequestException(
          `Inscrição ${id} não pertence a esta mesa.`,
        );
      }
    }

    const empate = dto.empate === true;
    const empatados = empate
      ? [...new Set(dto.empatadosInscricaoIds ?? [])]
      : [];

    if (empate && empatados.length < 2) {
      throw new BadRequestException(
        'Marque pelo menos dois jogadores empatados.',
      );
    }

    for (const id of empatados) {
      if (!alocados.has(id)) {
        throw new BadRequestException(
          `Empatado ${id} não pertence a esta mesa.`,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const jogador of dto.jogadores) {
        await tx.mesaTorneioJogador.updateMany({
          where: { mesaId, inscricaoId: jogador.inscricaoId },
          data: {
            posicaoFinal: jogador.posicao,
            kills: jogador.kills,
          },
        });
      }

      await tx.mesaTorneio.update({
        where: { id: mesaId },
        data: {
          empate,
          empatadosInscricaoIds: empatados,
          validada: actor.isAdmin,
          validadaEm: actor.isAdmin ? new Date() : null,
          ...(dto.linkPartida !== undefined
            ? { linkPartida: dto.linkPartida }
            : {}),
        },
      });

      // Mata-mata não altera a classificação (e não pode reordenar os cabeças de chave).
      if (mesa.rodada.finalizada && mesa.rodada.fase === FaseRodada.SUICA) {
        await recalcularRanking(tx, mesa.rodada.campeonatoId);
      }
    });

    return this.buildRodadaDto(mesa.rodada);
  }

  async finalizarRodada(rodadaId: string): Promise<RodadaAtualDto> {
    const rodada = await this.prisma.rodada.findUnique({
      where: { id: rodadaId },
      include: {
        mesas: {
          include: { jogadores: true },
        },
      },
    });

    if (!rodada) {
      throw new NotFoundException('Rodada não encontrada.');
    }

    if (rodada.finalizada) {
      throw new ConflictException('Esta rodada já foi finalizada.');
    }

    if (rodada.mesas.length === 0) {
      throw new BadRequestException('A rodada não possui mesas.');
    }

    if (!rodada.mesas.every((m) => isMesaTorneioValidada(m))) {
      throw new ConflictException(
        'Todas as mesas precisam estar validadas antes de finalizar a rodada.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Trava atômica: só a primeira transação a marcar `finalizada` prossegue.
      const lock = await tx.rodada.updateMany({
        where: { id: rodadaId, finalizada: false },
        data: { finalizada: true, ativa: false },
      });
      if (lock.count !== 1) {
        throw new ConflictException('Esta rodada já foi finalizada.');
      }

      // Pontos e posições derivados das mesas (idempotente). Mata-mata não mexe na classificação.
      if (rodada.fase === FaseRodada.SUICA) {
        await recalcularRanking(tx, rodada.campeonatoId);
      }
    });

    await this.notifyResultadoPublicado(rodada.id, tituloRodada(rodada));

    const rodadaAtual = await this.getRodadaAtual();
    if (!rodadaAtual) {
      throw new NotFoundException('Rodada não encontrada após finalizar.');
    }
    return rodadaAtual;
  }

  /** Notifica os jogadores de uma rodada que os resultados foram publicados. */
  private async notifyResultadoPublicado(
    rodadaId: string,
    titulo: string,
  ): Promise<void> {
    const jogadores = await this.prisma.mesaTorneioJogador.findMany({
      where: { mesa: { rodadaId } },
      select: { inscricao: { select: { userId: true } } },
    });

    const userIds = [...new Set(jogadores.map((j) => j.inscricao.userId))];
    if (userIds.length === 0) return;

    try {
      await this.prisma.notificacao.createMany({
        data: userIds.map((userId) => ({
          userId,
          tipo: 'resultado_publicado',
          titulo: `Resultados: ${titulo}`,
          mensagem: `Os resultados de ${titulo} foram publicados. Confira!`,
        })),
      });
    } catch (err) {
      this.logger.error('Falha ao notificar resultado publicado.', err as Error);
    }
  }

  async getCheckInStatus(userId: string): Promise<CheckInStatusDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    const inscricao = await this.prisma.inscricao.findUnique({
      where: {
        campeonatoId_userId: { campeonatoId: campeonato.id, userId },
      },
    });

    const rodada = await this.findRodadaCheckIn(campeonato.id);

    if (!rodada) {
      return {
        rodadaId: null,
        rodadaNumero: null,
        checkIn: false,
        jaInscrito: !!inscricao?.ativo,
        podeCheckIn: false,
        prazoCheckIn: null,
        checkInEncerrado: false,
      };
    }

    if (!inscricao || !inscricao.ativo) {
      return {
        rodadaId: rodada.id,
        rodadaNumero: rodada.numero,
        checkIn: false,
        jaInscrito: false,
        podeCheckIn: false,
        prazoCheckIn: prazoCheckIn(rodada.dataRodada).toISOString(),
        checkInEncerrado: checkInEncerrado(rodada.dataRodada),
      };
    }

    const mesasCount = await this.countMesas(rodada.id);
    const checkIn = await this.prisma.checkInRodada.findUnique({
      where: {
        rodadaId_inscricaoId: {
          rodadaId: rodada.id,
          inscricaoId: inscricao.id,
        },
      },
    });

    const encerrado = checkInEncerrado(rodada.dataRodada);
    return {
      rodadaId: rodada.id,
      rodadaNumero: rodada.numero,
      checkIn: !!checkIn,
      jaInscrito: true,
      podeCheckIn: mesasCount === 0 && !encerrado,
      prazoCheckIn: prazoCheckIn(rodada.dataRodada).toISOString(),
      checkInEncerrado: encerrado,
    };
  }

  async checkIn(userId: string): Promise<CheckInStatusDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    this.assertCampeonatoNotEncerrado(campeonato);

    const inscricao = await this.prisma.inscricao.findUnique({
      where: {
        campeonatoId_userId: { campeonatoId: campeonato.id, userId },
      },
    });

    if (!inscricao || !inscricao.ativo) {
      throw new NotFoundException('Você não está inscrito neste precompeonato.');
    }

    const rodada = await this.findRodadaCheckIn(campeonato.id);
    if (!rodada) {
      throw new ConflictException('Nenhuma rodada aberta para check-in.');
    }

    if ((await this.countMesas(rodada.id)) > 0) {
      throw new ConflictException(
        'As mesas desta rodada já foram sorteadas. Check-in encerrado.',
      );
    }

    await this.prisma.checkInRodada.upsert({
      where: {
        rodadaId_inscricaoId: {
          rodadaId: rodada.id,
          inscricaoId: inscricao.id,
        },
      },
      create: { rodadaId: rodada.id, inscricaoId: inscricao.id },
      update: {},
    });

    return this.getCheckInStatus(userId);
  }

  async cancelCheckIn(userId: string): Promise<CheckInStatusDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    const inscricao = await this.prisma.inscricao.findUnique({
      where: {
        campeonatoId_userId: { campeonatoId: campeonato.id, userId },
      },
    });

    if (!inscricao) {
      throw new NotFoundException('Você não está inscrito neste precompeonato.');
    }

    const rodada = await this.findRodadaCheckIn(campeonato.id);
    if (!rodada) {
      return this.getCheckInStatus(userId);
    }

    if ((await this.countMesas(rodada.id)) > 0) {
      throw new ConflictException(
        'As mesas desta rodada já foram sorteadas. Não é possível cancelar o check-in.',
      );
    }
    this.assertPrazoCheckIn(rodada);

    await this.prisma.checkInRodada.deleteMany({
      where: { rodadaId: rodada.id, inscricaoId: inscricao.id },
    });

    return this.getCheckInStatus(userId);
  }

  async sortearMesas(): Promise<SorteioSnapshotDto> {
    const campeonato = await this.findCampeonatoAtualOrThrow();
    this.assertCampeonatoNotEncerrado(campeonato);

    const rodada = await this.findRodadaCheckIn(campeonato.id);
    if (!rodada) {
      throw new BadRequestException(
        'Nenhuma rodada aberta para check-in. Abra uma rodada antes de sortear.',
      );
    }

    if ((await this.countMesas(rodada.id)) > 0) {
      throw new ConflictException(
        'Esta rodada já possui mesas sorteadas. Use re-sortear se ainda não houver resultados.',
      );
    }

    await this.executeSorteio(campeonato, rodada);

    return this.getSnapshot();
  }

  private async executeSorteio(
    campeonato: Campeonato,
    rodada: Rodada,
    opts: { apagarMesasExistentes?: boolean; notificar?: boolean } = {},
  ): Promise<void> {
    const { apagarMesasExistentes = false, notificar = true } = opts;
    const prevOk = await this.isPreviousRodadaComplete(
      campeonato.id,
      rodada.numero,
    );
    if (!prevOk) {
      throw new ConflictException(
        'Existem mesas pendentes na rodada anterior. Finalize-as antes de sortear.',
      );
    }

    const checkIns = (
      await this.prisma.checkInRodada.findMany({
        where: { rodadaId: rodada.id },
        include: {
          inscricao: {
            include: {
              user: { select: { nome: true, nick: true } },
              ...inscricaoPreconInclude,
            },
          },
        },
      })
    ).filter((c) => c.inscricao.ativo);

    if (checkIns.length < 3) {
      throw new BadRequestException(
        'É necessário pelo menos 3 jogadores com check-in para sortear as mesas.',
      );
    }

    const players: SorteioPlayer[] = checkIns.map((c) => ({
      id: c.inscricaoId,
      pontos: c.inscricao.pontos,
      deckNome: deckNomeFromInscricao(c.inscricao),
      grupo: grupoNomeFromInscricao(c.inscricao),
    }));

    const opponents = await this.buildOpponentSet(campeonato.id, rodada.numero);
    const mesasPlan = sortearMesasSuico(players, rodada.numero, opponents, {
      usaGrupos: campeonato.usaGrupos,
    });

    if (mesasPlan.length === 0) {
      throw new BadRequestException(
        'Não foi possível formar mesas com os check-ins atuais.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Re-sorteio: apaga as mesas antigas na MESMA transação da recriação,
      // para nunca deixar a rodada sem mesas se algo falhar no meio.
      if (apagarMesasExistentes) {
        await tx.mesaTorneio.deleteMany({ where: { rodadaId: rodada.id } });
      }

      await tx.rodada.updateMany({
        where: { campeonatoId: campeonato.id, ativa: true },
        data: { ativa: false },
      });
      await tx.rodada.update({
        where: { id: rodada.id },
        data: { ativa: true },
      });

      if (campeonato.status === CampeonatoStatus.INSCRICOES_ABERTAS) {
        await tx.campeonato.update({
          where: { id: campeonato.id },
          data: { status: CampeonatoStatus.EM_ANDAMENTO },
        });
      }

      for (const mesa of mesasPlan) {
        const created = await tx.mesaTorneio.create({
          data: {
            rodadaId: rodada.id,
            numeroMesa: mesa.numeroMesa,
          },
        });
        await tx.mesaTorneioJogador.createMany({
          data: mesa.jogadorIds.map((inscricaoId) => ({
            mesaId: created.id,
            inscricaoId,
          })),
        });
      }
    });

    // Não notifica em re-sorteio para evitar avisos duplicados/desatualizados.
    if (notificar) {
      const userIdPorInscricao = new Map(
        checkIns.map((c) => [c.inscricaoId, c.inscricao.userId]),
      );
      await this.notifyMesasSorteadas(
        rodada.numero,
        mesasPlan,
        userIdPorInscricao,
      );
    }
  }

  /** Notifica cada jogador em qual mesa caiu na rodada recém-sorteada. Best-effort. */
  private async notifyMesasSorteadas(
    numero: number,
    mesasPlan: { numeroMesa: number; jogadorIds: string[] }[],
    userIdPorInscricao: Map<string, string>,
  ): Promise<void> {
    const dados: {
      userId: string;
      tipo: string;
      titulo: string;
      mensagem: string;
    }[] = [];

    for (const mesa of mesasPlan) {
      for (const inscricaoId of mesa.jogadorIds) {
        const userId = userIdPorInscricao.get(inscricaoId);
        if (!userId) {
          this.logger.warn(
            `Sorteio: inscrição ${inscricaoId} sem userId no mapa — jogador não notificado.`,
          );
          continue;
        }
        dados.push({
          userId,
          tipo: 'mesas_sorteadas',
          titulo: `Mesas da rodada ${numero} sorteadas`,
          mensagem: `Você foi alocado na mesa ${mesa.numeroMesa} da rodada ${numero}. Boa partida!`,
        });
      }
    }

    if (dados.length === 0) return;

    try {
      await this.prisma.notificacao.createMany({ data: dados });
    } catch (err) {
      this.logger.error('Falha ao notificar mesas sorteadas.', err as Error);
    }
  }

  private async buildAbrirRodadaContext(
    campeonatoId: string,
  ): Promise<AbrirRodadaContextDto> {
    const last = await this.prisma.rodada.findFirst({
      where: { campeonatoId },
      orderBy: { numero: 'desc' },
    });
    const proximoNumero = (last?.numero ?? 0) + 1;
    const rodadaCheckIn = await this.findRodadaCheckIn(campeonatoId);

    const suicas = await this.prisma.rodada.count({ where: { campeonatoId, fase: FaseRodada.SUICA } });
    if (!rodadaCheckIn && suicas >= TOTAL_RODADAS_SUICAS) {
      return {
        proximoNumero,
        podeAbrirRodada: false,
        bloqueioMotivo: `As ${TOTAL_RODADAS_SUICAS} rodadas suíças já foram criadas. Siga para o mata-mata.`,
        rodadaCheckInId: null,
      };
    }

    if (rodadaCheckIn) {
      return {
        proximoNumero,
        podeAbrirRodada: false,
        bloqueioMotivo: 'Já existe uma rodada aberta para check-in.',
        rodadaCheckInId: rodadaCheckIn.id,
      };
    }

    const prevOk = await this.isPreviousRodadaComplete(
      campeonatoId,
      proximoNumero,
    );
    if (!prevOk) {
      return {
        proximoNumero,
        podeAbrirRodada: false,
        bloqueioMotivo:
          'Existem mesas pendentes na rodada anterior. Finalize-as antes de abrir uma nova rodada.',
        rodadaCheckInId: null,
      };
    }

    return {
      proximoNumero,
      podeAbrirRodada: true,
      bloqueioMotivo: null,
      rodadaCheckInId: null,
    };
  }

  private async isPreviousRodadaComplete(
    campeonatoId: string,
    rodadaNumero: number,
  ): Promise<boolean> {
    if (rodadaNumero <= 1) return true;

    const prev = await this.prisma.rodada.findFirst({
      where: {
        campeonatoId,
        numero: rodadaNumero - 1,
      },
      include: { mesas: { include: { jogadores: true } } },
    });

    if (!prev || prev.mesas.length === 0) return true;

    return prev.mesas.every((m) => isMesaTorneioValidada(m));
  }

  private async notifyRodadaNova(
    campeonato: Campeonato,
    rodada: Rodada,
  ): Promise<void> {
    const inscricoes = await this.prisma.inscricao.findMany({
      where: { campeonatoId: campeonato.id, ativo: true },
      select: { userId: true },
    });

    if (inscricoes.length === 0) return;

    const dataFmt = formatDataRodada(rodada.dataRodada);
    try {
      await this.prisma.notificacao.createMany({
        data: inscricoes.map((i) => ({
          userId: i.userId,
          tipo: 'rodada_nova',
          titulo: `Rodada ${rodada.numero} aberta`,
          mensagem: `Check-in disponível para a rodada ${rodada.numero} (${dataFmt}). Faça o seu até ${prazoCheckInLabel(rodada.dataRodada)}.`,
        })),
      });
    } catch (err) {
      this.logger.error('Falha ao notificar rodada nova.', err as Error);
    }
  }

  /**
   * Notifica os jogadores das rodadas de torneio marcadas para hoje (UTC-3).
   * Se a rodada já tem mesas sorteadas, notifica os jogadores das mesas;
   * caso contrário, notifica os inscritos ativos do campeonato.
   * Chamado por cron diário. Retorna quantas notificações foram criadas.
   */
  async notificarRodadasDeHoje(): Promise<number> {
    const { inicio, fim } = hojeRangeUtc();

    const rodadas = await this.prisma.rodada.findMany({
      where: {
        finalizada: false,
        dataRodada: { gte: inicio, lte: fim },
      },
      include: {
        mesas: { include: { jogadores: { include: { inscricao: { select: { userId: true } } } } } },
      },
    });

    const dados: {
      userId: string;
      tipo: string;
      titulo: string;
      mensagem: string;
    }[] = [];

    for (const rodada of rodadas) {
      const userIds = new Set<string>();

      const jogadoresSorteados = rodada.mesas.flatMap((m) => m.jogadores);
      if (jogadoresSorteados.length > 0) {
        for (const j of jogadoresSorteados) userIds.add(j.inscricao.userId);
      } else {
        const inscritos = await this.prisma.inscricao.findMany({
          where: { campeonatoId: rodada.campeonatoId, ativo: true },
          select: { userId: true },
        });
        for (const i of inscritos) userIds.add(i.userId);
      }

      for (const uid of userIds) {
        dados.push({
          userId: uid,
          tipo: 'dia_do_evento',
          titulo: `${tituloRodada(rodada)} é hoje!`,
          mensagem:
            rodada.fase === FaseRodada.SUICA
              ? `A rodada ${rodada.numero} do campeonato acontece hoje. Não esqueça o check-in!`
              : `${tituloRodada(rodada)} do campeonato acontece hoje. Boa partida!`,
        });
      }
    }

    if (dados.length === 0) return 0;

    const { count } = await this.prisma.notificacao.createMany({ data: dados });
    return count;
  }

  /**
   * Lembrete no dia do prazo: inscritos ativos sem check-in na rodada aberta (sem mesas)
   * cujo prazo termina hoje. Chamado por cron diário. Retorna quantas notificações foram criadas.
   */
  async notificarLembreteCheckIn(now: Date = new Date()): Promise<number> {
    const rodadas = await this.prisma.rodada.findMany({
      where: {
        finalizada: false,
        fase: FaseRodada.SUICA,
        campeonato: { status: { not: CampeonatoStatus.ENCERRADO } },
      },
      include: { _count: { select: { mesas: true } } },
    });
    const { inicio, fim } = hojeRangeUtc(now);

    const dados: { userId: string; tipo: string; titulo: string; mensagem: string }[] = [];
    for (const rodada of rodadas) {
      const prazo = prazoCheckIn(rodada.dataRodada);
      if (rodada._count.mesas > 0 || prazo < inicio || prazo > fim || prazo <= now) continue;

      const pendentes = await this.prisma.inscricao.findMany({
        where: {
          campeonatoId: rodada.campeonatoId,
          ativo: true,
          checkIns: { none: { rodadaId: rodada.id } },
        },
        select: { userId: true },
      });
      for (const i of pendentes) {
        dados.push({
          userId: i.userId,
          tipo: 'checkin_lembrete',
          titulo: `Check-in da rodada ${rodada.numero} encerra hoje!`,
          mensagem: `Você ainda não fez o check-in. Ele encerra hoje às ${CHECKIN_HORA_LIMITE}h. Sem check-in você fica fora das mesas e recebe advertência.`,
        });
      }
    }

    if (dados.length === 0) return 0;
    const { count } = await this.prisma.notificacao.createMany({ data: dados });
    return count;
  }

  private assertPrazoCheckIn(rodada: Rodada): void {
    if (checkInEncerrado(rodada.dataRodada)) {
      throw new ConflictException(`O prazo do check-in terminou em ${prazoCheckInLabel(rodada.dataRodada)}.`);
    }
  }

  private assertCampeonatoNotEncerrado(campeonato: Campeonato): void {
    if (campeonato.status === CampeonatoStatus.ENCERRADO) {
      throw new ConflictException('O precompeonato está encerrado.');
    }
  }

  private async findCampeonatoOrThrow(id: string): Promise<Campeonato> {
    const campeonato = await this.prisma.campeonato.findUnique({ where: { id } });
    if (!campeonato) {
      throw new NotFoundException('Campeonato não encontrado.');
    }
    return campeonato;
  }

  private async findCampeonatoAtualOrThrow(): Promise<Campeonato> {
    const campeonato = await findCampeonatoAtual(this.prisma);
    if (!campeonato) {
      throw new NotFoundException('Nenhum precompeonato encontrado.');
    }
    return campeonato;
  }

  /** Rodada suíça sem mesas (aberta para check-in), ou null. */
  private async findRodadaCheckIn(campeonatoId: string) {
    const rodadas = await this.prisma.rodada.findMany({
      where: { campeonatoId, finalizada: false, fase: FaseRodada.SUICA },
      orderBy: { numero: 'asc' },
      include: { _count: { select: { mesas: true } } },
    });
    return rodadas.find((r) => r._count.mesas === 0) ?? null;
  }

  /** Última rodada que já tem mesas (opcionalmente só de uma fase). */
  private async findLatestRodadaComMesas(campeonatoId: string, fase?: FaseRodada) {
    const rodadas = await this.prisma.rodada.findMany({
      where: { campeonatoId, ...(fase ? { fase } : {}) },
      orderBy: { numero: 'desc' },
      include: { _count: { select: { mesas: true } } },
    });
    return rodadas.find((r) => r._count.mesas > 0) ?? null;
  }

  private async countMesas(rodadaId: string): Promise<number> {
    return this.prisma.mesaTorneio.count({ where: { rodadaId } });
  }

  private async loadInscricoes(campeonatoId: string): Promise<InscricaoComUser[]> {
    const list = await this.prisma.inscricao.findMany({
      where: { campeonatoId, ativo: true },
      include: inscricaoWithPreconInclude,
      orderBy: [{ posicao: 'asc' }, { pontos: 'desc' }],
    });
    return [...list].sort((a, b) => {
      if (a.posicao == null && b.posicao == null) return b.pontos - a.pontos;
      if (a.posicao == null) return 1;
      if (b.posicao == null) return -1;
      if (a.posicao !== b.posicao) return a.posicao - b.posicao;
      return b.pontos - a.pontos;
    });
  }

  private async loadMesasDto(rodadaId: string): Promise<SorteioMesaDto[]> {
    const mesas = await this.prisma.mesaTorneio.findMany({
      where: { rodadaId },
      orderBy: { numeroMesa: 'asc' },
      include: {
        jogadores: {
          include: {
            inscricao: {
              include: inscricaoWithPreconInclude,
            },
          },
        },
      },
    });

    return mesas.map((m) => ({
      id: m.id,
      numeroMesa: m.numeroMesa,
      jogadores: m.jogadores.map((j) => ({
        id: j.inscricao.id,
        nomeJogador: j.inscricao.user.nome,
        nick: j.inscricao.user.nick,
        discordNick: j.inscricao.discordNick,
        deckNome: deckNomeFromInscricao(j.inscricao),
        comandante: comandanteFromInscricao(j.inscricao),
        grupo: grupoNomeFromInscricao(j.inscricao),
        pontos: j.inscricao.pontos,
      })),
    }));
  }

  private async buildOpponentSet(
    campeonatoId: string,
    beforeRodadaNumero: number,
  ): Promise<Set<string>> {
    const set = new Set<string>();
    const mesas = await this.prisma.mesaTorneio.findMany({
      where: {
        rodada: {
          campeonatoId,
          fase: FaseRodada.SUICA,
          numero: { lt: beforeRodadaNumero },
        },
      },
      include: { jogadores: { select: { inscricaoId: true } } },
    });

    for (const mesa of mesas) {
      const ids = mesa.jogadores.map((j) => j.inscricaoId);
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          set.add(opponentKey(ids[i], ids[j]));
        }
      }
    }
    return set;
  }

  private async buildEliminacoesMap(campeonatoId: string): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    const rows = await this.prisma.mesaTorneioJogador.findMany({
      where: {
        mesa: { rodada: { campeonatoId, fase: FaseRodada.SUICA } },
        kills: { gt: 0 },
      },
      select: { inscricaoId: true, kills: true },
    });
    for (const row of rows) {
      map.set(row.inscricaoId, (map.get(row.inscricaoId) ?? 0) + row.kills);
    }
    return map;
  }
}
