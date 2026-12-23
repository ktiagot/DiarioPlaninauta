/** Catálogo fixo de detalhes que o vendedor marca no anúncio. */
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

/** Anúncios ATIVO + PAUSADO que um usuário pode ter ao mesmo tempo. */
export const MAX_ANUNCIOS_ABERTOS = 20;

export const MAX_FOTOS_POR_ANUNCIO = 6;

/** Confirmação da compra: lembrete ao comprador, fim do prazo (não conta no perfil) e limite para ainda confirmar. */
export const DIAS_LEMBRETE_COMPRA = 3;
export const DIAS_PRAZO_COMPRA = 7;
export const DIAS_LIMITE_CONFIRMACAO = 30;

/** Por que o comprador disse que não comprou (vai para o rastro do admin). */
export const MOTIVOS_RECUSA_COMPRA = ['NAO_NEGOCIEI', 'DESISTIMOS', 'NAO_RECEBI'] as const;
export type MotivoRecusaCompra = (typeof MOTIVOS_RECUSA_COMPRA)[number];

/** Teto de anúncios lidos por consulta da vitrine (filtros de cor/busca rodam em memória). */
export const LIMITE_VITRINE = 500;

/** Hosts aceitos no link "Preço do deck lacrado". */
export const HOSTS_LIGAMAGIC = ['ligamagic.com.br', 'www.ligamagic.com.br'];

export const MAX_LINK = 600;

/** Ordem canônica das cores (WUBRG) para montar a identidade do deck. */
export const ORDEM_CORES = ['W', 'U', 'B', 'R', 'G'];
