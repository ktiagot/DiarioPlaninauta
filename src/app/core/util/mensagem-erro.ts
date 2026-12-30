import { HttpErrorResponse } from '@angular/common/http';

/**
 * Texto de erro para mostrar ao jogador, sempre em português.
 * Usa a mensagem do backend só quando é uma frase única (as dos services são em PT-BR);
 * listas de validação e o `message` do HttpClient ("Http failure response…") viram o texto padrão.
 */
export function mensagemDeErro(err: unknown, padrao: string): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Sem conexão com o servidor. Confira sua internet e tente de novo.';
    const msg = err.error?.message;
    return typeof msg === 'string' && msg.trim() ? msg : padrao;
  }
  return padrao;
}
