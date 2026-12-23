import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AnuncioEventoTipo, AnuncioStatus, CampeonatoStatus, DenunciaStatus } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { AuthUser } from '../auth/strategies/jwt.strategy';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { BazarDenunciasService } from './bazar-denuncias.service';
import { tagsDoUsuario } from './bazar-tags';
import { BazarService } from './bazar.service';
import { CreateAnuncioDto, UpdateAnuncioDto } from './dto/bazar.dto';

const vendedor: AuthUser = { id: 'u-vendedor', email: 'v@x', role: 'BACKER', isAdmin: false, nome: 'V', nick: 'vendedor' };
const leitor: AuthUser = { id: 'u-leitor', email: 'l@x', role: 'BACKER', isAdmin: false, nome: 'L', nick: 'leitor' };
const admin: AuthUser = { id: 'u-admin', email: 'a@x', role: 'BACKER', isAdmin: true, nome: 'A', nick: 'admin' };

function modelo() {
  return {
    findMany: jest.fn().mockResolvedValue([]),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    groupBy: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
  };
}

describe('BazarDenunciasService', () => {
  let service: BazarDenunciasService;
  let prisma: Record<string, ReturnType<typeof modelo>> & { $transaction: jest.Mock };
  let notificacoes: { criar: jest.Mock };
  let bazar: { removerAdmin: jest.Mock };

  beforeEach(async () => {
    prisma = {
      anuncioBazar: modelo(),
      anuncioDenuncia: modelo(),
      anuncioEvento: modelo(),
      user: modelo(),
      $transaction: jest.fn(),
    } as never;
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    notificacoes = { criar: jest.fn().mockResolvedValue({}) };
    bazar = { removerAdmin: jest.fn().mockResolvedValue({ ok: true }) };

    const module = await Test.createTestingModule({
      providers: [
        BazarDenunciasService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificacoesService, useValue: notificacoes },
        { provide: BazarService, useValue: bazar },
      ],
    }).compile();
    service = module.get(BazarDenunciasService);
  });

  const anuncioAtivo = { status: AnuncioStatus.ATIVO, vendedorId: vendedor.id, precon: { nome: 'Counter Intelligence' } };

  it('não deixa denunciar o próprio anúncio', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioAtivo);
    await expect(service.denunciar('a1', { motivo: 'GOLPE' }, vendedor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('anúncio pausado ou removido não pode ser denunciado', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue({ ...anuncioAtivo, status: AnuncioStatus.PAUSADO });
    await expect(service.denunciar('a1', { motivo: 'GOLPE' }, leitor)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('uma denúncia por pessoa e anúncio', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioAtivo);
    prisma.anuncioDenuncia.findUnique.mockResolvedValue({ id: 'd0' });
    await expect(service.denunciar('a1', { motivo: 'GOLPE' }, leitor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('denúncia grava evento no rastro e avisa cada admin', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioAtivo);
    prisma.anuncioDenuncia.findUnique.mockResolvedValue(null);
    prisma.anuncioDenuncia.create.mockResolvedValue({ id: 'd1', motivo: 'GOLPE', createdAt: new Date() });
    prisma.user.findMany.mockResolvedValue([{ id: 'adm1' }, { id: 'adm2' }]);

    await service.denunciar('a1', { motivo: 'GOLPE', comentario: 'Pediu PIX adiantado' }, leitor);

    expect(prisma.anuncioDenuncia.create).toHaveBeenCalledWith({
      data: { anuncioId: 'a1', denuncianteId: leitor.id, motivo: 'GOLPE', comentario: 'Pediu PIX adiantado' },
    });
    expect(prisma.anuncioEvento.create.mock.calls[0][0].data).toMatchObject({
      tipo: AnuncioEventoTipo.DENUNCIADO,
      atorId: leitor.id,
    });
    expect(notificacoes.criar).toHaveBeenCalledTimes(2);
    expect(notificacoes.criar.mock.calls[0][0]).toMatchObject({ userId: 'adm1', referenciaTipo: 'denuncia_bazar' });
  });

  it('denúncia já analisada não volta a ser analisada', async () => {
    prisma.anuncioDenuncia.findUnique.mockResolvedValue({
      status: DenunciaStatus.PROCEDENTE,
      anuncioId: 'a1',
      denuncianteId: leitor.id,
      anuncio: { status: AnuncioStatus.ATIVO, precon: { nome: 'X' } },
    });
    await expect(
      service.analisar('d1', { decisao: 'IMPROCEDENTE', resolucao: 'Tudo certo' }, admin),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('só remove o anúncio numa denúncia procedente', async () => {
    prisma.anuncioDenuncia.findUnique.mockResolvedValue({
      status: DenunciaStatus.ABERTA,
      anuncioId: 'a1',
      denuncianteId: leitor.id,
      anuncio: { status: AnuncioStatus.ATIVO, precon: { nome: 'X' } },
    });
    await expect(
      service.analisar('d1', { decisao: 'IMPROCEDENTE', resolucao: 'Tudo certo', removerAnuncio: true }, admin),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('procedente com remoção tira o anúncio do ar e fecha as outras denúncias abertas', async () => {
    prisma.anuncioDenuncia.findUnique.mockResolvedValue({
      status: DenunciaStatus.ABERTA,
      anuncioId: 'a1',
      denuncianteId: leitor.id,
      anuncio: { status: AnuncioStatus.ATIVO, precon: { nome: 'X' } },
    });
    prisma.anuncioDenuncia.findMany.mockResolvedValue([
      { id: 'd1', denuncianteId: leitor.id },
      { id: 'd2', denuncianteId: 'u-outro' },
    ]);

    const r = await service.analisar('d1', { decisao: 'PROCEDENTE', resolucao: 'Golpe confirmado', removerAnuncio: true }, admin);

    expect(r).toEqual({ ok: true, encerradas: 2, anuncioRemovido: true });
    expect(prisma.anuncioDenuncia.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: { in: ['d1', 'd2'] } },
      data: { status: 'PROCEDENTE', analisadaPorId: admin.id, resolucao: 'Golpe confirmado' },
    });
    expect(bazar.removerAdmin).toHaveBeenCalledWith('a1', 'Golpe confirmado', admin);
    expect(notificacoes.criar).toHaveBeenCalledTimes(2);
  });

  it('improcedente fecha só a denúncia analisada', async () => {
    prisma.anuncioDenuncia.findUnique.mockResolvedValue({
      status: DenunciaStatus.ABERTA,
      anuncioId: 'a1',
      denuncianteId: leitor.id,
      anuncio: { status: AnuncioStatus.ATIVO, precon: { nome: 'X' } },
    });

    await service.analisar('d1', { decisao: 'IMPROCEDENTE', resolucao: 'Anúncio correto' }, admin);

    expect(prisma.anuncioDenuncia.updateMany.mock.calls[0][0].where.id).toEqual({ in: ['d1'] });
    expect(bazar.removerAdmin).not.toHaveBeenCalled();
  });

  describe('tags do usuário', () => {
    it('campeão e pódio só contam em campeonato encerrado', async () => {
      const enc = (edicao: string) => ({ nome: 'Precompeonato', edicao, status: CampeonatoStatus.ENCERRADO, dataInicio: new Date() });
      const p = {
        inscricao: {
          findMany: jest.fn().mockResolvedValue([
            { userId: 'u1', posicao: 1, campeonato: enc('2025') },
            { userId: 'u1', posicao: 3, campeonato: enc('2024') },
            { userId: 'u1', posicao: 1, campeonato: { ...enc('2026'), status: CampeonatoStatus.EM_ANDAMENTO } },
          ]),
        },
        user: { findMany: jest.fn().mockResolvedValue([{ id: 'u1', isApoiadorAtivo: true, isMembroYoutube: false }]) },
        mesaoInscricao: { groupBy: jest.fn().mockResolvedValue([{ userId: 'u1', _count: { _all: 2 } }]) },
      };

      const tags = await tagsDoUsuario(p as never, 'u1');

      expect(tags.map((t) => t.tipo)).toEqual(['CAMPEAO', 'PODIO', 'PRECOMPEONATO', 'MESAO', 'APOIADOR']);
      expect(tags[0]).toMatchObject({ rotulo: 'Campeão do Precompeonato', detalhe: 'Precompeonato 2025' });
      expect(tags[2].rotulo).toBe('Jogou 3 Precompeonatos');
      expect(tags[3].rotulo).toBe('Jogou 2 Mesões');
    });
  });

  describe('links do anúncio (DTO)', () => {
    const base = { preconId: 'p1', preco: 10000, condicao: 'NOVO' };
    const erros = (dados: object, tipo: new () => object = CreateAnuncioDto) =>
      validateSync(plainToInstance(tipo, dados)).map((e) => e.property);

    it('aceita página da LigaMagic e lista em qualquer site https', () => {
      expect(
        erros({
          ...base,
          linkLigaMagic:
            'https://www.ligamagic.com.br/?view=cards%2Fcard&card=Commander+Deck+-+Edge+of+Eternities+-+Counter+Intelligence+-+%28URW%29&tipo=1',
          linkListaCartas: 'https://moxfield.com/decks/abc',
        }),
      ).toEqual([]);
    });

    it('recusa outro site no link do deck lacrado e http na lista', () => {
      expect(erros({ ...base, linkLigaMagic: 'https://golpe.com/ligamagic.com.br', linkListaCartas: 'http://x.com' })).toEqual([
        'linkLigaMagic',
        'linkListaCartas',
      ]);
    });

    it('string vazia vira null para limpar o link na edição', () => {
      const dto = plainToInstance(UpdateAnuncioDto, { linkLigaMagic: '  ' });
      expect(dto.linkLigaMagic).toBeNull();
      expect(validateSync(dto)).toEqual([]);
    });
  });
});
