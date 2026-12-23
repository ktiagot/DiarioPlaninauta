-- CreateEnum
CREATE TYPE "DenunciaMotivo" AS ENUM ('JA_VENDIDO', 'INFORMACAO_ERRADA', 'GOLPE', 'OFENSIVO');

-- CreateEnum
CREATE TYPE "DenunciaStatus" AS ENUM ('ABERTA', 'PROCEDENTE', 'IMPROCEDENTE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AnuncioEventoTipo" ADD VALUE 'DENUNCIADO';
ALTER TYPE "AnuncioEventoTipo" ADD VALUE 'DENUNCIA_ANALISADA';

-- AlterTable
ALTER TABLE "anuncios_bazar" ADD COLUMN     "linkLigaMagic" TEXT,
ADD COLUMN     "linkListaCartas" TEXT;

-- CreateTable
CREATE TABLE "anuncio_denuncias" (
    "id" TEXT NOT NULL,
    "anuncioId" TEXT NOT NULL,
    "denuncianteId" TEXT NOT NULL,
    "motivo" "DenunciaMotivo" NOT NULL,
    "comentario" TEXT,
    "status" "DenunciaStatus" NOT NULL DEFAULT 'ABERTA',
    "analisadaPorId" TEXT,
    "analisadaEm" TIMESTAMP(3),
    "resolucao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "anuncio_denuncias_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "anuncio_denuncias_status_createdAt_idx" ON "anuncio_denuncias"("status", "createdAt");

-- CreateIndex
CREATE INDEX "anuncio_denuncias_denuncianteId_idx" ON "anuncio_denuncias"("denuncianteId");

-- CreateIndex
CREATE UNIQUE INDEX "anuncio_denuncias_anuncioId_denuncianteId_key" ON "anuncio_denuncias"("anuncioId", "denuncianteId");

-- AddForeignKey
ALTER TABLE "anuncio_denuncias" ADD CONSTRAINT "anuncio_denuncias_anuncioId_fkey" FOREIGN KEY ("anuncioId") REFERENCES "anuncios_bazar"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncio_denuncias" ADD CONSTRAINT "anuncio_denuncias_denuncianteId_fkey" FOREIGN KEY ("denuncianteId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncio_denuncias" ADD CONSTRAINT "anuncio_denuncias_analisadaPorId_fkey" FOREIGN KEY ("analisadaPorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
