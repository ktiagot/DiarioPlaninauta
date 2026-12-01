import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { SorteioService } from './sorteio.service';
import { PrismaService } from '../../prisma/prisma.service';
import { recalcularRanking } from './ranking';

jest.mock('./ranking', () => ({ recalcularRanking: jest.fn() }));

const RESULTADO_DTO = {
  jogadores: [
    { inscricaoId: 'ins-1', posicao: 1, kills: 2 },
    { inscricaoId: 'ins-2', posicao: 2, kills: 1 },
    { inscricaoId: 'ins-3', posicao: 3, kills: 0 },
  ],
};

function mesaBase(overrides: Record<string, unknown> = {}) {
  return {
    id: 'm-1',
    validada: false,
    validadaEm: null,
    empate: false,
    empatadosInscricaoIds: [] as string[],
    linkPartida: null,
    rodada: {
      id: 'r-1',
      campeonatoId: 'camp-1',
      numero: 1,
      dataRodada: new Date('2026-08-26T12:00:00.000Z'),
      ativa: true,
      finalizada: false,
    },
    jogadores: [
      { inscricaoId: 'ins-1', posicaoFinal: null, inscricao: { userId: 'user-1' } },
      { inscricaoId: 'ins-2', posicaoFinal: null, inscricao: { userId: 'user-2' } },
      { inscricaoId: 'ins-3', posicaoFinal: null, inscricao: { userId: 'user-3' } },
    ],
    ...overrides,
  };
}

