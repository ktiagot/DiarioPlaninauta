import { AnuncioTipo, Prisma } from '@prisma/client';

import { ORDEM_CORES } from './bazar.constants';

/** Dados públicos mínimos de um usuário no Bazar (nunca e-mail ou telefone). */
export const USUARIO_PUBLICO = { id: true, nick: true, foto: true } as const;

/** Include padrão de um anúncio para montar cards e detalhe. */
export const INCLUDE_ANUNCIO = {
  precon: {
    select: {
      id: true,
      nome: true,
      setNome: true,
      ano: true,
      comandantes: {
        select: { id: true, comandante: true, colorIdentity: true, isPrincipal: true, ordem: true },
        orderBy: { ordem: 'asc' },
      },
    },
  },
  comandantePrincipal: { select: { id: true, comandante: true, colorIdentity: true } },
  fotos: { select: { id: true, url: true, ordem: true }, orderBy: { ordem: 'asc' } },
  vendedor: { select: { ...USUARIO_PUBLICO, cidade: true, estado: true } },
  _count: { select: { interesses: true } },
} satisfies Prisma.AnuncioBazarInclude;

export type AnuncioComIncludes = Prisma.AnuncioBazarGetPayload<{ include: typeof INCLUDE_ANUNCIO }>;

export interface UsuarioPublico {
  id: string;
  nick: string;
  foto: string | null;
}

export interface AnuncioResumo {
  id: string;
  tipo: AnuncioTipo;
  /** Nome que aparece no card: o precon, "Deck de <comandante>" ou a carta. */
  titulo: string;
  bracket: number | null;
  status: string;
  preco: number;
  condicao: string;
  detalhes: string[];
  createdAt: Date;
  vendidoEm: Date | null;
  precon: { id: string; nome: string; setNome: string; ano: number } | null;
  comandante: { nome: string; colorIdentity: string } | null;
  cores: string;
  capaUrl: string | null;
  totalFotos: number;
  /** Só para usuário logado. */
  cidade?: string | null;
  estado?: string | null;
  vendedor?: UsuarioPublico;
}

/** União das identidades de cor dos comandantes, em ordem WUBRG ("" = incolor). */
export function coresDoPrecon(comandantes: { colorIdentity: string }[]): string {
  const set = new Set(comandantes.flatMap((c) => c.colorIdentity.split('')));
  return ORDEM_CORES.filter((c) => set.has(c)).join('');
}

/** Nome do que está à venda, para card, notificação e mensagem do WhatsApp. */
export function tituloAnuncio(a: { tipo: AnuncioTipo; cartaNome: string | null; precon: { nome: string } | null }): string {
  if (a.precon) return a.precon.nome;
  if (a.tipo === AnuncioTipo.MONTADO) return `Deck de ${a.cartaNome}`;
  return a.cartaNome ?? 'anúncio';
}

function comandantePrincipal(a: AnuncioComIncludes) {
  // Deck montado e carta avulsa: a própria carta faz o papel do comandante (arte e cores).
  if (!a.precon) return a.cartaNome ? { nome: a.cartaNome, colorIdentity: a.cartaCores ?? '' } : null;
  const c =
    a.comandantePrincipal ??
    a.precon.comandantes.find((x) => x.isPrincipal) ??
    a.precon.comandantes[0] ??
    null;
  return c ? { nome: c.comandante, colorIdentity: c.colorIdentity } : null;
}

export function toResumo(a: AnuncioComIncludes, logado: boolean): AnuncioResumo {
  const base: AnuncioResumo = {
    id: a.id,
    tipo: a.tipo,
    titulo: tituloAnuncio(a),
    bracket: a.bracket,
    status: a.status,
    preco: a.preco,
    condicao: a.condicao,
    detalhes: a.detalhes,
    createdAt: a.createdAt,
    vendidoEm: a.vendidoEm,
    precon: a.precon && { id: a.precon.id, nome: a.precon.nome, setNome: a.precon.setNome, ano: a.precon.ano },
    comandante: comandantePrincipal(a),
    cores: a.precon ? coresDoPrecon(a.precon.comandantes) : (a.cartaCores ?? ''),
    capaUrl: a.fotos[0]?.url ?? null,
    totalFotos: a.fotos.length,
  };
  if (!logado) return base;
  return {
    ...base,
    cidade: a.cidade ?? a.vendedor.cidade,
    estado: a.estado ?? a.vendedor.estado,
    vendedor: { id: a.vendedor.id, nick: a.vendedor.nick, foto: a.vendedor.foto },
  };
}

/**
 * Número no formato internacional do wa.me (código do país + número, só dígitos),
 * ou null se não der para montar um número válido.
 *
 * O telefone do cadastro é texto livre, então ele é limpo antes: tira o zero de
 * longa distância (0 19...), o código de operadora (0 15 19...) e o código do
 * país digitado junto (+55 19...). Sem isso, um 0 na frente fazia o WhatsApp
 * ler o número como de outro país (ex.: +1).
 */
export function numeroWhatsapp(
  telefone: string | null | undefined,
  ddi: string | null | undefined = '55',
): string | null {
  const pais = (ddi ?? '').replace(/\D/g, '') || '55';
  let num = (telefone ?? '').replace(/\D/g, '').replace(/^0+/, '');

  if (pais === '55') {
    // Número nacional tem 10 (fixo) ou 11 (celular) dígitos: DDD + número.
    if (num.length >= 12 && num.startsWith('55')) num = num.slice(2);
    if (num.length > 11) num = num.slice(-11); // sobrou código de operadora
    if (num.length < 10) return null;
  } else {
    if (num.startsWith(pais) && num.length - pais.length >= 8) num = num.slice(pais.length);
    if (num.length < 6 || pais.length + num.length > 15) return null;
  }
  return pais + num;
}

/** Monta o link wa.me com mensagem pronta; null se o telefone não for utilizável. */
export function linkWhatsapp(
  telefone: string | null | undefined,
  deck: string,
  ddi: string | null | undefined = '55',
): string | null {
  const numero = numeroWhatsapp(telefone, ddi);
  if (!numero) return null;
  const msg = `Oi! Vi seu anúncio do ${deck} na Feira do Rolo do Diário Planinauta. Ainda está disponível?`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`;
}
