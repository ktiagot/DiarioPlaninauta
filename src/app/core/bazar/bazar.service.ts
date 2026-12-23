import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL } from '../config/api.config';
import {
  AnuncioAdmin,
  AnuncioDetalhe,
  AnuncioPayload,
  AnuncioResumo,
  AnuncioStatus,
  DenunciaDetalhe,
  DenunciaMotivo,
  DenunciaStatus,
  FiltrosBazar,
  ListaDenuncias,
  MeusAnuncios,
  MotivoRecusaCompra,
  PaginaVendedor,
  RastroAnuncio,
} from './bazar.models';

@Injectable({ providedIn: 'root' })
export class BazarService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/bazar`;

  listar(f: FiltrosBazar = {}): Observable<AnuncioResumo[]> {
    let params = new HttpParams();
    if (f.q?.trim()) params = params.set('q', f.q.trim());
    if (f.cores) params = params.set('cores', f.cores);
    if (f.detalhes?.length) params = params.set('detalhes', f.detalhes.join(','));
    if (f.condicao?.length) params = params.set('condicao', f.condicao.join(','));
    if (f.precoMin != null) params = params.set('precoMin', f.precoMin);
    if (f.precoMax != null) params = params.set('precoMax', f.precoMax);
    if (f.vendedorId) params = params.set('vendedorId', f.vendedorId);
    if (f.ordem) params = params.set('ordem', f.ordem);
    if (f.incluirVendidos) params = params.set('incluirVendidos', 'true');
    return this.http.get<AnuncioResumo[]>(`${this.base}/anuncios`, { params });
  }

  detalhe(id: string): Observable<AnuncioDetalhe> {
    return this.http.get<AnuncioDetalhe>(`${this.base}/anuncios/${id}`);
  }

  vendedor(userId: string): Observable<PaginaVendedor> {
    return this.http.get<PaginaVendedor>(`${this.base}/vendedores/${userId}`);
  }

  meus(): Observable<MeusAnuncios> {
    return this.http.get<MeusAnuncios>(`${this.base}/meus`);
  }

  criar(payload: AnuncioPayload): Observable<AnuncioDetalhe> {
    return this.http.post<AnuncioDetalhe>(`${this.base}/anuncios`, payload);
  }

  atualizar(id: string, payload: AnuncioPayload): Observable<AnuncioDetalhe> {
    return this.http.patch<AnuncioDetalhe>(`${this.base}/anuncios/${id}`, payload);
  }

  enviarFotos(id: string, fotos: Blob[]): Observable<AnuncioDetalhe> {
    const form = new FormData();
    fotos.forEach((f, i) => form.append('fotos', f, `foto-${i}.webp`));
    return this.http.post<AnuncioDetalhe>(`${this.base}/anuncios/${id}/fotos`, form);
  }

  removerFoto(id: string, fotoId: string): Observable<AnuncioDetalhe> {
    return this.http.delete<AnuncioDetalhe>(`${this.base}/anuncios/${id}/fotos/${fotoId}`);
  }

  ordenarFotos(id: string, ids: string[]): Observable<AnuncioDetalhe> {
    return this.http.patch<AnuncioDetalhe>(`${this.base}/anuncios/${id}/fotos/ordem`, { ids });
  }

  alterarStatus(id: string, acao: 'pausar' | 'reativar'): Observable<AnuncioDetalhe> {
    return this.http.post<AnuncioDetalhe>(`${this.base}/anuncios/${id}/status`, { acao });
  }

  interesse(id: string): Observable<{ whatsappUrl: string | null; jaRegistrado: boolean }> {
    return this.http.post<{ whatsappUrl: string | null; jaRegistrado: boolean }>(
      `${this.base}/anuncios/${id}/interesse`,
      {},
    );
  }

  marcarVendido(id: string, compradorId?: string): Observable<AnuncioDetalhe> {
    return this.http.post<AnuncioDetalhe>(`${this.base}/anuncios/${id}/vendido`, compradorId ? { compradorId } : {});
  }

  responderCompra(id: string, confirmar: boolean, motivo?: MotivoRecusaCompra): Observable<AnuncioDetalhe> {
    return this.http.post<AnuncioDetalhe>(`${this.base}/anuncios/${id}/compra`, motivo ? { confirmar, motivo } : { confirmar });
  }

  /** Vendedor desfaz a venda que o comprador ainda não confirmou. */
  cancelarVenda(id: string): Observable<AnuncioDetalhe> {
    return this.http.post<AnuncioDetalhe>(`${this.base}/anuncios/${id}/vendido/cancelar`, {});
  }

  denunciar(id: string, motivo: DenunciaMotivo, comentario?: string): Observable<{ motivo: DenunciaMotivo; createdAt: string }> {
    const texto = comentario?.trim();
    return this.http.post<{ motivo: DenunciaMotivo; createdAt: string }>(`${this.base}/anuncios/${id}/denuncia`, {
      motivo,
      ...(texto ? { comentario: texto } : {}),
    });
  }

  // ── admin ──
  denunciasAdmin(f: { status?: DenunciaStatus | ''; motivo?: DenunciaMotivo | '' } = {}): Observable<ListaDenuncias> {
    let params = new HttpParams();
    if (f.status) params = params.set('status', f.status);
    if (f.motivo) params = params.set('motivo', f.motivo);
    return this.http.get<ListaDenuncias>(`${this.base}/admin/denuncias`, { params });
  }

  denunciaAdmin(id: string): Observable<DenunciaDetalhe> {
    return this.http.get<DenunciaDetalhe>(`${this.base}/admin/denuncias/${id}`);
  }

  analisarDenuncia(
    id: string,
    body: { decisao: 'PROCEDENTE' | 'IMPROCEDENTE'; resolucao: string; removerAnuncio?: boolean },
  ): Observable<{ ok: boolean; encerradas: number; anuncioRemovido: boolean }> {
    return this.http.post<{ ok: boolean; encerradas: number; anuncioRemovido: boolean }>(
      `${this.base}/admin/denuncias/${id}/analisar`,
      body,
    );
  }

  listarAdmin(
    f: { q?: string; status?: AnuncioStatus | ''; userId?: string; confirmacao?: 'AGUARDANDO' | 'NAO_CONFIRMADA' } = {},
  ): Observable<AnuncioAdmin[]> {
    let params = new HttpParams();
    if (f.q?.trim()) params = params.set('q', f.q.trim());
    if (f.status) params = params.set('status', f.status);
    if (f.confirmacao) params = params.set('confirmacao', f.confirmacao);
    if (f.userId) params = params.set('userId', f.userId);
    return this.http.get<AnuncioAdmin[]>(`${this.base}/admin/anuncios`, { params });
  }

  rastroAdmin(id: string): Observable<RastroAnuncio> {
    return this.http.get<RastroAnuncio>(`${this.base}/admin/anuncios/${id}/eventos`);
  }

  removerAdmin(id: string, motivo: string): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>(`${this.base}/admin/anuncios/${id}/remover`, { motivo });
  }
}
