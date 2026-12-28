import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { BazarDenunciasService } from './bazar-denuncias.service';
import { BazarService } from './bazar.service';
import { AnalisarDenunciaDto, ListarAdminQuery, ListarDenunciasQuery, RemoverAnuncioDto } from './dto/bazar.dto';

/** Rastro completo entre anúncios e usuários, só para a organização. */
@ApiTags('Feira do Rolo (admin)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('bazar/admin')
export class BazarAdminController {
  constructor(
    private readonly bazar: BazarService,
    private readonly denuncias: BazarDenunciasService,
  ) {}

  @Get('anuncios')
  @ApiOperation({ summary: 'Todos os anúncios, de qualquer status.' })
  listar(@Query() query: ListarAdminQuery) {
    return this.bazar.listarAdmin(query.q, query.status, query.userId, query.confirmacao);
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

  @Get('denuncias')
  @ApiOperation({ summary: 'Denúncias (abertas primeiro) e contagem por situação.' })
  listarDenuncias(@Query() query: ListarDenunciasQuery) {
    return this.denuncias.listar(query);
  }

  @Get('denuncias/:id')
  @ApiOperation({ summary: 'Denúncia com o anúncio, quem denunciou e quem vende (contatos e histórico).' })
  denuncia(@Param('id', ParseUUIDPipe) id: string) {
    return this.denuncias.detalhe(id);
  }

  @Post('denuncias/:id/analisar')
  @ApiOperation({ summary: 'Procedente ou improcedente, com anotação; pode tirar o anúncio do ar.' })
  analisar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AnalisarDenunciaDto, @Request() req: { user: AuthUser }) {
    return this.denuncias.analisar(id, dto, req.user);
  }
}
