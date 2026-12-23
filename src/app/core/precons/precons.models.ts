export interface PreconListItem {
  id: string;
  nome: string;
  setNome: string;
  ano: number;
  /** Nomes dos comandantes, na ordem do deck (vem na busca do catálogo). */
  comandantes?: string[];
}

export interface PreconComandante {
  id: string;
  comandante: string;
  ordem: number;
  colorIdentity: string;
  isPartner: boolean;
  isPrincipal: boolean;
}

export interface PreconAdmin extends Omit<PreconListItem, 'comandantes'> {
  banido: boolean;
  isPartnerDeck: boolean;
  deckUrl: string | null;
  comandantes: PreconComandante[];
}

export interface CreatePreconPayload {
  nome: string;
  setNome: string;
  ano: number;
  comandantes: string[];
}

export interface UpdatePreconPayload {
  nome?: string;
  setNome?: string;
  ano?: number;
  banido?: boolean;
  comandantes?: string[];
}

export interface PreconSyncResult {
  criados: number;
  atualizados: number;
  total: number;
  falhas: number;
}
