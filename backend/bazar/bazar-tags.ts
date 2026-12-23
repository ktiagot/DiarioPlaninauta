import { CampeonatoStatus, MesaoTipo } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

export type TipoTag = 'CAMPEAO' | 'PODIO' | 'PRECOMPEONATO' | 'MESAO' | 'APOIADOR' | 'MEMBRO_YOUTUBE';

/** Selo do histórico do jogador na comunidade, sempre derivado de dado real. */
export interface TagUsuario {
  tipo: TipoTag;
  rotulo: string;
  /** Edições ou explicação curta (vira tooltip). */
  detalhe?: string;
}

function edicao(c: { nome: string; edicao: string }): string {
  return c.edicao ? `${c.nome} ${c.edicao}`.trim() : c.nome;
}

function vezes(n: number, uma: string, varias: (n: number) => string): string {
  return n === 1 ? uma : varias(n);
}

/**
 * Tags de vários usuários de uma vez (3 consultas, qualquer quantidade de ids).
 * Campeão e pódio só contam em campeonato ENCERRADO; participação conta a partir
 * de inscrições abertas (rascunho não aparece para ninguém).
 */
export async function tagsDosUsuarios(prisma: PrismaService, ids: string[]): Promise<Map<string, TagUsuario[]>> {
  const unicos = [...new Set(ids.filter(Boolean))];
  const mapa = new Map<string, TagUsuario[]>(unicos.map((id) => [id, []]));
  if (!unicos.length) return mapa;

  const [inscricoes, usuarios, mesoes] = await Promise.all([
    prisma.inscricao.findMany({
      where: { userId: { in: unicos }, ativo: true, campeonato: { status: { not: CampeonatoStatus.RASCUNHO } } },
      select: {
        userId: true,
        posicao: true,
        campeonato: { select: { nome: true, edicao: true, status: true, dataInicio: true } },
      },
      orderBy: { campeonato: { dataInicio: 'desc' } },
    }),
    prisma.user.findMany({
      where: { id: { in: unicos } },
      select: { id: true, isApoiadorAtivo: true, isMembroYoutube: true },
    }),
    prisma.mesaoInscricao.groupBy({
      by: ['userId'],
      where: { userId: { in: unicos }, tipo: MesaoTipo.JOGADOR },
      _count: { _all: true },
    }),
  ]);

  for (const id of unicos) {
    const tags = mapa.get(id)!;
    const minhas = inscricoes.filter((i) => i.userId === id);
    const encerradas = minhas.filter((i) => i.campeonato.status === CampeonatoStatus.ENCERRADO);

    const titulos = encerradas.filter((i) => i.posicao === 1);
    if (titulos.length) {
      tags.push({
        tipo: 'CAMPEAO',
        rotulo: vezes(titulos.length, 'Campeão do Precompeonato', (n) => `${n}x campeão do Precompeonato`),
        detalhe: titulos.map((i) => edicao(i.campeonato)).join(', '),
      });
    }

    const podios = encerradas.filter((i) => i.posicao === 2 || i.posicao === 3);
    if (podios.length) {
      tags.push({
        tipo: 'PODIO',
        rotulo: vezes(podios.length, 'Pódio no Precompeonato', (n) => `${n}x no pódio do Precompeonato`),
        detalhe: podios.map((i) => `${i.posicao}º lugar em ${edicao(i.campeonato)}`).join(', '),
      });
    }

    if (minhas.length) {
      tags.push({
        tipo: 'PRECOMPEONATO',
        rotulo: vezes(minhas.length, 'Jogou o Precompeonato', (n) => `Jogou ${n} Precompeonatos`),
        detalhe: minhas.map((i) => edicao(i.campeonato)).join(', '),
      });
    }

    const mesao = mesoes.find((m) => m.userId === id)?._count._all ?? 0;
    if (mesao) {
      tags.push({
        tipo: 'MESAO',
        rotulo: vezes(mesao, 'Jogou no Mesão', (n) => `Jogou ${n} Mesões`),
      });
    }

    const u = usuarios.find((x) => x.id === id);
    if (u?.isApoiadorAtivo) tags.push({ tipo: 'APOIADOR', rotulo: 'Apoiador', detalhe: 'Apoia o Diário Planinauta no APOIA.se' });
    if (u?.isMembroYoutube) tags.push({ tipo: 'MEMBRO_YOUTUBE', rotulo: 'Membro do canal', detalhe: 'Membro do canal no YouTube' });
  }
  return mapa;
}

export async function tagsDoUsuario(prisma: PrismaService, id: string): Promise<TagUsuario[]> {
  return (await tagsDosUsuarios(prisma, [id])).get(id) ?? [];
}
