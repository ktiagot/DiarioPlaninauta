import { IsNotEmpty, IsString, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateMesaLinkDto {
  @ApiProperty({ example: 'spelltable.wizards.com/game/abc123' })
  @IsString({ message: 'Cole o link da partida.' })
  @IsNotEmpty({ message: 'Cole o link da partida.' })
  @IsUrl({ require_protocol: false }, { message: 'Link inválido. Cole o endereço completo da partida.' })
  linkPartida: string;
}
