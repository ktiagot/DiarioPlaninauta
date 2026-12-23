import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AnuncioCondicao, AnuncioStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { DETALHES_BAZAR } from '../bazar.constants';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Aceita "A,B" (query string) ou array. */
const lista = ({ value }: { value: unknown }) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.length) return value.split(',').map((v) => v.trim()).filter(Boolean);
  return undefined;
};

const bool = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1' ? true : value === false || value === 'false' || value === '0' ? false : value;

export class CreateAnuncioDto {
  @ApiProperty()
  @IsString()
  @MaxLength(64)
  preconId!: string;

  @ApiPropertyOptional({ description: 'Comandante principal (deve pertencer ao precon).' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  comandantePrincipalId?: string;

  @ApiProperty({ description: 'Preço em centavos.', example: 35000 })
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  preco!: number;

  @ApiProperty({ enum: AnuncioCondicao })
  @IsEnum(AnuncioCondicao)
  condicao!: AnuncioCondicao;

  @ApiPropertyOptional({ enum: DETALHES_BAZAR, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(DETALHES_BAZAR.length)
  @IsIn(DETALHES_BAZAR, { each: true })
  detalhes?: string[];

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Transform(trim)
  descricao?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Transform(trim)
  cidade?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  @Transform(trim)
  estado?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  contatoWhatsapp?: boolean;
}

export class UpdateAnuncioDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  comandantePrincipalId?: string;

  @ApiPropertyOptional({ description: 'Preço em centavos.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  preco?: number;

  @ApiPropertyOptional({ enum: AnuncioCondicao })
  @IsOptional()
  @IsEnum(AnuncioCondicao)
  condicao?: AnuncioCondicao;

  @ApiPropertyOptional({ enum: DETALHES_BAZAR, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(DETALHES_BAZAR, { each: true })
  detalhes?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Transform(trim)
  descricao?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Transform(trim)
  cidade?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  @Transform(trim)
  estado?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  contatoWhatsapp?: boolean;
}

export class ListarAnunciosQuery {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Transform(trim)
  q?: string;

  @ApiPropertyOptional({ description: 'Cores que o deck deve conter, ex.: "WU".' })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  cores?: string;

  @ApiPropertyOptional({ description: 'Detalhes separados por vírgula (o anúncio precisa ter todos).' })
  @IsOptional()
  @Transform(lista)
  @IsArray()
  @IsIn(DETALHES_BAZAR, { each: true })
  detalhes?: string[];

  @ApiPropertyOptional({ description: 'Condições separadas por vírgula.' })
  @IsOptional()
  @Transform(lista)
  @IsArray()
  @IsEnum(AnuncioCondicao, { each: true })
  condicao?: AnuncioCondicao[];

  @ApiPropertyOptional({ description: 'Centavos.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  precoMin?: number;

  @ApiPropertyOptional({ description: 'Centavos.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  precoMax?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  vendedorId?: string;

  @ApiPropertyOptional({ enum: ['recentes', 'menor', 'maior', 'nome'] })
  @IsOptional()
  @IsIn(['recentes', 'menor', 'maior', 'nome'])
  ordem?: 'recentes' | 'menor' | 'maior' | 'nome';

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(bool)
  @IsBoolean()
  incluirVendidos?: boolean;
}

export class AlterarStatusDto {
  @ApiProperty({ enum: ['pausar', 'reativar'] })
  @IsIn(['pausar', 'reativar'])
  acao!: 'pausar' | 'reativar';
}

export class MarcarVendidoDto {
  @ApiPropertyOptional({ description: 'Comprador (entre os interessados). Omitir se vendeu fora do portal.' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  compradorId?: string;
}

export class ResponderCompraDto {
  @ApiProperty()
  @IsBoolean()
  confirmar!: boolean;
}

export class OrdenarFotosDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  ids!: string[];
}

export class RemoverAnuncioDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  @Transform(trim)
  motivo!: string;
}

export class ListarAdminQuery {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Transform(trim)
  q?: string;

  @IsOptional()
  @IsEnum(AnuncioStatus)
  status?: AnuncioStatus;

  @ApiPropertyOptional({ description: 'Anúncios em que o usuário é vendedor, comprador ou interessado.' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  userId?: string;
}
