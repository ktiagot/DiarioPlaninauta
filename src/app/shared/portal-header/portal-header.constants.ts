export const PORTAL_LOGO_MINIMAL_URL = '/assets/images/logo-minimalista-laranja.png';
export const APOIA_SE_URL = 'https://apoia.se/diarioplaninauta';
export const DISCORD_URL = 'https://discord.gg/vBhe86cvK';

export interface PortalNavItem {
  label: string;
  path?: string;
  href?: string;
  exact?: boolean;
  external?: boolean;
  /** Selo curto ao lado do rótulo (ex.: "Em breve"). */
  badge?: string;
  /** Submenu (dropdown). Itens do grupo não têm path próprio. */
  children?: PortalNavItem[];
}

/** Destino da barra inferior (mobile). */
export interface PortalTabItem {
  label: string;
  icon: string;
  path: string;
  exact?: boolean;
  /** Prefixos de rota que também marcam o destino como ativo. */
  match?: string[];
}

/**
 * Menu do jogador: o que é usado toda semana fica na barra; páginas ainda sem
 * conteúdo ficam dentro de grupos, sinalizadas com "Em breve".
 */
export const PORTAL_NAV_ITEMS: PortalNavItem[] = [
  { label: 'Precompeonato', path: '/precompeonato' },
  {
    label: 'Mesas',
    children: [
      { label: 'Mesões', path: '/mesoes' },
      { label: 'Mesão ao Vivo', path: '/mesao-live' },
    ],
  },
  {
    label: 'Comunidade',
    children: [
      { label: 'Apoiadores', path: '/comunidade' },
      { label: 'Feira do Rolo', path: '/feira-do-rolo' },
      { label: 'Estatísticas', path: '/estatisticas' },
      { label: 'Hall da Fama', path: '/hall-da-fama', badge: 'Em breve' },
    ],
  },
  { label: 'Análise de Deck', path: '/analises' },
  {
    label: 'Mais',
    children: [
      { label: 'Loja de Pontos', path: '/loja', badge: 'Em breve' },
      { label: 'Regras', path: '/regras' },
      { label: 'Parceiros', path: '/parceiros', badge: 'Em breve' },
      { label: 'Sugestões', path: '/sugestoes' },
    ],
  },
];

export const PORTAL_GUEST_NAV_ITEMS: PortalNavItem[] = [
  { label: 'Login', path: '/login', exact: true },
  { label: 'Cadastro', path: '/cadastro', exact: true },
  { label: 'Feira do Rolo', path: '/feira-do-rolo' },
  { label: 'Regras', path: '/regras' },
  { label: 'Sugestões', path: '/sugestoes' },
  { label: 'Apoia-se', href: APOIA_SE_URL, external: true },
];

/** Barra inferior do jogador logado. O último destino ("Mais") abre o menu completo. */
export const PORTAL_TAB_ITEMS: PortalTabItem[] = [
  { label: 'Início', icon: 'home', path: '/', exact: true },
  { label: 'Torneio', icon: 'emoji_events', path: '/precompeonato' },
  { label: 'Mesas', icon: 'table_restaurant', path: '/mesoes', match: ['/mesao-live'] },
  { label: 'Comunidade', icon: 'groups', path: '/comunidade', match: ['/estatisticas', '/hall-da-fama', '/feira-do-rolo'] },
];
