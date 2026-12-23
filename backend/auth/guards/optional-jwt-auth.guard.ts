import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Lê o token JWT se ele vier, mas não barra a requisição sem token
 * (ou com token inválido): `req.user` fica `undefined` para visitantes.
 * Usado em rotas públicas que mostram mais dados para quem está logado.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser>(_err: unknown, user: TUser | false): TUser | undefined {
    return user || undefined;
  }
}
