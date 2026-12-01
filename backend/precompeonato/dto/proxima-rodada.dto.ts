import { ApiProperty } from '@nestjs/swagger';
import { FaseRodada } from '@prisma/client';

export class ProximaRodadaDto {
  @ApiProperty({ example: 3, description: 'Número da rodada' })
  numero: number;

  @ApiProperty({ enum: FaseRodada })
  fase: FaseRodada;

  @ApiProperty({ example: 'Rodada 3', description: 'Rótulo para exibição (Rodada N, Repescagem, Final...)' })
  titulo: string;

  @ApiProperty({ example: '2026-09-05', description: 'Data da rodada (YYYY-MM-DD)' })
  dataRodada: string;

  @ApiProperty({ example: 2, description: 'Dias restantes até a rodada (0 = hoje)' })
  diasRestantes: number;
}
