import { Prisma } from '@prisma/client';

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
  status: string;
  preco: number;
  condicao: string;
  detalhes: string[];
  createdAt: Date;
  vendidoEm: Date | null;
  precon: { id: string; nome: string; setNome: string; ano: number };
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

function comandantePrincipal(a: AnuncioComIncludes) {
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
    status: a.status,
    preco: a.preco,
    condicao: a.condicao,
    detalhes: a.detalhes,
    createdAt: a.createdAt,
    vendidoEm: a.vendidoEm,
    precon: { id: a.precon.id, nome: a.precon.nome, setNome: a.precon.setNome, ano: a.precon.ano },
    comandante: comandantePrincipal(a),
    cores: coresDoPrecon(a.precon.comandantes),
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

/** Monta o link wa.me com mensagem pronta; null se o telefone não for utilizável. */
export function linkWhatsapp(telefone: string | null | undefined, deck: string): string | null {
  const digitos = (telefone ?? '').replace(/\D/g, '');
  if (digitos.length < 10) return null;
  const numero = digitos.length <= 11 ? `55${digitos}` : digitos;
  const msg = `Oi! Vi seu anúncio do ${deck} no Bazar do Diário Planinauta. Ainda está disponível?`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`;
}
