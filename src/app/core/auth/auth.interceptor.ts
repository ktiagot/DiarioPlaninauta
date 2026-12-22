import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';

import { MSG_SEM_CONEXAO } from '../util/data-hora';
import { SessionService } from './session.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const snackBar = inject(MatSnackBar);
  const token = session.getToken();

  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      // Token expirado/inválido: encerra a sessão local e manda para o login.
      // Rotas /auth/* podem devolver 401 por credenciais erradas, então ficam de fora.
      if (
        token &&
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        !req.url.includes('/auth/')
      ) {
        session.clear();
        snackBar.open('Sua sessão expirou. Entre novamente.', 'OK', { duration: 6000 });
        void router.navigate(['/login']);
      }
      // Sem resposta do servidor (status 0): troca o texto técnico do navegador
      // ("Failed to fetch") por uma mensagem em português, para todas as telas.
      if (err instanceof HttpErrorResponse && err.status === 0) {
        const semConexao = new HttpErrorResponse({
          error: { message: MSG_SEM_CONEXAO },
          headers: err.headers,
          status: 0,
          statusText: err.statusText,
          url: err.url ?? undefined,
        });
        Object.defineProperty(semConexao, 'message', { value: MSG_SEM_CONEXAO });
        return throwError(() => semConexao);
      }
      return throwError(() => err);
    }),
  );
};
