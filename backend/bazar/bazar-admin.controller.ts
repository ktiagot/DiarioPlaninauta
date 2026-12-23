import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { BazarService } from './bazar.service';
import { ListarAdminQuery, RemoverAnuncioDto } from './dto/bazar.dto';

/** Rastro completo entre anúncios e usuários, só para a organização. */
@ApiTags('Bazar (admin)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('bazar/admin')
export class BazarAdminController {
  constructor(private readonly bazar: BazarService) {}

  @Get('anuncios')
  @ApiOperation({ summary: 'Todos os anúncios, de qualquer status.' })
  listar(@Query() query: ListarAdminQuery) {
    return this.bazar.listarAdmin(query.q, query.status, query.userId);
  }

  @Get('anuncios/:id/eventos')
  @ApiOperation({ summary: 'Linha do tempo, interessados e fotos de um anúncio.' })
  eventos(@Param('id', ParseUUIDPipe) id: string) {
    return this.bazar.eventosAdmin(id);
  }

  @Get('usuarios/:id')
  @ApiOperation({ summary: 'Anúncios, compras e interesses de um usuário.' })
  usuario(@Param('id') id: string) {
    return this.bazar.usuarioAdmin(id);
  }

  @Post('anuncios/:id/remover')
  @ApiOperation({ summary: 'Remove um anúncio com motivo (notifica o vendedor).' })
  remover(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RemoverAnuncioDto, @Request() req: { user: AuthUser }) {
    return this.bazar.removerAdmin(id, dto.motivo, req.user);
  }
}
