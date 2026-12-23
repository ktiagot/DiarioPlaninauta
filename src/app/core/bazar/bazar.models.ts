export type AnuncioStatus = 'ATIVO' | 'PAUSADO' | 'VENDIDO' | 'REMOVIDO';
export type AnuncioCondicao = 'LACRADO' | 'NOVO' | 'SEMINOVO' | 'USADO';
export type OrdemBazar = 'recentes' | 'menor' | 'maior' | 'nome';

export const DETALHES_BAZAR = [
  'SHIELDADO',
  'COM_DECKBOX',
  'CARTAS_PTBR',
  'CARTAS_EN',
  'COM_TOKENS',
  'ACEITA_TROCA',
  'APENAS_DINHEIRO',
  'ENVIA_CORREIOS',
  'RETIRADA_EM_MAOS',
] as const;
export type DetalheBazar = (typeof DETALHES_BAZAR)[number];

export const ROTULO_DETALHE: Record<string, string> = {
  SHIELDADO: 'Shieldado',
  COM_DECKBOX: 'Com deck box',
  CARTAS_PTBR: 'Cartas em PT-BR',
  CARTAS_EN: 'Cartas em inglês',
  COM_TOKENS: 'Com tokens',
  ACEITA_TROCA: 'Aceita troca',
  APENAS_DINHEIRO: 'Apenas dinheiro',
  ENVIA_CORREIOS: 'Envia pelos Correios',
  RETIRADA_EM_MAOS: 'Retirada em mãos',
};

export const CONDICOES: { valor: AnuncioCondicao; rotulo: string; dica: string }[] = [
  { valor: 'LACRADO', rotulo: 'Lacrado', dica: 'Nunca aberto, no plástico.' },
  { valor: 'NOVO', rotulo: 'Novo', dica: 'Aberto, mas nunca jogado.' },
  { valor: 'SEMINOVO', rotulo: 'Seminovo', dica: 'Pouco jogado, sem marcas.' },
  { valor: 'USADO', rotulo: 'Usado', dica: 'Jogado, com sinais de uso.' },
];

export const ROTULO_CONDICAO: Record<string, string> = Object.fromEntries(
  CONDICOES.map((c) => [c.valor, c.rotulo]),
);

export const ROTULO_STATUS: Record<AnuncioStatus, string> = {
  ATIVO: 'Ativo',
  PAUSADO: 'Pausado',
  VENDIDO: 'Vendido',
  REMOVIDO: 'Removido',
};

export interface UsuarioBazar {
  id: string;
  nick: string;
  foto: string | null;
}

export interface AnuncioResumo {
  id: string;
  status: AnuncioStatus;
  preco: number;
  condicao: AnuncioCondicao;
  detalhes: string[];
  createdAt: string;
  vendidoEm: string | null;
  precon: { id: string; nome: string; setNome: string; ano: number };
  comandante: { nome: string; colorIdentity: string } | null;
  cores: string;
  capaUrl: string | null;
  totalFotos: number;
  /** Ausentes para visitante (o servidor não envia). */
  cidade?: string | null;
  estado?: string | null;
  vendedor?: UsuarioBazar;
}

export interface VendedorResumo extends UsuarioBazar {
  cidade: string | null;
  estado: string | null;
  membroDesde: string;
  vendasConfirmadas: number;
  anunciosAtivos: number;
}

export interface AnuncioDetalhe extends AnuncioResumo {
  descricao: string;
  fotos: { id: string; url: string; ordem: number }[];
  comandantes: { id: string; nome: string; colorIdentity: string; isPrincipal: boolean }[];
  comandantePrincipalId: string | null;
  contatoWhatsapp: boolean;
  souDono: boolean;
  souComprador: boolean;
  jaTenhoInteresse: boolean;
  compraConfirmadaEm: string | null;
  totalInteressados?: number;
  comprador?: UsuarioBazar | null;
  vendedorPerfil?: VendedorResumo;
  outrosDoVendedor?: AnuncioResumo[];
}

export interface PaginaVendedor extends VendedorResumo {
  aVenda: AnuncioResumo[];
  vendidos: AnuncioResumo[];
}

export interface Interessado extends UsuarioBazar {
  createdAt: string;
}

export interface MeuAnuncio extends AnuncioResumo {
  removidoMotivo: string | null;
  comprador: UsuarioBazar | null;
  compraConfirmadaEm: string | null;
  interessados: Interessado[];
}

export interface MinhaCompra extends AnuncioResumo {
  compraConfirmadaEm: string | null;
}

export interface MeusAnuncios {
  anuncios: MeuAnuncio[];
  compras: MinhaCompra[];
}

export interface FiltrosBazar {
  q?: string;
  cores?: string;
  detalhes?: string[];
  condicao?: AnuncioCondicao[];
  precoMin?: number;
  precoMax?: number;
  vendedorId?: string;
  ordem?: OrdemBazar;
  incluirVendidos?: boolean;
}

export interface AnuncioPayload {
  preconId?: string;
  comandantePrincipalId?: string;
  preco?: number;
  condicao?: AnuncioCondicao;
  detalhes?: string[];
  descricao?: string;
  cidade?: string;
  estado?: string;
  contatoWhatsapp?: boolean;
}

// ── admin ──
export interface UsuarioAdmin extends UsuarioBazar {
  nome: string;
  sobrenome: string;
  email: string;
}

export interface AnuncioAdmin extends AnuncioResumo {
  vendedor: UsuarioAdmin & { cidade: string | null; estado: string | null };
  comprador: UsuarioAdmin | null;
  compraConfirmadaEm: string | null;
  removidoMotivo: string | null;
  totalInteressados: number;
  atualizadoEm: string;
}

export interface EventoAnuncio {
  id: string;
  tipo: string;
  dados: Record<string, unknown> | null;
  createdAt: string;
  ator: UsuarioBazar & { email: string; isAdmin: boolean };
}

export interface RastroAnuncio {
  id: string;
  fotos: { id: string; url: string }[];
  interesses: { createdAt: string; user: UsuarioBazar & { email: string } }[];
  eventos: EventoAnuncio[];
}

/** R$ 1.234,56 a partir de centavos. */
export function formatarPreco(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** "dez. de 2026" */
export function formatarMesAno(iso: string, mes: "short" | "long" = "short"): string {
  return new Date(iso).toLocaleDateString("pt-BR", { month: mes, year: "numeric" });
}
