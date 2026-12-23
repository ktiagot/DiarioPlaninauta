import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { AuthUser } from '../auth/strategies/jwt.strategy';
import { ArquivoUpload } from './bazar-fotos.storage';
import { MAX_FOTOS_POR_ANUNCIO } from './bazar.constants';
import { BazarDenunciasService } from './bazar-denuncias.service';
import { BazarService } from './bazar.service';
import {
  AlterarStatusDto,
  CreateAnuncioDto,
  DenunciarAnuncioDto,
  ListarAnunciosQuery,
  MarcarVendidoDto,
  OrdenarFotosDto,
  ResponderCompraDto,
  UpdateAnuncioDto,
} from './dto/bazar.dto';

type Req = { user: AuthUser };
type ReqOpcional = { user?: AuthUser };

@ApiTags('Feira do Rolo')
@Controller('bazar')
export class BazarController {
  constructor(
    private readonly bazar: BazarService,
    private readonly denuncias: BazarDenunciasService,
  ) {}

  @Get('anuncios')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Vitrine pública. Dados do vendedor só para usuário logado.' })
  listar(@Query() query: ListarAnunciosQuery, @Request() req: ReqOpcional) {
    return this.bazar.listar(query, req.user);
  }

  @Get('anuncios/:id')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Detalhe público. Vendedor e contato só para usuário logado.' })
  detalhe(@Param('id', ParseUUIDPipe) id: string, @Request() req: ReqOpcional) {
    return this.bazar.detalhe(id, req.user);
  }

  @Get('vendedores/:userId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  vendedor(@Param('userId') userId: string) {
    return this.bazar.vendedor(userId);
  }

  @Get('meus')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  meus(@Request() req: Req) {
    return this.bazar.meus(req.user.id);
  }

  @Post('anuncios')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  criar(@Body() dto: CreateAnuncioDto, @Request() req: Req) {
    return this.bazar.criar(dto, req.user);
  }

  @Patch('anuncios/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  atualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAnuncioDto, @Request() req: Req) {
    return this.bazar.atualizar(id, dto, req.user);
  }

  @Post('anuncios/:id/fotos')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('fotos', MAX_FOTOS_POR_ANUNCIO, { limits: { fileSize: 2 * 1024 * 1024 } }))
  adicionarFotos(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() fotos: ArquivoUpload[],
    @Request() req: Req,
  ) {
    return this.bazar.adicionarFotos(id, fotos, req.user);
  }

  @Delete('anuncios/:id/fotos/:fotoId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  removerFoto(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('fotoId', ParseUUIDPipe) fotoId: string,
    @Request() req: Req,
  ) {
    return this.bazar.removerFoto(id, fotoId, req.user);
  }

  @Patch('anuncios/:id/fotos/ordem')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  ordenarFotos(@Param('id', ParseUUIDPipe) id: string, @Body() dto: OrdenarFotosDto, @Request() req: Req) {
    return this.bazar.ordenarFotos(id, dto.ids, req.user);
  }

  @Post('anuncios/:id/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  alterarStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AlterarStatusDto, @Request() req: Req) {
    return this.bazar.alterarStatus(id, dto.acao, req.user);
  }

  @Post('anuncios/:id/interesse')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  interesse(@Param('id', ParseUUIDPipe) id: string, @Request() req: Req) {
    return this.bazar.registrarInteresse(id, req.user);
  }

  @Post('anuncios/:id/vendido')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  vendido(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MarcarVendidoDto, @Request() req: Req) {
    return this.bazar.marcarVendido(id, dto, req.user);
  }

  @Post('anuncios/:id/compra')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  compra(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResponderCompraDto, @Request() req: Req) {
    return this.bazar.responderCompra(id, dto.confirmar, req.user, dto.motivo);
  }

  @Post('anuncios/:id/vendido/cancelar')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  cancelarVenda(@Param('id', ParseUUIDPipe) id: string, @Request() req: Req) {
    return this.bazar.cancelarVenda(id, req.user);
  }

  @Post('anuncios/:id/denuncia')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Denuncia um anúncio (uma vez por usuário; avisa a organização).' })
  denunciar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DenunciarAnuncioDto, @Request() req: Req) {
    return this.denuncias.denunciar(id, dto, req.user);
  }
}
