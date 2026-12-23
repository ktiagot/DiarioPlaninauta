import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AnuncioEventoTipo, AnuncioStatus, AnuncioTipo } from '@prisma/client';

import { AuthUser } from '../auth/strategies/jwt.strategy';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { BazarFotosStorage } from './bazar-fotos.storage';
import { MAX_ANUNCIOS_ABERTOS } from './bazar.constants';
import { coresDoPrecon, linkWhatsapp, numeroWhatsapp, toResumo } from './bazar.mapper';
import { BazarService } from './bazar.service';

const vendedor: AuthUser = { id: 'u-vendedor', email: 'v@x', role: 'BACKER', isAdmin: false, nome: 'V', nick: 'vendedor' };
const comprador: AuthUser = { id: 'u-comprador', email: 'c@x', role: 'BACKER', isAdmin: false, nome: 'C', nick: 'comprador' };
const admin: AuthUser = { id: 'u-admin', email: 'a@x', role: 'BACKER', isAdmin: true, nome: 'A', nick: 'admin' };

function anuncioCompleto(over: Record<string, unknown> = {}) {
  return {
    id: 'a1',
    vendedorId: vendedor.id,
    preconId: 'p1',
    comandantePrincipalId: null,
    preco: 35000,
    condicao: 'SEMINOVO',
    detalhes: ['SHIELDADO'],
    descricao: 'Pouco jogado',
    cidade: null,
    estado: null,
    contatoWhatsapp: true,
    status: AnuncioStatus.ATIVO,
    compradorId: null,
    vendidoEm: null,
    compraConfirmadaEm: null,
    removidoMotivo: null,
    createdAt: new Date('2026-12-01'),
    updatedAt: new Date('2026-12-01'),
    precon: {
      id: 'p1',
      nome: 'Counter Intelligence',
      setNome: 'Tarkir',
      ano: 2025,
      comandantes: [
        { id: 'c1', comandante: 'Inspirit, Flagship Vessel', colorIdentity: 'URW', isPrincipal: true, ordem: 1 },
      ],
    },
    comandantePrincipal: null,
    fotos: [{ id: 'f1', url: '/api/uploads/bazar/a1/x.webp', ordem: 0 }],
    vendedor: { id: vendedor.id, nick: 'vendedor', foto: null, cidade: 'Campinas', estado: 'SP' },
    comprador: null,
    _count: { interesses: 1 },
    ...over,
  };
}

