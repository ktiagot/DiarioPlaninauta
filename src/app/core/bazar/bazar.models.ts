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

/** O que está à venda: precon do catálogo, deck montado ou carta avulsa. */
export type AnuncioTipo = 'PRECON' | 'MONTADO' | 'CARTA';

/** Brackets oficiais de Commander (nome usado pela Wizards). */
/** Por que o comprador disse que não comprou (opcional; vai para o rastro do admin). */
export type MotivoRecusaCompra = 'NAO_NEGOCIEI' | 'DESISTIMOS' | 'NAO_RECEBI';
export const MOTIVOS_RECUSA_COMPRA: { valor: MotivoRecusaCompra; rotulo: string }[] = [
  { valor: 'NAO_NEGOCIEI', rotulo: 'Não negociei com essa pessoa' },
  { valor: 'DESISTIMOS', rotulo: 'Desistimos da negociação' },
  { valor: 'NAO_RECEBI', rotulo: 'Não recebi o produto' },
];

/** O comprador pode responder até 30 dias depois de marcado (igual ao backend). */
export const DIAS_LIMITE_CONFIRMACAO = 30;
export function podeResponderCompra(vendidoEm: string | null): boolean {
  return !vendidoEm || Date.now() - new Date(vendidoEm).getTime() < DIAS_LIMITE_CONFIRMACAO * 86_400_000;
}

export const BRACKETS = [
  { valor: 1, rotulo: 'Exhibition' },
  { valor: 2, rotulo: 'Core' },
  { valor: 3, rotulo: 'Upgraded' },
  { valor: 4, rotulo: 'Optimized' },
  { valor: 5, rotulo: 'cEDH' },
] as const;

/** "Precon, Tarkir 2025", "Deck montado, Bracket 3" ou "Carta avulsa". */
export function subtituloAnuncio(a: Pick<AnuncioResumo, 'tipo' | 'precon' | 'bracket'>): string {
  if (a.precon) return `${a.precon.setNome}, ${a.precon.ano}`;
  if (a.tipo === 'MONTADO') return a.bracket ? `Deck montado, Bracket ${a.bracket}` : 'Deck montado';
  return 'Carta avulsa';
}

export interface AnuncioResumo {
  id: string;
  tipo: AnuncioTipo;
  /** O precon, "Deck de <comandante>" ou a carta. */
  titulo: string;
  bracket: number | null;
  status: AnuncioStatus;
  preco: number;
  condicao: AnuncioCondicao;
  detalhes: string[];
  createdAt: string;
  vendidoEm: string | null;
  precon: { id: string; nome: string; setNome: string; ano: number } | null;
  comandante: { nome: string; colorIdentity: string } | null;
  cores: string;
  capaUrl: string | null;
  totalFotos: number;
  /** Ausentes para visitante (o servidor não envia). */
  cidade?: string | null;
  estado?: string | null;
  vendedor?: UsuarioBazar;
}

export type TipoTag = 'CAMPEAO' | 'PODIO' | 'PRECOMPEONATO' | 'MESAO' | 'APOIADOR' | 'MEMBRO_YOUTUBE';

/** Selo do histórico do jogador (calculado no servidor a partir de dado real). */
export interface TagUsuario {
  tipo: TipoTag;
  rotulo: string;
  detalhe?: string;
}

export const ICONE_TAG: Record<TipoTag, string> = {
  CAMPEAO: 'emoji_events',
  PODIO: 'military_tech',
  PRECOMPEONATO: 'stadium',
  MESAO: 'groups',
  APOIADOR: 'favorite',
  MEMBRO_YOUTUBE: 'smart_display',
};

export type DenunciaMotivo = 'JA_VENDIDO' | 'INFORMACAO_ERRADA' | 'GOLPE' | 'OFENSIVO';
export type DenunciaStatus = 'ABERTA' | 'PROCEDENTE' | 'IMPROCEDENTE';

export const MOTIVOS_DENUNCIA: { valor: DenunciaMotivo; rotulo: string }[] = [
  { valor: 'JA_VENDIDO', rotulo: 'Já foi vendido' },
  { valor: 'INFORMACAO_ERRADA', rotulo: 'Informação errada' },
  { valor: 'GOLPE', rotulo: 'Parece golpe' },
  { valor: 'OFENSIVO', rotulo: 'Conteúdo ofensivo' },
];

export const ROTULO_MOTIVO: Record<string, string> = Object.fromEntries(
  MOTIVOS_DENUNCIA.map((m) => [m.valor, m.rotulo]),
);

export const ROTULO_DENUNCIA_STATUS: Record<DenunciaStatus, string> = {
  ABERTA: 'Aberta',
  PROCEDENTE: 'Procedente',
  IMPROCEDENTE: 'Improcedente',
};

/** Busca do precon na LigaMagic, para o vendedor achar e copiar o link certo. */
export function buscaLigaMagic(nome: string): string {
  return `https://www.ligamagic.com.br/?view=cards/search&card=${encodeURIComponent(nome)}`;
}

