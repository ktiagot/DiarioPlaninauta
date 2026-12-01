import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FaseRodada } from '@prisma/client';
import { IsDateString } from 'class-validator';

export class AvancarMataMataDto {
  @ApiProperty({ example: '2026-12-03', description: 'Data da fase a ser criada (YYYY-MM-DD)' })
  @IsDateString()
  dataRodada: string;
}

export class VagaChaveDto {
  @ApiProperty({ example: '11º', description: 'Origem da vaga (posição ou vencedor de mesa)' })
  rotulo: string;

  @ApiPropertyOptional({ nullable: true })
  inscricaoId: string | null;

  @ApiPropertyOptional({ nullable: true })
  nome: string | null;

  @ApiPropertyOptional({ nullable: true })
  nick: string | null;

  @ApiPropertyOptional({ nullable: true })
  comandante: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Posição na classificação suíça' })
  posicaoClassificacao: number | null;

  @ApiProperty()
  cabecaChave: boolean;

  @ApiPropertyOptional({ nullable: true })
  posicaoFinal: number | null;

  @ApiProperty()
  vencedor: boolean;
}

export class MesaChaveDto {
  @ApiProperty()
  numeroMesa: number;

  @ApiPropertyOptional({ nullable: true })
  mesaId: string | null;

  @ApiProperty({ description: 'Resultado validado' })
  validada: boolean;

  @ApiProperty({ type: [VagaChaveDto] })
  vagas: VagaChaveDto[];
}

export class FaseChaveDto {
  @ApiProperty({ enum: FaseRodada })
  fase: FaseRodada;

  @ApiProperty({ example: 'Repescagem' })
  titulo: string;

  @ApiProperty({ description: 'True quando a fase ainda não foi criada (chave prevista pela classificação)' })
  prevista: boolean;

  @ApiPropertyOptional({ nullable: true })
  rodadaId: string | null;

  @ApiPropertyOptional({ nullable: true })
  dataRodada: string | null;

  @ApiProperty()
  finalizada: boolean;

  @ApiProperty({ type: [MesaChaveDto] })
  mesas: MesaChaveDto[];
}

export class ChaveMataMataDto {
  @ApiProperty({ description: 'True quando as rodadas suíças terminaram (ou o mata-mata já existe)' })
  disponivel: boolean;

  @ApiProperty()
  rodadasSuicasFinalizadas: number;

  @ApiProperty()
  totalRodadasSuicas: number;

  @ApiPropertyOptional({
    nullable: true,
    enum: ['REPESCAGEM', 'SEMIFINAL', 'FINAL'],
    description: 'Próxima fase que o admin pode criar',
  })
  proximaFase: 'REPESCAGEM' | 'SEMIFINAL' | 'FINAL' | null;

  @ApiPropertyOptional({ nullable: true, description: 'Por que a próxima fase ainda não pode ser criada' })
  bloqueio: string | null;

  @ApiProperty({ type: [FaseChaveDto] })
  fases: FaseChaveDto[];
}