describe('BazarService', () => {
  let service: BazarService;
  let prisma: Record<string, Record<string, jest.Mock>> & { $transaction: jest.Mock };
  let notificacoes: { criar: jest.Mock };

  beforeEach(async () => {
    const modelo = () => ({
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'a1' }),
      createMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    });
    prisma = {
      anuncioBazar: modelo(),
      anuncioFoto: modelo(),
      anuncioInteresse: modelo(),
      anuncioEvento: modelo(),
      anuncioDenuncia: modelo(),
      inscricao: modelo(),
      mesaoInscricao: { groupBy: jest.fn().mockResolvedValue([]) },
      precon: modelo(),
      preconComandante: modelo(),
      user: modelo(),
      notificacao: { updateMany: jest.fn() },
      $transaction: jest.fn(),
    } as never;
    prisma.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as unknown[]),
    );
    prisma.user.findUnique.mockResolvedValue({ id: vendedor.id, nick: 'vendedor', foto: null, cidade: 'Campinas', estado: 'SP', createdAt: new Date() });
    notificacoes = { criar: jest.fn().mockResolvedValue({}) };

    const module = await Test.createTestingModule({
      providers: [
        BazarService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificacoesService, useValue: notificacoes },
        { provide: BazarFotosStorage, useValue: { validar: jest.fn(), salvar: jest.fn(), apagar: jest.fn() } },
      ],
    }).compile();
    service = module.get(BazarService);
  });

  describe('mapper', () => {
    it('une as cores dos comandantes em ordem WUBRG', () => {
      expect(coresDoPrecon([{ colorIdentity: 'GR' }, { colorIdentity: 'UW' }])).toBe('WURG');
      expect(coresDoPrecon([{ colorIdentity: '' }])).toBe('');
    });

    it('não expõe dados do vendedor para visitante', () => {
      const r = toResumo(anuncioCompleto() as never, false);
      expect(r.vendedor).toBeUndefined();
      expect(r.cidade).toBeUndefined();
      expect(toResumo(anuncioCompleto() as never, true).vendedor?.nick).toBe('vendedor');
    });

    it('monta o link do WhatsApp com DDI e ignora telefone inválido', () => {
      expect(linkWhatsapp('(11) 98888-7777', 'Deck')).toMatch(/^https:\/\/wa\.me\/5511988887777\?text=/);
      expect(linkWhatsapp('123', 'Deck')).toBeNull();
    });

    it('limpa o telefone digitado de vários jeitos antes de pôr o código do país', () => {
      // 0 de longa distância: antes saía como número de outro país (+1)
      expect(numeroWhatsapp('019 96290-8369')).toBe('5519962908369');
      // código do país digitado junto
      expect(numeroWhatsapp('+55 (19) 96290-8369')).toBe('5519962908369');
      // 0 + código de operadora
      expect(numeroWhatsapp('0 15 19 96290-8369')).toBe('5519962908369');
      // fixo com 10 dígitos e DDD 55 (RS) não perde o DDD
      expect(numeroWhatsapp('(55) 3333-4444')).toBe('555533334444');
      expect(numeroWhatsapp('55 99999-8888')).toBe('5555999998888');
      // outro país, escolhido no cadastro
      expect(numeroWhatsapp('912 345 678', '351')).toBe('351912345678');
      expect(numeroWhatsapp('+1 (212) 555-1234', '1')).toBe('12125551234');
      expect(linkWhatsapp('912 345 678', 'Deck', '351')).toMatch(/^https:\/\/wa\.me\/351912345678\?text=/);
      // sem DDI salvo vale Brasil
      expect(numeroWhatsapp('11 98888-7777', null)).toBe('5511988887777');
    });
  });

  it('vitrine filtra por cor contida no deck', async () => {
    prisma.anuncioBazar.findMany.mockResolvedValue([anuncioCompleto()]);
    expect(await service.listar({ cores: 'WU' })).toHaveLength(1);
    expect(await service.listar({ cores: 'G' })).toHaveLength(0);
  });

  it('detalhe de anúncio pausado é invisível para terceiros', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioCompleto({ status: AnuncioStatus.PAUSADO }));
    await expect(service.detalhe('a1', comprador)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.detalhe('a1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('criar respeita o limite de anúncios abertos', async () => {
    prisma.precon.findUnique.mockResolvedValue({ id: 'p1', comandantes: [{ id: 'c1' }] });
    prisma.anuncioBazar.count.mockResolvedValue(MAX_ANUNCIOS_ABERTOS);
    await expect(
      service.criar({ preconId: 'p1', preco: 1000, condicao: 'USADO' }, vendedor),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('criar recusa comandante de outro precon', async () => {
    prisma.precon.findUnique.mockResolvedValue({ id: 'p1', comandantes: [{ id: 'c1' }] });
    await expect(
      service.criar({ preconId: 'p1', comandantePrincipalId: 'outro', preco: 1000, condicao: 'USADO' }, vendedor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('criar grava o evento CRIADO na mesma transação', async () => {
    prisma.precon.findUnique.mockResolvedValue({ id: 'p1', comandantes: [{ id: 'c1' }] });
    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioCompleto());
    await service.criar({ preconId: 'p1', preco: 1000, condicao: 'USADO' }, vendedor);
    expect(prisma.anuncioEvento.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tipo: AnuncioEventoTipo.CRIADO, atorId: vendedor.id }) }),
    );
  });

  it('deck montado exige o link da lista e grava comandante e bracket sem precon', async () => {
    const base = { tipo: AnuncioTipo.MONTADO, cartaNome: 'Atraxa, Praetors\' Voice', cartaCores: 'WUBG', bracket: 3, preco: 90000, condicao: 'USADO' as const };
    await expect(service.criar(base, vendedor)).rejects.toBeInstanceOf(BadRequestException);

    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioCompleto());
    await service.criar({ ...base, preconId: 'p1', linkListaCartas: 'https://moxfield.com/decks/x' }, vendedor);
    expect(prisma.precon.findUnique).not.toHaveBeenCalled();
    expect(prisma.anuncioBazar.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ tipo: 'MONTADO', preconId: null, cartaNome: 'Atraxa, Praetors\' Voice', cartaCores: 'WUBG', bracket: 3 }),
    });
  });

  it('carta avulsa e deck montado viram card com o nome, a arte e as cores da carta', () => {
    const montado = toResumo(anuncioCompleto({ tipo: 'MONTADO', precon: null, cartaNome: 'Atraxa, Praetors\' Voice', cartaCores: 'WUBG', bracket: 4 }) as never, false);
    expect(montado).toMatchObject({ titulo: 'Deck de Atraxa, Praetors\' Voice', precon: null, cores: 'WUBG', bracket: 4, comandante: { nome: 'Atraxa, Praetors\' Voice' } });
    const carta = toResumo(anuncioCompleto({ tipo: 'CARTA', precon: null, cartaNome: 'Sol Ring', cartaCores: '' }) as never, false);
    expect(carta).toMatchObject({ titulo: 'Sol Ring', cores: '', bracket: undefined });
    expect(toResumo(anuncioCompleto({ tipo: 'PRECON' }) as never, false).titulo).toBe('Counter Intelligence');
  });

  it('só o dono altera o anúncio', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioCompleto());
    await expect(service.alterarStatus('a1', 'pausar', comprador)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('não registra interesse no próprio anúncio', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue({ ...anuncioCompleto(), vendedor: { telefone: '11988887777' } });
    await expect(service.registrarInteresse('a1', vendedor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('interesse novo notifica o vendedor e devolve o WhatsApp', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue({ ...anuncioCompleto(), vendedor: { telefone: '11988887777' } });
    prisma.anuncioInteresse.findUnique.mockResolvedValue(null);
    const r = await service.registrarInteresse('a1', comprador);
    expect(r.whatsappUrl).toContain('wa.me/5511988887777');
    expect(prisma.anuncioEvento.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tipo: AnuncioEventoTipo.INTERESSE }) }),
    );
    expect(notificacoes.criar).toHaveBeenCalledWith(expect.objectContaining({ userId: vendedor.id }));
  });

  it('comprador precisa estar entre os interessados', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioCompleto());
    prisma.anuncioInteresse.findUnique.mockResolvedValue(null);
    await expect(service.marcarVendido('a1', { compradorId: comprador.id }, vendedor)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('só o comprador indicado confirma a compra', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(
      anuncioCompleto({ status: AnuncioStatus.VENDIDO, compradorId: comprador.id }),
    );
    await expect(service.responderCompra('a1', true, vendedor)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('recusar a compra devolve o anúncio para ativo', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(
      anuncioCompleto({ status: AnuncioStatus.VENDIDO, compradorId: comprador.id }),
    );
    await service.responderCompra('a1', false, comprador);
    expect(prisma.anuncioBazar.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: AnuncioStatus.ATIVO, compradorId: null, vendidoEm: null, compraExpiradaEm: null }),
      }),
    );
  });

  describe('confirmação da compra', () => {
    const vendido = (over: Record<string, unknown> = {}) =>
      anuncioCompleto({ status: AnuncioStatus.VENDIDO, compradorId: comprador.id, vendidoEm: new Date(), ...over });
    const eventoCriado = (tipo: AnuncioEventoTipo) =>
      expect.objectContaining({ data: expect.objectContaining({ tipo }) });

    it('recusa guarda o motivo no rastro e apaga os botões do sino', async () => {
      prisma.anuncioBazar.findUnique.mockResolvedValue(vendido());
      await service.responderCompra('a1', false, comprador, 'NAO_NEGOCIEI');
      expect(prisma.anuncioEvento.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ tipo: AnuncioEventoTipo.COMPRA_RECUSADA, dados: { motivo: 'NAO_NEGOCIEI' } }) }),
      );
      expect(prisma.notificacao.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: comprador.id, tipo: 'bazar_compra', referenciaId: 'a1' }) }),
      );
    });

    it('depois do prazo de 7 dias ainda confirma (até 30), e o rastro marca fora do prazo', async () => {
      const ha10dias = new Date(Date.now() - 10 * 86_400_000);
      prisma.anuncioBazar.findUnique.mockResolvedValue(vendido({ vendidoEm: ha10dias, compraExpiradaEm: new Date() }));
      await service.responderCompra('a1', true, comprador);
      expect(prisma.anuncioBazar.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ compraExpiradaEm: null }) }),
      );
      expect(prisma.anuncioEvento.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ dados: { foraDoPrazo: true } }) }),
      );
    });

    it('depois de 30 dias não responde mais', async () => {
      prisma.anuncioBazar.findUnique.mockResolvedValue(vendido({ vendidoEm: new Date(Date.now() - 31 * 86_400_000) }));
      await expect(service.responderCompra('a1', true, comprador)).rejects.toBeInstanceOf(ConflictException);
    });

    it('vendedor troca o comprador: o antigo é avisado e o novo recebe o pedido', async () => {
      prisma.anuncioBazar.findUnique.mockResolvedValue(vendido({ compradorId: 'u-antigo' }));
      prisma.anuncioInteresse.findUnique.mockResolvedValue({ userId: comprador.id });
      await service.marcarVendido('a1', { compradorId: comprador.id }, vendedor);
      expect(notificacoes.criar).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-antigo', titulo: 'Venda desfeita na Feira do Rolo' }));
      expect(notificacoes.criar).toHaveBeenCalledWith(expect.objectContaining({ userId: comprador.id, tipo: 'bazar_compra' }));
    });

    it('vendedor desfaz a venda: volta para a vitrine e deixa rastro', async () => {
      prisma.anuncioBazar.findUnique.mockResolvedValue(vendido());
      await service.cancelarVenda('a1', vendedor);
      expect(prisma.anuncioBazar.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: AnuncioStatus.ATIVO, compradorId: null }) }),
      );
      expect(prisma.anuncioEvento.create).toHaveBeenCalledWith(eventoCriado(AnuncioEventoTipo.VENDA_CANCELADA));
    });

    it('não desfaz venda já confirmada', async () => {
      prisma.anuncioBazar.findUnique.mockResolvedValue(vendido({ compraConfirmadaEm: new Date() }));
      await expect(service.cancelarVenda('a1', vendedor)).rejects.toBeInstanceOf(ConflictException);
      await expect(service.marcarVendido('a1', {}, vendedor)).rejects.toBeInstanceOf(ConflictException);
    });

    it('agendador encerra o prazo de 7 dias e lembra no 3º dia', async () => {
      prisma.anuncioBazar.findMany
        .mockResolvedValueOnce([{ id: 'a1', vendedorId: vendedor.id, compradorId: comprador.id }])
        .mockResolvedValueOnce([{ id: 'a2', compradorId: comprador.id, vendedor: { nick: 'vendedor' } }]);
      const r = await service.processarConfirmacoesPendentes(new Date('2026-12-20T10:00:00Z'));
      expect(r).toEqual({ lembretes: 1, expiradas: 1 });
      expect(prisma.anuncioBazar.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'a1' }, data: { compraExpiradaEm: expect.any(Date) } }),
      );
      expect(prisma.anuncioEvento.create).toHaveBeenCalledWith(eventoCriado(AnuncioEventoTipo.COMPRA_EXPIRADA));
      expect(notificacoes.criar).toHaveBeenCalledWith(expect.objectContaining({ userId: comprador.id, tipo: 'bazar_compra', titulo: 'Lembrete: confirme sua compra' }));
      expect(notificacoes.criar).toHaveBeenCalledWith(expect.objectContaining({ userId: vendedor.id, titulo: 'Comprador não confirmou a compra' }));
      // Janela do lembrete: entre 3 e 7 dias, só quem ainda não recebeu.
      expect(prisma.anuncioBazar.findMany.mock.calls[1][0].where).toEqual(
        expect.objectContaining({ lembreteCompraEm: null, compraExpiradaEm: null, compraConfirmadaEm: null }),
      );
    });
  });

  it('admin remove com motivo e deixa rastro', async () => {
    prisma.anuncioBazar.findUnique.mockResolvedValue(anuncioCompleto());
    await service.removerAdmin('a1', 'Anúncio duplicado', admin);
    expect(prisma.anuncioEvento.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tipo: AnuncioEventoTipo.REMOVIDO_ADMIN, atorId: admin.id }),
      }),
    );
  });
});