/** Aceita link sem protocolo ("www.site.com/x") e devolve com https://. */
export function normalizarLink(v: string): string {
  const t = v.trim();
  if (!t) return '';
  return /^https?:\/\//i.test(t) ? t.replace(/^http:/i, 'https:') : `https://${t}`;
}

function urlDe(v: string): URL | null {
  try {
    return new URL(normalizarLink(v));
  } catch {
    return null;
  }
}

export function ehLinkLigaMagic(v: string): boolean {
  const u = urlDe(v);
  return !!u && u.protocol === 'https:' && /^(www\.)?ligamagic\.com\.br$/i.test(u.hostname);
}

export function ehLinkValido(v: string): boolean {
  const u = urlDe(v);
  return !!u && u.protocol === 'https:' && u.hostname.includes('.');
}

/** Host sem "www.", para mostrar no botão. */
export function hostDoLink(v: string): string {
  return urlDe(v)?.hostname.replace(/^www\./, '') ?? '';
}

export interface VendedorResumo extends UsuarioBazar {
  cidade: string | null;
  estado: string | null;
  membroDesde: string;
  vendasConfirmadas: number;
  anunciosAtivos: number;
  tags: TagUsuario[];
}

export interface AnuncioDetalhe extends AnuncioResumo {
  descricao: string;
  fotos: { id: string; url: string; ordem: number }[];
  comandantes: { id: string; nome: string; colorIdentity: string; isPrincipal: boolean }[];
  comandantePrincipalId: string | null;
  contatoWhatsapp: boolean;
  linkLigaMagic: string | null;
  linkListaCartas: string | null;
  souDono: boolean;
  souComprador: boolean;
  jaTenhoInteresse: boolean;
  compraConfirmadaEm: string | null;
  compraExpiradaEm: string | null;
  minhaDenuncia?: { motivo: DenunciaMotivo; createdAt: string } | null;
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
  compraExpiradaEm: string | null;
  interessados: Interessado[];
}

export interface MinhaCompra extends AnuncioResumo {
  compraConfirmadaEm: string | null;
  compraExpiradaEm: string | null;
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
  tipo?: AnuncioTipo;
  preconId?: string;
  cartaNome?: string;
  cartaCores?: string;
  bracket?: number;
  comandantePrincipalId?: string;
  preco?: number;
  condicao?: AnuncioCondicao;
  detalhes?: string[];
  descricao?: string;
  cidade?: string;
  estado?: string;
  contatoWhatsapp?: boolean;
  linkLigaMagic?: string | null;
  linkListaCartas?: string | null;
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
  compraExpiradaEm: string | null;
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

export interface ContagemDenuncias {
  total: number;
  abertas: number;
  procedentes: number;
  improcedentes: number;
}

export interface DenunciaItem {
  id: string;
  motivo: DenunciaMotivo;
  comentario: string | null;
  status: DenunciaStatus;
  createdAt: string;
  analisadaEm: string | null;
  resolucao: string | null;
  analisadaPor: UsuarioBazar | null;
  denunciante: UsuarioBazar & { email: string };
  anuncio: AnuncioResumo & {
    vendedor: UsuarioBazar & { email: string; cidade: string | null; estado: string | null };
    totalDenuncias: number;
  };
}

export interface ListaDenuncias {
  contagem: Record<DenunciaStatus, number>;
  itens: DenunciaItem[];
}

export interface PessoaDenuncia extends UsuarioBazar {
  nome: string;
  sobrenome: string;
  email: string;
  telefone: string;
  cidade: string | null;
  estado: string | null;
  createdAt: string;
  tags: TagUsuario[];
}

export interface OutraDenuncia {
  id: string;
  motivo: DenunciaMotivo;
  status: DenunciaStatus;
  comentario: string | null;
  createdAt: string;
  denunciante: UsuarioBazar;
}

export interface DenunciaDetalhe extends Omit<DenunciaItem, 'denunciante' | 'anuncio'> {
  anuncio: AnuncioResumo & {
    descricao: string;
    fotos: { id: string; url: string }[];
    linkLigaMagic: string | null;
    linkListaCartas: string | null;
    removidoMotivo: string | null;
    atualizadoEm: string;
    totalInteressados: number;
    outrasDenuncias: OutraDenuncia[];
  };
  denunciante: PessoaDenuncia & { denuncias: ContagemDenuncias };
  vendedor: PessoaDenuncia & {
    vendasConfirmadas: number;
    anunciosAtivos: number;
    anunciosRemovidos: number;
    denunciasRecebidas: ContagemDenuncias;
  };
}

/** R$ 1.234,56 a partir de centavos. */
export function formatarPreco(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** "dez. de 2026" */
export function formatarMesAno(iso: string, mes: "short" | "long" = "short"): string {
  return new Date(iso).toLocaleDateString("pt-BR", { month: mes, year: "numeric" });
}
