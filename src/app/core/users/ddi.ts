/** Códigos de país para o telefone (DDI). Brasil primeiro: é o padrão de todos os usuários. */
export interface OpcaoDdi {
  codigo: string;
  pais: string;
}

export const DDI_PADRAO = '55';

export const OPCOES_DDI: readonly OpcaoDdi[] = [
  { codigo: '55', pais: 'Brasil' },
  { codigo: '351', pais: 'Portugal' },
  { codigo: '1', pais: 'EUA / Canadá' },
  { codigo: '54', pais: 'Argentina' },
  { codigo: '598', pais: 'Uruguai' },
  { codigo: '595', pais: 'Paraguai' },
  { codigo: '56', pais: 'Chile' },
  { codigo: '591', pais: 'Bolívia' },
  { codigo: '51', pais: 'Peru' },
  { codigo: '57', pais: 'Colômbia' },
  { codigo: '52', pais: 'México' },
  { codigo: '34', pais: 'Espanha' },
  { codigo: '44', pais: 'Reino Unido' },
  { codigo: '49', pais: 'Alemanha' },
  { codigo: '39', pais: 'Itália' },
  { codigo: '33', pais: 'França' },
  { codigo: '81', pais: 'Japão' },
];
