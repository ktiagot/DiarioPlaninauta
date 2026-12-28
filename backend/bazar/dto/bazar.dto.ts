import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AnuncioCondicao, AnuncioStatus, AnuncioTipo, DenunciaMotivo, DenunciaStatus } from '@prisma/client';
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
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import { DETALHES_BAZAR, HOSTS_LIGAMAGIC, MAX_LINK, MOTIVOS_RECUSA_COMPRA, MotivoRecusaCompra } from '../bazar.constants';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Aceita "A,B" (query string) ou array. */
const lista = ({ value }: { value: unknown }) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.length) return value.split(',').map((v) => v.trim()).filter(Boolean);
  return undefined;
};

/** Link opcional: "" vira null (limpa o campo na edição). */
const link = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const v = value.trim();
  return v === '' ? null : v;
};

const URL_HTTPS = { protocols: ['https'], require_protocol: true, require_tld: true };

/** Campos de link comuns a criar e editar. */
class LinksAnuncio {
  @ApiPropertyOptional({ description: 'Página do deck lacrado na LigaMagic (https://www.ligamagic.com.br/...).', nullable: true })
  @IsOptional()
  @Transform(link)
  @ValidateIf((_, v) => v !== null)
  @IsUrl({ ...URL_HTTPS, host_whitelist: HOSTS_LIGAMAGIC }, { message: 'O link do deck lacrado precisa ser uma página da LigaMagic (https://www.ligamagic.com.br/...).' })
  @MaxLength(MAX_LINK)
  linkLigaMagic?: string | null;

  @ApiPropertyOptional({ description: 'Lista de cartas com preço (link https).', nullable: true })
  @IsOptional()
  @Transform(link)
  @ValidateIf((_, v) => v !== null)
  @IsUrl(URL_HTTPS, { message: 'O link da lista de cartas precisa começar com https://.' })
  @MaxLength(MAX_LINK)
  linkListaCartas?: string | null;
}

const bool = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1' ? true : value === false || value === 'false' || value === '0' ? false : value;

const ehPrecon = (o: CreateAnuncioDto) => (o.tipo ?? AnuncioTipo.PRECON) === AnuncioTipo.PRECON;

export class CreateAnuncioDto extends LinksAnuncio {
  @ApiPropertyOptional({ enum: AnuncioTipo, default: AnuncioTipo.PRECON })
  @IsOptional()
  @IsEnum(AnuncioTipo)
  tipo?: AnuncioTipo;

  @ApiPropertyOptional({ description: 'Obrigatório no tipo PRECON.' })
  @ValidateIf(ehPrecon)
  @IsString()
  @MaxLength(64)
  preconId?: string;

  @ApiPropertyOptional({ description: 'MONTADO: comandante. CARTA: a carta. Nome exato do Scryfall.' })
  @ValidateIf((o) => !ehPrecon(o))
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Escolha a carta.' })
  @MaxLength(200)
  cartaNome?: string;

  @ApiPropertyOptional({ description: 'Identidade de cor da carta, em ordem WUBRG ("" = incolor).', example: 'WUBG' })
  @IsOptional()
  @Matches(/^W?U?B?R?G?$/, { message: 'Cores inválidas.' })
  cartaCores?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, description: 'Obrigatório no tipo MONTADO.' })
  @ValidateIf((o) => o.tipo === AnuncioTipo.MONTADO)
  @Type(() => Number)
  @IsInt({ message: 'Escolha o bracket do deck.' })
  @Min(1)
  @Max(5)
  bracket?: number;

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

export class UpdateAnuncioDto extends LinksAnuncio {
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

  @ApiPropertyOptional({ enum: MOTIVOS_RECUSA_COMPRA, description: 'Só na recusa; opcional.' })
  @IsOptional()
  @IsIn(MOTIVOS_RECUSA_COMPRA)
  motivo?: MotivoRecusaCompra;
}

export class ListarAdminConfirmacao {
  static readonly valores = ['AGUARDANDO', 'NAO_CONFIRMADA'] as const;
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

  @ApiPropertyOptional({ enum: ListarAdminConfirmacao.valores, description: 'Vendas aguardando o comprador ou com o prazo vencido.' })
  @IsOptional()
  @IsIn(ListarAdminConfirmacao.valores)
  confirmacao?: (typeof ListarAdminConfirmacao.valores)[number];

  @ApiPropertyOptional({ description: 'Anúncios em que o usuário é vendedor, comprador ou interessado.' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  userId?: string;
}

export class DenunciarAnuncioDto {
  @ApiProperty({ enum: DenunciaMotivo })
  @IsEnum(DenunciaMotivo)
  motivo!: DenunciaMotivo;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(trim)
  comentario?: string;
}

export class ListarDenunciasQuery {
  @ApiPropertyOptional({ enum: DenunciaStatus })
  @IsOptional()
  @IsEnum(DenunciaStatus)
  status?: DenunciaStatus;

  @ApiPropertyOptional({ enum: DenunciaMotivo })
  @IsOptional()
  @IsEnum(DenunciaMotivo)
  motivo?: DenunciaMotivo;
}

export class AnalisarDenunciaDto {
  @ApiProperty({ enum: [DenunciaStatus.PROCEDENTE, DenunciaStatus.IMPROCEDENTE] })
  @IsIn([DenunciaStatus.PROCEDENTE, DenunciaStatus.IMPROCEDENTE])
  decisao!: 'PROCEDENTE' | 'IMPROCEDENTE';

  @ApiProperty({ description: 'Anotação da análise (fica no rastro; vira o motivo se o anúncio for removido).' })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  @Transform(trim)
  resolucao!: string;

  @ApiPropertyOptional({ description: 'Só com PROCEDENTE: tira o anúncio do ar.' })
  @IsOptional()
  @IsBoolean()
  removerAnuncio?: boolean;
}
