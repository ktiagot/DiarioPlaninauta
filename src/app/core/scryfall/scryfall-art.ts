/** Arte recortada (art_crop) de uma carta pelo nome exato, servida pelo Scryfall. */
export function artUrl(nomeCarta: string): string {
  return `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(nomeCarta)}&format=image&version=art_crop`;
}

/** Símbolo de mana oficial (SVG) do Scryfall. */
export function manaSymbolUrl(simbolo: string): string {
  return `https://svgs.scryfall.io/card-symbols/${simbolo}.svg`;
}

/** Cor de cada mana para degradês de identidade (dado, não decoração). */
export const COR_MANA: Record<string, string> = {
  W: '#f8f1d8',
  U: '#3d8fd6',
  B: '#8c7f8a',
  R: '#e2553d',
  G: '#2f9e63',
  C: '#b9b4ad',
};

/** Degradê linear com as cores do deck (incolor = cinza). */
export function degradeIdentidade(cores: string, angulo = 90): string {
  const lista = (cores || 'C').split('').map((c) => COR_MANA[c] ?? COR_MANA['C']);
  if (lista.length === 1) lista.push(lista[0]);
  return `linear-gradient(${angulo}deg, ${lista.join(', ')})`;
}
