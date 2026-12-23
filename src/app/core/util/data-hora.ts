import { HttpErrorResponse } from '@angular/common/http';

const TZ = 'America/Sao_Paulo';

/** Ex.: "terça-feira, 04/08 às 20:00". */
export function formatarDataHora(iso: string): string {
  const d = new Date(iso);
  const dia = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    timeZone: TZ,
  }).format(d);
  const hora = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TZ,
  }).format(d);
  return `${dia} às ${hora}`;
}

/** Valor de `<input type="datetime-local">` (horário de Brasília) -> ISO com offset. */
export function inputLocalParaIso(valor: string): string {
  return `${valor}:00-03:00`;
}

/** ISO -> valor de `<input type="datetime-local">` em horário de Brasília. */
export function isoParaInputLocal(iso: string): string {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TZ,
  }).format(new Date(iso));
  return parts.replace(' ', 'T');
}

export const MSG_SEM_CONEXAO =
  'Não foi possível falar com o servidor. Verifique sua internet e tente de novo.';
export const MSG_ERRO_SERVIDOR = 'O servidor teve um problema. Tente de novo em instantes.';

/** Texto técnico do navegador/Angular (inglês), que não deve chegar ao usuário. */
function textoTecnico(m: string): boolean {
  return /failed to fetch|networkerror|load failed|http failure|unknown error|^\[object/i.test(m);
}

export function mensagemErro(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    // status 0: a requisição nem chegou (servidor fora do ar, rede caiu, CORS).
    if (err.status === 0) return MSG_SEM_CONEXAO;
    const m = err.error?.message;
    if (typeof m === 'string' && m && !textoTecnico(m)) return m;
    if (Array.isArray(m) && typeof m[0] === 'string' && !textoTecnico(m[0])) return m[0];
    if (err.status >= 500) return MSG_ERRO_SERVIDOR;
  }
  return fallback;
}

/** Ex.: "quinta-feira, 12/11" (sem horário). */
export function formatarData(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    timeZone: TZ,
  }).format(new Date(iso));
}

/** Valor de `<input type="date">` -> ISO ao meio-dia de Brasília. */
export function inputDataParaIso(valor: string): string {
  return `${valor}T12:00:00-03:00`;
}

/** ISO -> valor de `<input type="date">` em Brasília (yyyy-MM-dd). */
export function isoParaInputData(iso: string): string {
  return new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: TZ,
  }).format(new Date(iso));
}