describe('SorteioService', () => {
  let service: SorteioService;
  let prisma: {
    campeonato: { findFirst: jest.Mock };
    rodada: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    checkInRodada: { findMany: jest.Mock };
    mesaTorneio: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      count: jest.Mock;
      deleteMany: jest.Mock;
      update: jest.Mock;
    };
    mesaTorneioJogador: { updateMany: jest.Mock; findMany: jest.Mock };
    inscricao: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    notificacao: { createMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      campeonato: { findFirst: jest.fn() },
      rodada: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      checkInRodada: { findMany: jest.fn() },
      mesaTorneio: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
        deleteMany: jest.fn(),
        update: jest.fn(),
      },
      mesaTorneioJogador: {
        updateMany: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      inscricao: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      notificacao: { createMany: jest.fn() },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SorteioService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(SorteioService);
    (recalcularRanking as jest.Mock).mockClear();
  });

  function stubGetRodadaAtual(validada: boolean) {
    prisma.campeonato.findFirst.mockResolvedValue({
      id: 'camp-1',
      status: 'EM_ANDAMENTO',
    });
    prisma.rodada.findFirst.mockResolvedValue({
      id: 'r-1',
      numero: 1,
      dataRodada: new Date('2026-08-26T12:00:00.000Z'),
      ativa: true,
      finalizada: false,
    });
    prisma.mesaTorneio.findMany.mockResolvedValue([
      {
        id: 'm-1',
        numeroMesa: 1,
        validada,
        validadaEm: validada ? new Date('2026-08-26T12:00:00.000Z') : null,
        linkPartida: null,
        empate: false,
        empatadosInscricaoIds: [],
        jogadores: RESULTADO_DTO.jogadores.map((j) => ({
          posicaoFinal: j.posicao,
          kills: j.kills,
          inscricao: {
            id: j.inscricaoId,
            discordNick: 'n',
            precon: { nome: 'Deck' },
            preconComandante: { comandante: 'A' },
            deckUrl: null,
            posicao: 1,
            user: { nome: 'N', nick: 'n' },
          },
        })),
      },
    ]);
  }

  it('checkIn falha sem rodada aberta', async () => {
    prisma.campeonato.findFirst.mockResolvedValue({
      id: 'camp-1',
      status: 'EM_ANDAMENTO',
    });
    prisma.inscricao.findUnique.mockResolvedValue({
      id: 'ins-1',
      ativo: true,
    });
    prisma.rodada.findMany.mockResolvedValue([]);

    await expect(service.checkIn('user-1')).rejects.toThrow(ConflictException);
  });

  it('abrirRodada bloqueia se já existe rodada em check-in', async () => {
    prisma.campeonato.findFirst.mockResolvedValue({
      id: 'camp-1',
      nome: 'Test',
      status: 'EM_ANDAMENTO',
    });
    prisma.rodada.findMany.mockResolvedValue([
      { id: 'r-open', numero: 2, finalizada: false, _count: { mesas: 0 } },
    ]);

    await expect(
      service.abrirRodada({ numero: 3, dataRodada: '2026-08-26' }),
    ).rejects.toThrow(ConflictException);
  });

  it('reSortearMesas bloqueia quando há resultado', async () => {
    prisma.campeonato.findFirst.mockResolvedValue({
      id: 'camp-1',
      status: 'EM_ANDAMENTO',
    });
    prisma.rodada.findMany.mockImplementation(({ orderBy }: { orderBy: { numero: string } }) => {
      if (orderBy?.numero === 'desc') {
        return Promise.resolve([
          { id: 'r-2', numero: 2, finalizada: false, _count: { mesas: 1 } },
        ]);
      }
      return Promise.resolve([]);
    });
    prisma.mesaTorneio.findMany.mockResolvedValue([
      {
        id: 'm-1',
        jogadores: [{ posicaoFinal: 1 }],
      },
    ]);

    await expect(service.reSortearMesas()).rejects.toThrow(ConflictException);
  });

  it('jogador de fora da mesa não pode gravar resultado', async () => {
    prisma.mesaTorneio.findUnique.mockResolvedValue(mesaBase());

    await expect(
      service.submitMesaResultado('m-1', RESULTADO_DTO, {
        id: 'user-99',
        isAdmin: false,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('jogador da mesa grava resultado sem validar', async () => {
    prisma.mesaTorneio.findUnique.mockResolvedValue(mesaBase());
    stubGetRodadaAtual(false);

    const result = await service.submitMesaResultado('m-1', RESULTADO_DTO, {
      id: 'user-1',
      isAdmin: false,
    });

    expect(prisma.mesaTorneio.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ validada: false }),
      }),
    );
    expect(result.mesas[0].validada).toBe(false);
  });

  it('jogador pode editar de novo enquanto a mesa não foi validada', async () => {
    prisma.mesaTorneio.findUnique.mockResolvedValue(
      mesaBase({
        jogadores: [
          { inscricaoId: 'ins-1', posicaoFinal: 1, inscricao: { userId: 'user-1' } },
          { inscricaoId: 'ins-2', posicaoFinal: 2, inscricao: { userId: 'user-2' } },
          { inscricaoId: 'ins-3', posicaoFinal: 3, inscricao: { userId: 'user-3' } },
        ],
      }),
    );
    stubGetRodadaAtual(false);

    await expect(
      service.submitMesaResultado('m-1', RESULTADO_DTO, {
        id: 'user-2',
        isAdmin: false,
      }),
    ).resolves.toMatchObject({ mesas: [expect.objectContaining({ validada: false })] });
  });

  it('admin lança mesa sem reporte e já valida', async () => {
    prisma.mesaTorneio.findUnique.mockResolvedValue(mesaBase());
    stubGetRodadaAtual(true);

    const result = await service.submitMesaResultado('m-1', RESULTADO_DTO, {
      id: 'admin-1',
      isAdmin: true,
    });

    expect(prisma.mesaTorneio.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ validada: true }),
      }),
    );
    expect(result.mesas[0].validada).toBe(true);
  });

  it('jogador não pode gravar depois que a mesa foi validada', async () => {
    prisma.mesaTorneio.findUnique.mockResolvedValue(mesaBase({ validada: true }));

    await expect(
      service.submitMesaResultado('m-1', RESULTADO_DTO, {
        id: 'user-1',
        isAdmin: false,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('admin pode corrigir mesa validada antes de finalizar a rodada', async () => {
    prisma.mesaTorneio.findUnique.mockResolvedValue(mesaBase({ validada: true }));
    stubGetRodadaAtual(true);

    await expect(
      service.submitMesaResultado('m-1', RESULTADO_DTO, {
        id: 'admin-1',
        isAdmin: true,
      }),
    ).resolves.toMatchObject({ mesas: [expect.objectContaining({ validada: true })] });
  });

  it('getRodadaAtual só permite finalizar quando todas as mesas estão validadas', async () => {
    prisma.campeonato.findFirst.mockResolvedValue({
      id: 'camp-1',
      status: 'EM_ANDAMENTO',
    });
    prisma.rodada.findFirst.mockResolvedValue({
      id: 'r-1',
      numero: 1,
      dataRodada: new Date('2026-08-26T12:00:00.000Z'),
      ativa: true,
      finalizada: false,
    });
    prisma.mesaTorneio.findMany.mockResolvedValue([
      {
        id: 'm-1',
        numeroMesa: 1,
        validada: false,
        validadaEm: null,
        linkPartida: null,
        empate: false,
        empatadosInscricaoIds: [],
        jogadores: [
          {
            posicaoFinal: 1,
            kills: 1,
            inscricao: {
              id: 'ins-1',
              discordNick: 'n',
              precon: { nome: 'D' },
              preconComandante: { comandante: 'A' },
              deckUrl: null,
              posicao: 1,
              user: { nome: 'N', nick: 'n' },
            },
          },
        ],
      },
    ]);

    const result = await service.getRodadaAtual();
    expect(result?.podeFinalizar).toBe(false);
  });

  it('finalizarRodada bloqueia se houver mesa não validada', async () => {
    prisma.rodada.findUnique.mockResolvedValue({
      id: 'r-1',
      finalizada: false,
      mesas: [
        {
          validada: false,
          empate: false,
          empatadosInscricaoIds: [],
          jogadores: [{ inscricaoId: 'ins-1', posicaoFinal: 1 }],
        },
      ],
    });

    await expect(service.finalizarRodada('r-1')).rejects.toThrow(ConflictException);
  });

  const rodadaFinalizavel = (numero = 1) => ({
    id: 'r-1',
    campeonatoId: 'camp-1',
    numero,
    fase: 'SUICA',
    finalizada: false,
    mesas: [
      {
        validada: true,
        validadaEm: new Date(),
        empate: false,
        empatadosInscricaoIds: [],
        jogadores: [
          { inscricaoId: 'ins-1', posicaoFinal: 1 },
          { inscricaoId: 'ins-2', posicaoFinal: 2 },
        ],
      },
    ],
  });

  it('finalizarRodada marca finalizada de forma atômica e recalcula o ranking', async () => {
    prisma.rodada.findUnique.mockResolvedValue(rodadaFinalizavel());
    stubGetRodadaAtual(true);

    await service.finalizarRodada('r-1');

    expect(prisma.rodada.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r-1', finalizada: false },
        data: expect.objectContaining({ finalizada: true, ativa: false }),
      }),
    );
    expect(recalcularRanking).toHaveBeenCalledWith(prisma, 'camp-1');
  });

  it('finalizarRodada é atômica: não recalcula se a trava já foi tomada', async () => {
    prisma.rodada.findUnique.mockResolvedValue(rodadaFinalizavel());
    prisma.rodada.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(service.finalizarRodada('r-1')).rejects.toThrow(ConflictException);
    expect(recalcularRanking).not.toHaveBeenCalled();
  });

  it('admin corrige resultado de rodada finalizada e o ranking é recalculado', async () => {
    prisma.mesaTorneio.findUnique.mockResolvedValue(
      mesaBase({ validada: true, rodada: { id: 'r-1', campeonatoId: 'camp-1', numero: 1, fase: 'SUICA', dataRodada: new Date('2026-08-26T12:00:00.000Z'), ativa: false, finalizada: true } }),
    );
    stubGetRodadaAtual(true);

    await service.submitMesaResultado('m-1', RESULTADO_DTO, { id: 'admin-1', isAdmin: true });

    expect(recalcularRanking).toHaveBeenCalledWith(prisma, 'camp-1');
  });

  it('jogador não edita resultado de rodada finalizada', async () => {
    prisma.mesaTorneio.findUnique.mockResolvedValue(
      mesaBase({ rodada: { id: 'r-1', campeonatoId: 'camp-1', numero: 1, fase: 'SUICA', dataRodada: new Date('2026-08-26T12:00:00.000Z'), ativa: false, finalizada: true } }),
    );

    await expect(
      service.submitMesaResultado('m-1', RESULTADO_DTO, { id: 'u-1', isAdmin: false }),
    ).rejects.toThrow(ConflictException);
    expect(recalcularRanking).not.toHaveBeenCalled();
  });

  it('abrirRodada bloqueia se a anterior tiver mesa não validada', async () => {
    prisma.campeonato.findFirst.mockResolvedValue({
      id: 'camp-1',
      nome: 'Test',
      status: 'EM_ANDAMENTO',
    });
    prisma.rodada.findMany.mockResolvedValue([]);
    prisma.rodada.findUnique.mockResolvedValue(null);
    prisma.rodada.findFirst.mockResolvedValue({
      id: 'r-1',
      numero: 1,
      finalizada: false,
      mesas: [
        {
          validada: false,
          jogadores: [{ posicaoFinal: 1 }],
        },
      ],
    });

    await expect(
      service.abrirRodada({ numero: 2, dataRodada: '2026-08-27' }),
    ).rejects.toThrow(ConflictException);
  });

  it('sortearMesas ignora check-ins de inscrições inativas', async () => {
    prisma.campeonato.findFirst.mockResolvedValue({
      id: 'camp-1',
      status: 'EM_ANDAMENTO',
    });
    prisma.rodada.findMany.mockImplementation(({ orderBy }: { orderBy?: { numero: string } }) => {
      if (orderBy?.numero === 'asc') {
        return Promise.resolve([
          { id: 'r-open', numero: 1, finalizada: false, _count: { mesas: 0 } },
        ]);
      }
      return Promise.resolve([]);
    });
    prisma.rodada.findFirst.mockResolvedValue(null);
    prisma.mesaTorneio.count.mockResolvedValue(0);
    prisma.checkInRodada.findMany.mockResolvedValue([
      {
        inscricaoId: 'ins-1',
        inscricao: {
          id: 'ins-1',
          pontos: 3,
          ativo: true,
          precon: { nome: 'A' },
          user: { nome: 'A', nick: 'a' },
        },
      },
      {
        inscricaoId: 'ins-2',
        inscricao: {
          id: 'ins-2',
          pontos: 3,
          ativo: false,
          precon: { nome: 'B' },
          user: { nome: 'B', nick: 'b' },
        },
      },
      {
        inscricaoId: 'ins-3',
        inscricao: {
          id: 'ins-3',
          pontos: 3,
          ativo: true,
          precon: { nome: 'C' },
          user: { nome: 'C', nick: 'c' },
        },
      },
    ]);

    await expect(service.sortearMesas()).rejects.toThrow(BadRequestException);
  });

  describe('histórico de rodadas', () => {
    const campeonato = { id: 'camp-1', status: 'EM_ANDAMENTO' };
    const rodadaBase = (numero: number, finalizada: boolean) => ({
      id: `r-${numero}`,
      campeonatoId: 'camp-1',
      numero,
      ativa: false,
      finalizada,
      dataRodada: new Date('2026-11-05T12:00:00.000Z'),
    });

    it('listarRodadasResumo devolve só rodadas sorteadas, em ordem crescente', async () => {
      prisma.campeonato.findFirst.mockResolvedValue(campeonato);
      prisma.rodada.findMany.mockResolvedValue([
        { ...rodadaBase(1, true), _count: { mesas: 12 } },
        { ...rodadaBase(2, false), _count: { mesas: 11 } },
      ]);

      const resumo = await service.listarRodadasResumo();

      expect(prisma.rodada.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { campeonatoId: 'camp-1', mesas: { some: {} } },
          orderBy: { numero: 'asc' },
        }),
      );
      expect(resumo.map((r) => [r.numero, r.finalizada, r.totalMesas])).toEqual([
        [1, true, 12],
        [2, false, 11],
      ]);
    });

    it('getRodadaAtual(numero) devolve a rodada pedida do campeonato atual', async () => {
      prisma.campeonato.findFirst.mockResolvedValue(campeonato);
      prisma.rodada.findFirst.mockResolvedValue(rodadaBase(1, true));
      prisma.mesaTorneio.findMany.mockResolvedValue([]);

      const dto = await service.getRodadaAtual(1);

      expect(prisma.rodada.findFirst).toHaveBeenCalledWith({
        where: { campeonatoId: 'camp-1', numero: 1, mesas: { some: {} } },
      });
      expect(dto?.numero).toBe(1);
      expect(dto?.finalizada).toBe(true);
    });

    it('getRodadaAtual(numero) lança 404 quando a rodada não existe', async () => {
      prisma.campeonato.findFirst.mockResolvedValue(campeonato);
      prisma.rodada.findFirst.mockResolvedValue(null);

      await expect(service.getRodadaAtual(9)).rejects.toThrow(NotFoundException);
    });

    it('getRodadaDetalhe acha rodada de qualquer campeonato pelo id', async () => {
      prisma.rodada.findUnique.mockResolvedValue({ ...rodadaBase(3, true), campeonatoId: 'camp-antigo' });
      prisma.mesaTorneio.findMany.mockResolvedValue([]);

      const dto = await service.getRodadaDetalhe('r-3');

      expect(prisma.rodada.findUnique).toHaveBeenCalledWith({ where: { id: 'r-3' } });
      expect(dto.numero).toBe(3);
    });

    it('getRodadaDetalhe lança 404 quando a rodada não existe', async () => {
      prisma.rodada.findUnique.mockResolvedValue(null);
      await expect(service.getRodadaDetalhe('nao-existe')).rejects.toThrow(NotFoundException);
    });
  });
});
