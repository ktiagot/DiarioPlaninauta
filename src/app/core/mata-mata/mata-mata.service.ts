import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL } from '../config/api.config';
import { ChaveMataMata } from './mata-mata.models';

@Injectable({ providedIn: 'root' })
export class MataMataService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/precompeonato/atual/mata-mata`;

  getChave(): Observable<ChaveMataMata> {
    return this.http.get<ChaveMataMata>(this.base);
  }

  /** Admin: cria a próxima fase (repescagem + consolação, semifinais ou final). */
  avancar(dataRodada: string): Observable<ChaveMataMata> {
    return this.http.post<ChaveMataMata>(`${this.base}/avancar`, { dataRodada });
  }
}