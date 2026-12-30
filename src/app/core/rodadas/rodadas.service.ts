import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';

import { Injectable, inject } from '@angular/core';

import { Observable, map, of, throwError } from 'rxjs';

import { catchError } from 'rxjs/operators';



import { API_URL } from '../config/api.config';
import { mensagemDeErro } from '../util/mensagem-erro';

import { SessionService } from '../auth/session.service';

import { mapRodadaAtual } from './rodadas.mapper';

import {

  ConfirmarPosicoesPayload,

  ProximaRodada,

  Rodada,
  RodadaResumo,

  RodadaAtualApi,

  SalvarLinkPayload,

} from './rodadas.models';



@Injectable({ providedIn: 'root' })

export class RodadasService {

  private readonly http = inject(HttpClient);

  private readonly session = inject(SessionService);



  getRodadaAtual(): Observable<Rodada | null> {

    return this.http.get<RodadaAtualApi | null>(`${API_URL}/precompeonato/atual/rodada`).pipe(

      map((rodada) => (rodada ? mapRodadaAtual(rodada) : null)),

      catchError((err: HttpErrorResponse) =>

        // Sem campeonato publicado (404) não é erro: só não há rodada ainda.
        err.status === 404 ? of(null) :

        throwError(() => new Error('Não foi possível carregar as mesas da rodada.')),

      ),

    );

  }



  /** Rodadas já sorteadas do campeonato atual (para as abas de histórico). */
  listarRodadasResumo(): Observable<RodadaResumo[]> {
    return this.http
      .get<RodadaResumo[]>(`${API_URL}/precompeonato/atual/rodadas-resumo`)
      .pipe(catchError(() => of([] as RodadaResumo[])));
  }

  /** Uma rodada específica (por número) do campeonato atual. */
  getRodadaPorNumero(numero: number): Observable<Rodada | null> {
    return this.http
      .get<RodadaAtualApi | null>(`${API_URL}/precompeonato/atual/rodada`, {
        params: { numero: String(numero) },
      })
      .pipe(
        map((rodada) => (rodada ? mapRodadaAtual(rodada) : null)),
        catchError(() => throwError(() => new Error('Não foi possível carregar essa rodada.'))),
      );
  }

  getProximaRodada(): Observable<ProximaRodada | null> {

    return this.http

      .get<ProximaRodada | null>(`${API_URL}/precompeonato/atual/proxima-rodada`)

      .pipe(catchError(() => throwError(() => new Error('Não foi possível carregar a próxima rodada.'))));

  }



  salvarLinkMesa(mesaId: string, payload: SalvarLinkPayload): Observable<void> {

    return this.http

      // Mesa de torneio (MesaTorneio): o endpoint `/mesas/:id/link` é das mesas casuais.
      .put<void>(`${API_URL}/precompeonato/mesas/${mesaId}/link`, payload, { headers: this.authHeaders() })

      .pipe(

        catchError((err: HttpErrorResponse) =>

          throwError(() => new Error(
            err.status === 400
              ? 'Link inválido. Cole o endereço completo da partida.'
              : mensagemDeErro(err, 'Não foi possível salvar o link da partida.'),
          )),

        ),

      );

  }



  confirmarPosicoes(mesaId: string, payload: ConfirmarPosicoesPayload): Observable<Rodada> {

    return this.http

      .post<RodadaAtualApi>(`${API_URL}/precompeonato/mesas/${mesaId}/resultado`, payload, {

        headers: this.authHeaders(),

      })

      .pipe(

        map((rodada) => mapRodadaAtual(rodada)),

        catchError((err) => throwError(() => new Error(mensagemDeErro(err, 'Não foi possível confirmar as posições.')))),

      );

  }



  finalizarRodada(rodadaId: string): Observable<Rodada> {

    return this.http

      .post<RodadaAtualApi>(

        `${API_URL}/precompeonato/rodadas/${rodadaId}/finalizar`,

        {},

        { headers: this.authHeaders() },

      )

      .pipe(

        map((rodada) => mapRodadaAtual(rodada)),

        catchError((err) => throwError(() => new Error(mensagemDeErro(err, 'Não foi possível finalizar a rodada.')))),

      );

  }



  normalizeLink(link: string): string {

    const trimmed = link.trim();

    if (!trimmed) return '';

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {

      return trimmed;

    }

    return `https://${trimmed}`;

  }



  private authHeaders(): HttpHeaders {

    const auth = this.session.authHeaders();

    return new HttpHeaders(auth);

  }

}


