import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Campeonato, FaseRodada, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { findCampeonatoAtual } from '../campeonato-atual';
import {
  TOTAL_RODADAS_SUICAS,
  ULTIMA_POSICAO_CLASSIFICADA,
  tituloRodada,
} from '../constants/mata-mata';
import {
  AvancarMataMataDto,
  ChaveMataMataDto,
  FaseChaveDto,
  MesaChaveDto,
  VagaChaveDto,
} from '../dto/mata-mata.dto';
import {
  comandanteFromInscricao,
  inscricaoWithPreconInclude,
} from '../../precons/mappers/to-precon-response';
import {
  Vaga,
  contarFaltas,
  escolherConsolacao,
  rotuloVaga,
  vagasFinal,
  vagasRepescagem,
  vagasSemifinal,
  vencedorDaMesa,
} from './chave';

const rodadaInclude = {
  mesas: {
    orderBy: { numeroMesa: 'asc' },
    include: {
      jogadores: {
        orderBy: [{ cabecaChave: 'desc' }, { inscricao: { posicao: 'asc' } }],
        include: { inscricao: { include: inscricaoWithPreconInclude } },
      },
    },
  },
} satisfies Prisma.RodadaInclude;

type RodadaCompleta = Prisma.RodadaGetPayload<{ include: typeof rodadaInclude }>;
type Inscrito = Prisma.InscricaoGetPayload<{ include: typeof inscricaoWithPreconInclude }>;
type FaseChave = 'REPESCAGEM' | 'SEMIFINAL' | 'FINAL';

type Estado = {
  campeonato: Campeonato;
  rodadas: RodadaCompleta[];
  porId: Map<string, Inscrito>;
  porPosicao: Map<number, Inscrito>;
  suicasFinalizadas: RodadaCompleta[];
  disponivel: boolean;
};

/** Planejamento de uma mesa: inscrição + cabeça de chave. */
type MesaPlanejada = { inscricaoId: string; cabecaChave: boolean }[];

