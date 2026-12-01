import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FaseRodada } from '@prisma/client';

export class RodadaAtualJogadorDto {
  @ApiProperty()
  inscricaoId: string;

  @ApiProperty()
  nome: string;

  @ApiPropertyOptional()
  nickname?: string;

  @ApiPropertyOptional()
  comandante?: string;

  @ApiPropertyOptional()
  deckNome?: string;

  @ApiPropertyOptional({ nullable: true })
  deckUrl?: string | null;

  @ApiPropertyOptional({ example: 'Anãos', nullable: true })
  grupo?: string | null;

  @ApiPropertyOptional({ nullable: true })
  rankingCampeonato?: number | null;

  @ApiPropertyOptional({ nullable: true })
  posicaoFinal?: number | null;

  @ApiProperty()
  kills: number;

  @ApiProperty({ description: 'Mata-mata: cabeça de chave (começa jogando).' })
  cabecaChave: boolean;
}

export class RodadaAtualMesaDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  numeroMesa: number;

  @ApiProperty({
    description:
      'Derivado: true quando todos os jogadores têm posicaoFinal preenchida.',
  })
  finalizada: boolean;

  @ApiProperty({
    description: 'True quando o admin validou (ou lançou) o resultado.',
  })
  validada: boolean;

  @ApiPropertyOptional({ nullable: true })
  validadaEm?: string | null;

  @ApiPropertyOptional({ nullable: true })
  linkPartida?: string | null;

  @ApiProperty()
  empate: boolean;

  @ApiProperty({ type: [String] })
  empatadosInscricaoIds: string[];

  @ApiProperty({ type: [RodadaAtualJogadorDto] })
  jogadores: RodadaAtualJogadorDto[];
}

export class RodadaAtualDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  numero: number;

  @ApiProperty({ enum: FaseRodada })
  fase: FaseRodada;

  @ApiProperty({ example: 'Rodada 3' })
  titulo: string;

  @ApiProperty()
  dataRodada: string;

  @ApiProperty()
  ativa: boolean;

  @ApiProperty()
  finalizada: boolean;

  @ApiProperty()
  podeFinalizar: boolean;

  @ApiProperty({ type: [RodadaAtualMesaDto] })
  mesas: RodadaAtualMesaDto[];
}
