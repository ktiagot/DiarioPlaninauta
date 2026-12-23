import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from '../config/api.config';
import {
  CreatePreconPayload,
  PreconAdmin,
  PreconComandante,
  PreconListItem,
  PreconSyncResult,
  UpdatePreconPayload,
} from './precons.models';

@Injectable({ providedIn: 'root' })
export class PreconsService {
  private readonly http = inject(HttpClient);

  /** `incluirBanidos`: o Bazar aceita decks banidos do Precompeonato; a inscrição não. */
  search(busca?: string, incluirBanidos = false): Observable<PreconListItem[]> {
    const params: Record<string, string> = {};
    if (busca?.trim()) params['busca'] = busca.trim();
    if (incluirBanidos) params['incluirBanidos'] = 'true';
    return this.http.get<PreconListItem[]>(`${API_URL}/precons`, { params });
  }

  listComandantes(preconId: string, incluirBanidos = false): Observable<PreconComandante[]> {
    const params: Record<string, string> = incluirBanidos ? { incluirBanidos: 'true' } : {};
    return this.http.get<PreconComandante[]>(`${API_URL}/precons/${preconId}/comandantes`, { params });
  }

  listAdmin(): Observable<PreconAdmin[]> {
    return this.http.get<PreconAdmin[]>(`${API_URL}/precons/admin`);
  }

  create(payload: CreatePreconPayload): Observable<PreconAdmin> {
    return this.http.post<PreconAdmin>(`${API_URL}/precons`, payload);
  }

  update(id: string, payload: UpdatePreconPayload): Observable<PreconAdmin> {
    return this.http.patch<PreconAdmin>(`${API_URL}/precons/${id}`, payload);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${API_URL}/precons/${id}`);
  }

  sync(): Observable<PreconSyncResult> {
    return this.http.post<PreconSyncResult>(`${API_URL}/precons/sync`, {});
  }
}
