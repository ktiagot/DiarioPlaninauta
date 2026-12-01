-- CreateEnum
CREATE TYPE "FaseRodada" AS ENUM ('SUICA', 'REPESCAGEM', 'CONSOLACAO', 'SEMIFINAL', 'FINAL');

-- AlterTable
ALTER TABLE "rodadas" ADD COLUMN "fase" "FaseRodada" NOT NULL DEFAULT 'SUICA';

-- AlterTable
ALTER TABLE "mesa_torneio_jogadores" ADD COLUMN "cabecaChave" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "rodadas_campeonatoId_fase_idx" ON "rodadas"("campeonatoId", "fase");