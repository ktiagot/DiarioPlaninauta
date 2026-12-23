import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of, catchError } from 'rxjs';

export interface ScryfallCard {
  name: string;
  color_identity?: string[];
  image_uris?: { art_crop?: string };
  card_faces?: Array<{ image_uris?: { art_crop?: string } }>;
}

export interface CartaScryfall {
  name: string;
  artCropUrl: string;
  /** Identidade de cor em ordem WUBRG ("" = incolor). */
  cores: string;
}

interface ScryfallSearchResponse {
  data: ScryfallCard[];
}

const SCRYFALL_URL = 'https://api.scryfall.com/cards/search';

@Injectable({ providedIn: 'root' })
export class ScryfallService {
  constructor(private readonly http: HttpClient) {}

  /**
   * Busca criaturas lendárias pelo nome.
   * Retorna até 8 resultados com art_crop.
   */
  buscarLendarias(termo: string): Observable<CartaScryfall[]> {
    return this.buscarCartas(termo, 'type:legendary', 'art');
  }

  /** Busca cartas pelo nome, com um filtro extra do Scryfall (ex.: "is:commander"). Uma por arte ou uma por carta. */
  buscarCartas(termo: string, filtro = '', unique: 'art' | 'cards' = 'cards'): Observable<CartaScryfall[]> {
    if (!termo || termo.length < 2) return of([]);

    const query = `${termo} ${filtro}`.trim();
    const params = { q: query, unique };

    return this.http.get<ScryfallSearchResponse>(SCRYFALL_URL, { params }).pipe(
      map((res) =>
        (res.data ?? [])
          .slice(0, 8)
          .map((card) => ({
            name: card.name,
            artCropUrl:
              card.image_uris?.art_crop ??
              card.card_faces?.[0]?.image_uris?.art_crop ??
              '',
            cores: ['W', 'U', 'B', 'R', 'G'].filter((c) => card.color_identity?.includes(c)).join(''),
          }))
          .filter((c) => !!c.artCropUrl),
      ),
      catchError(() => of([])),
    );
  }
}
