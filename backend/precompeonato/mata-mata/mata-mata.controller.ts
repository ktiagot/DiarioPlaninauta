import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../../auth/guards/admin.guard';
import { AvancarMataMataDto, ChaveMataMataDto } from '../dto/mata-mata.dto';
import { MataMataService } from './mata-mata.service';

@ApiTags('Precompeonato — Mata-mata')
@Controller('precompeonato/atual/mata-mata')
export class MataMataController {
  constructor(private readonly service: MataMataService) {}

  @Get()
  @ApiOperation({
    summary: 'Chave do mata-mata do campeonato atual',
    description: 'Fases criadas com resultados; fases futuras aparecem como previstas pela classificação.',
  })
  @ApiOkResponse({ type: ChaveMataMataDto })
  @ApiNotFoundResponse()
  getChave(): Promise<ChaveMataMataDto> {
    return this.service.getChave();
  }

  @Post('avancar')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Criar a próxima fase do mata-mata (admin)',
    description: 'Repescagem + consolação → semifinais → final, conforme o estado da chave.',
  })
  @ApiOkResponse({ type: ChaveMataMataDto })
  @ApiConflictResponse()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  avancar(@Body() dto: AvancarMataMataDto): Promise<ChaveMataMataDto> {
    return this.service.avancar(dto);
  }
}