@Injectable()
export class MataMataService {
  private readonly logger = new Logger(MataMataService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getChave(): Promise<ChaveMataMataDto> {
    const campeonato = await findCampeonatoAtual(this.prisma, { publico: true });
    if (!campeonato) throw new NotFoundException('Nenhum precompeonato encontrado.');
    return this.montarChave(await this.carregarEstado(campeonato));
  }

  async avancar(dto: AvancarMataMataDto): Promise<ChaveMataMataDto> {
    const campeonato = await findCampeonatoAtual(this.prisma);
    if (!campeonato) throw new NotFoundException('Nenhum precompeonato encontrado.');

    const estado = await this.carregarEstado(campeonato);
    const chave = this.montarChave(estado);
    if (!chave.proximaFase) {
      throw new ConflictException(chave.bloqueio ?? 'O mata-mata já está completo.');
    }
    if (chave.bloqueio) throw new ConflictException(chave.bloqueio);

    const fase = chave.fases.find((f) => f.fase === chave.proximaFase);
    if (!fase) throw new ConflictException('Fase não encontrada na chave.');

    const criar: { fase: FaseRodada; mesas: MesaPlanejada[]; ativa: boolean }[] = [
      { fase: chave.proximaFase, mesas: this.planejarMesas(fase), ativa: true },
    ];
    if (chave.proximaFase === 'REPESCAGEM') {
      const consolacao = chave.fases.find((f) => f.fase === FaseRodada.CONSOLACAO);
      const mesas = consolacao ? this.planejarMesas(consolacao) : [];
      if (mesas.length > 0 && mesas[0].length >= 3) {
        criar.push({ fase: FaseRodada.CONSOLACAO, mesas, ativa: false });
      }
    }

    const ultimoNumero = estado.rodadas.reduce((max, r) => Math.max(max, r.numero), 0);
    const dataRodada = new Date(`${dto.dataRodada}T12:00:00.000Z`);
    const criadas: { titulo: string; mesas: MesaPlanejada[] }[] = [];

    await this.prisma.$transaction(async (tx) => {
      await tx.rodada.updateMany({
        where: { campeonatoId: campeonato.id, ativa: true },
        data: { ativa: false },
      });
      for (const [i, item] of criar.entries()) {
        const rodada = await tx.rodada.create({
          data: {
            campeonatoId: campeonato.id,
            numero: ultimoNumero + i + 1,
            fase: item.fase,
            dataRodada,
            ativa: item.ativa,
          },
        });
        for (const [idx, jogadores] of item.mesas.entries()) {
          const mesa = await tx.mesaTorneio.create({
            data: { rodadaId: rodada.id, numeroMesa: idx + 1 },
          });
          await tx.mesaTorneioJogador.createMany({
            data: jogadores.map((j) => ({
              mesaId: mesa.id,
              inscricaoId: j.inscricaoId,
              cabecaChave: j.cabecaChave,
            })),
          });
        }
        criadas.push({ titulo: tituloRodada(rodada), mesas: item.mesas });
      }
    });

    await this.notificar(estado, criadas);
    return this.montarChave(await this.carregarEstado(campeonato));
  }

  // ---------- estado ----------

  private async carregarEstado(campeonato: Campeonato): Promise<Estado> {
    const [rodadas, inscricoes] = await Promise.all([
      this.prisma.rodada.findMany({
        where: { campeonatoId: campeonato.id },
        orderBy: { numero: 'asc' },
        include: rodadaInclude,
      }),
      this.prisma.inscricao.findMany({
        where: { campeonatoId: campeonato.id, ativo: true },
        include: inscricaoWithPreconInclude,
      }),
    ]);

    const porPosicao = new Map<number, Inscrito>();
    for (const i of inscricoes) {
      if (i.posicao != null && !porPosicao.has(i.posicao)) porPosicao.set(i.posicao, i);
    }
    const suicas = rodadas.filter((r) => r.fase === FaseRodada.SUICA);
    const suicasFinalizadas = suicas.filter((r) => r.finalizada);
    const temMataMata = rodadas.some((r) => r.fase !== FaseRodada.SUICA);

    return {
      campeonato,
      rodadas,
      porId: new Map(inscricoes.map((i) => [i.id, i])),
      porPosicao,
      suicasFinalizadas,
      disponivel: temMataMata || suicasFinalizadas.length >= TOTAL_RODADAS_SUICAS,
    };
  }

  private rodadaDa(estado: Estado, fase: FaseRodada): RodadaCompleta | undefined {
    return estado.rodadas.find((r) => r.fase === fase);
  }

  private vencedor(estado: Estado, fase: FaseChave, mesa: number): string | null {
    const rodada = this.rodadaDa(estado, fase);
    return vencedorDaMesa(rodada?.mesas.find((m) => m.numeroMesa === mesa));
  }

  // ---------- chave ----------

  private montarChave(estado: Estado): ChaveMataMataDto {
    const fases: FaseChaveDto[] = [
      this.montarFase(estado, FaseRodada.REPESCAGEM, vagasRepescagem()),
      this.montarFase(estado, FaseRodada.SEMIFINAL, vagasSemifinal()),
      this.montarFase(estado, FaseRodada.FINAL, vagasFinal()),
      this.montarConsolacao(estado),
    ];
    const { proximaFase, bloqueio } = this.proximaAcao(estado);

    return {
      disponivel: estado.disponivel,
      rodadasSuicasFinalizadas: estado.suicasFinalizadas.length,
      totalRodadasSuicas: TOTAL_RODADAS_SUICAS,
      proximaFase,
      bloqueio,
      fases,
    };
  }

  private montarFase(estado: Estado, fase: FaseRodada, molde: Vaga[][]): FaseChaveDto {
    const rodada = this.rodadaDa(estado, fase);
    if (rodada) return this.faseReal(estado, rodada);

    return {
      fase,
      titulo: tituloRodada({ numero: 0, fase }),
      prevista: true,
      rodadaId: null,
      dataRodada: null,
      finalizada: false,
      mesas: molde.map((vagas, idx) => ({
        numeroMesa: idx + 1,
        mesaId: null,
        validada: false,
        vagas: vagas.map((v) => this.vagaPrevista(estado, v)),
      })),
    };
  }

  private montarConsolacao(estado: Estado): FaseChaveDto {
    const rodada = this.rodadaDa(estado, FaseRodada.CONSOLACAO);
    if (rodada) return this.faseReal(estado, rodada);

    const ids = estado.disponivel ? this.idsConsolacao(estado) : [];
    return {
      fase: FaseRodada.CONSOLACAO,
      titulo: tituloRodada({ numero: 0, fase: FaseRodada.CONSOLACAO }),
      prevista: true,
      rodadaId: null,
      dataRodada: null,
      finalizada: false,
      mesas: ids.length
        ? [
            {
              numeroMesa: 1,
              mesaId: null,
              validada: false,
              vagas: ids.map((id) => this.vagaDeInscrito(estado.porId.get(id) ?? null, null, false)),
            },
          ]
        : [],
    };
  }

  private idsConsolacao(estado: Estado): string[] {
    const finalizadas = estado.suicasFinalizadas.map((r) => r.id);
    const jogadas = new Map<string, Set<string>>();
    for (const r of estado.suicasFinalizadas) {
      for (const m of r.mesas) {
        for (const j of m.jogadores) {
          const s = jogadas.get(j.inscricaoId) ?? new Set<string>();
          s.add(r.id);
          jogadas.set(j.inscricaoId, s);
        }
      }
    }
    return escolherConsolacao(
      [...estado.porId.values()]
        .filter((i) => i.posicao != null)
        .map((i) => ({
          id: i.id,
          posicao: i.posicao as number,
          faltas: contarFaltas(finalizadas, jogadas, i.id),
        })),
    );
  }

  private faseReal(estado: Estado, rodada: RodadaCompleta): FaseChaveDto {
    const rotulos = this.rotulosVencedores(estado);
    return {
      fase: rodada.fase,
      titulo: tituloRodada(rodada),
      prevista: false,
      rodadaId: rodada.id,
      dataRodada: rodada.dataRodada.toISOString().slice(0, 10),
      finalizada: rodada.finalizada,
      mesas: rodada.mesas.map((m) => {
        const vencedor = vencedorDaMesa(m);
        return {
          numeroMesa: m.numeroMesa,
          mesaId: m.id,
          validada: m.validada,
          vagas: m.jogadores.map((j) => ({
            ...this.vagaDeInscrito(j.inscricao, rotulos.get(j.inscricaoId) ?? null, j.cabecaChave),
            posicaoFinal: j.posicaoFinal,
            vencedor: vencedor === j.inscricaoId,
          })),
        };
      }),
    };
  }

  /** Inscrições que chegaram como vencedoras de mesa (para rotular a vaga na fase seguinte). */
  private rotulosVencedores(estado: Estado): Map<string, string> {
    const map = new Map<string, string>();
    for (const fase of ['REPESCAGEM', 'SEMIFINAL'] as const) {
      for (const m of this.rodadaDa(estado, fase)?.mesas ?? []) {
        const id = vencedorDaMesa(m);
        if (id) map.set(id, rotuloVaga({ tipo: 'vencedor', fase, mesa: m.numeroMesa, cabecaChave: false }));
      }
    }
    return map;
  }

  private vagaPrevista(estado: Estado, v: Vaga): VagaChaveDto {
    const inscrito =
      v.tipo === 'posicao'
        ? estado.disponivel
          ? (estado.porPosicao.get(v.posicao) ?? null)
          : null
        : this.inscritoVencedor(estado, v.fase, v.mesa);
    return { ...this.vagaDeInscrito(inscrito, rotuloVaga(v), v.cabecaChave), rotulo: rotuloVaga(v) };
  }

  private inscritoVencedor(estado: Estado, fase: FaseChave, mesa: number): Inscrito | null {
    const id = this.vencedor(estado, fase, mesa);
    return id ? (estado.porId.get(id) ?? null) : null;
  }

  private vagaDeInscrito(
    inscrito: Inscrito | null,
    rotulo: string | null,
    cabecaChave: boolean,
  ): VagaChaveDto {
    return {
      rotulo: rotulo ?? (inscrito?.posicao != null ? `${inscrito.posicao}º` : '—'),
      inscricaoId: inscrito?.id ?? null,
      nome: inscrito?.user.nome ?? null,
      nick: inscrito?.user.nick ?? null,
      comandante: inscrito ? comandanteFromInscricao(inscrito) : null,
      posicaoClassificacao: inscrito?.posicao ?? null,
      cabecaChave,
      posicaoFinal: null,
      vencedor: false,
    };
  }

  // ---------- próxima ação ----------

  private proximaAcao(estado: Estado): {
    proximaFase: FaseChave | null;
    bloqueio: string | null;
  } {
    if (!estado.disponivel) {
      return {
        proximaFase: null,
        bloqueio: `As ${TOTAL_RODADAS_SUICAS} rodadas suíças precisam estar finalizadas (${estado.suicasFinalizadas.length}/${TOTAL_RODADAS_SUICAS}).`,
      };
    }

    const repescagem = this.rodadaDa(estado, FaseRodada.REPESCAGEM);
    if (!repescagem) {
      const faltam: number[] = [];
      for (let p = 1; p <= ULTIMA_POSICAO_CLASSIFICADA; p++) {
        if (!estado.porPosicao.has(p)) faltam.push(p);
      }
      return {
        proximaFase: 'REPESCAGEM',
        bloqueio: faltam.length
          ? `A classificação não tem inscrições ativas nas posições: ${faltam.map((p) => `${p}º`).join(', ')}.`
          : null,
      };
    }

    const semifinal = this.rodadaDa(estado, FaseRodada.SEMIFINAL);
    if (!semifinal) {
      return {
        proximaFase: 'SEMIFINAL',
        bloqueio: repescagem.finalizada
          ? this.semVencedor(estado, 'REPESCAGEM', repescagem)
          : 'Finalize a repescagem para gerar as semifinais.',
      };
    }

    if (!this.rodadaDa(estado, FaseRodada.FINAL)) {
      return {
        proximaFase: 'FINAL',
        bloqueio: semifinal.finalizada
          ? this.semVencedor(estado, 'SEMIFINAL', semifinal)
          : 'Finalize as semifinais para gerar a final.',
      };
    }

    return { proximaFase: null, bloqueio: null };
  }

  private semVencedor(estado: Estado, fase: FaseChave, rodada: RodadaCompleta): string | null {
    const sem = rodada.mesas
      .filter((m) => !this.vencedor(estado, fase, m.numeroMesa))
      .map((m) => m.numeroMesa);
    return sem.length
      ? `Defina um vencedor único (1º lugar, sem empate) em ${tituloRodada(rodada)}: mesa ${sem.join(', ')}.`
      : null;
  }

  private planejarMesas(fase: FaseChaveDto): MesaPlanejada[] {
    return fase.mesas.map((m) => {
      const vazias = m.vagas.filter((v) => !v.inscricaoId).map((v) => v.rotulo);
      if (vazias.length) {
        throw new ConflictException(
          `${fase.titulo} mesa ${m.numeroMesa}: vagas sem jogador (${vazias.join(', ')}).`,
        );
      }
      return m.vagas.map((v) => ({ inscricaoId: v.inscricaoId as string, cabecaChave: v.cabecaChave }));
    });
  }

  private async notificar(
    estado: Estado,
    criadas: { titulo: string; mesas: MesaPlanejada[] }[],
  ): Promise<void> {
    const dados = criadas.flatMap((r) =>
      r.mesas.flatMap((mesa, idx) =>
        mesa.flatMap((j) => {
          const userId = estado.porId.get(j.inscricaoId)?.userId;
          if (!userId) return [];
          return [
            {
              userId,
              tipo: 'mesas_sorteadas',
              titulo: `${r.titulo}: você está na mesa ${idx + 1}`,
              mensagem: j.cabecaChave
                ? `Você é o cabeça de chave da mesa ${idx + 1} (${r.titulo}) e começa jogando.`
                : `Sua mesa em ${r.titulo} é a mesa ${idx + 1}. Boa partida!`,
            },
          ];
        }),
      ),
    );
    if (dados.length === 0) return;
    try {
      await this.prisma.notificacao.createMany({ data: dados });
    } catch (err) {
      this.logger.error('Falha ao notificar mata-mata.', err as Error);
    }
  }
}