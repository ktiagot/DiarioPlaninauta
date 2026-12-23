-- NOTA: os DROP abaixo usam IF EXISTS porque esta migration foi gerada contra um banco local
-- com tabelas legadas (PascalCase) que nao existem na producao. Mesmo SQL aplicado na VPS em 23/12/2026.
/*
  Warnings:

  - You are about to drop the `Campeonato` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `CodigoVerificacao` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Favorito` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `HistoricoOponente` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `HistoricoPartida` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Inscricao` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `LojaProduto` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `LojaResgate` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Mesa` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MesaCasual` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MesaCasualJogador` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MesaJogador` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Ponto` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Precon` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PreconComandante` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Rodada` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Sessao` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "AnuncioStatus" AS ENUM ('ATIVO', 'PAUSADO', 'VENDIDO', 'REMOVIDO');

-- CreateEnum
CREATE TYPE "AnuncioCondicao" AS ENUM ('LACRADO', 'NOVO', 'SEMINOVO', 'USADO');

-- CreateEnum
CREATE TYPE "AnuncioEventoTipo" AS ENUM ('CRIADO', 'EDITADO', 'FOTO_ADICIONADA', 'FOTO_REMOVIDA', 'PAUSADO', 'REATIVADO', 'INTERESSE', 'VENDIDO', 'COMPRA_CONFIRMADA', 'COMPRA_RECUSADA', 'REMOVIDO_ADMIN');

-- DropForeignKey
ALTER TABLE IF EXISTS "Favorito" DROP CONSTRAINT IF EXISTS "Favorito_deUserId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Favorito" DROP CONSTRAINT IF EXISTS "Favorito_paraUserId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoOponente" DROP CONSTRAINT IF EXISTS "HistoricoOponente_campeonatoId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoOponente" DROP CONSTRAINT IF EXISTS "HistoricoOponente_jogador1Id_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoOponente" DROP CONSTRAINT IF EXISTS "HistoricoOponente_jogador2Id_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_campeonatoId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_jogadorId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_mesaId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_oponente1Id_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_oponente1PreconId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_oponente2Id_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_oponente2PreconId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_oponente3Id_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_oponente3PreconId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "HistoricoPartida" DROP CONSTRAINT IF EXISTS "HistoricoPartida_preconId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Inscricao" DROP CONSTRAINT IF EXISTS "Inscricao_campeonatoId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Inscricao" DROP CONSTRAINT IF EXISTS "Inscricao_preconId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Inscricao" DROP CONSTRAINT IF EXISTS "Inscricao_userId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "LojaResgate" DROP CONSTRAINT IF EXISTS "LojaResgate_produtoId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "LojaResgate" DROP CONSTRAINT IF EXISTS "LojaResgate_userId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Mesa" DROP CONSTRAINT IF EXISTS "Mesa_rodadaId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Mesa" DROP CONSTRAINT IF EXISTS "Mesa_segundoId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Mesa" DROP CONSTRAINT IF EXISTS "Mesa_vencedorId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "MesaCasual" DROP CONSTRAINT IF EXISTS "MesaCasual_criadorId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "MesaCasualJogador" DROP CONSTRAINT IF EXISTS "MesaCasualJogador_mesaCasualId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "MesaCasualJogador" DROP CONSTRAINT IF EXISTS "MesaCasualJogador_preconId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "MesaCasualJogador" DROP CONSTRAINT IF EXISTS "MesaCasualJogador_userId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "MesaJogador" DROP CONSTRAINT IF EXISTS "MesaJogador_inscricaoId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "MesaJogador" DROP CONSTRAINT IF EXISTS "MesaJogador_mesaId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Ponto" DROP CONSTRAINT IF EXISTS "Ponto_userId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "PreconComandante" DROP CONSTRAINT IF EXISTS "PreconComandante_preconId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Rodada" DROP CONSTRAINT IF EXISTS "Rodada_campeonatoId_fkey";

-- AlterTable
ALTER TABLE "campeonatos" ALTER COLUMN "edicao" DROP DEFAULT,
ALTER COLUMN "dataInicio" DROP DEFAULT;

-- DropTable
DROP TABLE IF EXISTS "Campeonato";

-- DropTable
DROP TABLE IF EXISTS "CodigoVerificacao";

-- DropTable
DROP TABLE IF EXISTS "Favorito";

-- DropTable
DROP TABLE IF EXISTS "HistoricoOponente";

-- DropTable
DROP TABLE IF EXISTS "HistoricoPartida";

-- DropTable
DROP TABLE IF EXISTS "Inscricao";

-- DropTable
DROP TABLE IF EXISTS "LojaProduto";

-- DropTable
DROP TABLE IF EXISTS "LojaResgate";

-- DropTable
DROP TABLE IF EXISTS "Mesa";

-- DropTable
DROP TABLE IF EXISTS "MesaCasual";

-- DropTable
DROP TABLE IF EXISTS "MesaCasualJogador";

-- DropTable
DROP TABLE IF EXISTS "MesaJogador";

-- DropTable
DROP TABLE IF EXISTS "Ponto";

-- DropTable
DROP TABLE IF EXISTS "Precon";

-- DropTable
DROP TABLE IF EXISTS "PreconComandante";

-- DropTable
DROP TABLE IF EXISTS "Rodada";

-- DropTable
DROP TABLE IF EXISTS "Sessao";

-- CreateTable
CREATE TABLE "anuncios_bazar" (
    "id" TEXT NOT NULL,
    "vendedorId" TEXT NOT NULL,
    "preconId" TEXT NOT NULL,
    "comandantePrincipalId" TEXT,
    "preco" INTEGER NOT NULL,
    "condicao" "AnuncioCondicao" NOT NULL,
    "detalhes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "descricao" TEXT NOT NULL DEFAULT '',
    "cidade" TEXT,
    "estado" TEXT,
    "contatoWhatsapp" BOOLEAN NOT NULL DEFAULT true,
    "status" "AnuncioStatus" NOT NULL DEFAULT 'ATIVO',
    "compradorId" TEXT,
    "vendidoEm" TIMESTAMP(3),
    "compraConfirmadaEm" TIMESTAMP(3),
    "removidoMotivo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "anuncios_bazar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anuncio_fotos" (
    "id" TEXT NOT NULL,
    "anuncioId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anuncio_fotos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anuncio_interesses" (
    "id" TEXT NOT NULL,
    "anuncioId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anuncio_interesses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anuncio_eventos" (
    "id" TEXT NOT NULL,
    "anuncioId" TEXT NOT NULL,
    "atorId" TEXT NOT NULL,
    "tipo" "AnuncioEventoTipo" NOT NULL,
    "dados" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anuncio_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "anuncios_bazar_status_idx" ON "anuncios_bazar"("status");

-- CreateIndex
CREATE INDEX "anuncios_bazar_vendedorId_idx" ON "anuncios_bazar"("vendedorId");

-- CreateIndex
CREATE INDEX "anuncios_bazar_compradorId_idx" ON "anuncios_bazar"("compradorId");

-- CreateIndex
CREATE INDEX "anuncios_bazar_preconId_idx" ON "anuncios_bazar"("preconId");

-- CreateIndex
CREATE INDEX "anuncios_bazar_createdAt_idx" ON "anuncios_bazar"("createdAt");

-- CreateIndex
CREATE INDEX "anuncio_fotos_anuncioId_idx" ON "anuncio_fotos"("anuncioId");

-- CreateIndex
CREATE INDEX "anuncio_interesses_userId_idx" ON "anuncio_interesses"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "anuncio_interesses_anuncioId_userId_key" ON "anuncio_interesses"("anuncioId", "userId");

-- CreateIndex
CREATE INDEX "anuncio_eventos_anuncioId_createdAt_idx" ON "anuncio_eventos"("anuncioId", "createdAt");

-- CreateIndex
CREATE INDEX "anuncio_eventos_atorId_idx" ON "anuncio_eventos"("atorId");

-- AddForeignKey
ALTER TABLE "anuncios_bazar" ADD CONSTRAINT "anuncios_bazar_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncios_bazar" ADD CONSTRAINT "anuncios_bazar_compradorId_fkey" FOREIGN KEY ("compradorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncios_bazar" ADD CONSTRAINT "anuncios_bazar_preconId_fkey" FOREIGN KEY ("preconId") REFERENCES "precons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncios_bazar" ADD CONSTRAINT "anuncios_bazar_comandantePrincipalId_fkey" FOREIGN KEY ("comandantePrincipalId") REFERENCES "precon_comandantes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncio_fotos" ADD CONSTRAINT "anuncio_fotos_anuncioId_fkey" FOREIGN KEY ("anuncioId") REFERENCES "anuncios_bazar"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncio_interesses" ADD CONSTRAINT "anuncio_interesses_anuncioId_fkey" FOREIGN KEY ("anuncioId") REFERENCES "anuncios_bazar"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncio_interesses" ADD CONSTRAINT "anuncio_interesses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncio_eventos" ADD CONSTRAINT "anuncio_eventos_anuncioId_fkey" FOREIGN KEY ("anuncioId") REFERENCES "anuncios_bazar"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncio_eventos" ADD CONSTRAINT "anuncio_eventos_atorId_fkey" FOREIGN KEY ("atorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
