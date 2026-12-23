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
ALTER TABLE "Favorito" DROP CONSTRAINT "Favorito_deUserId_fkey";

-- DropForeignKey
ALTER TABLE "Favorito" DROP CONSTRAINT "Favorito_paraUserId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoOponente" DROP CONSTRAINT "HistoricoOponente_campeonatoId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoOponente" DROP CONSTRAINT "HistoricoOponente_jogador1Id_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoOponente" DROP CONSTRAINT "HistoricoOponente_jogador2Id_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_campeonatoId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_jogadorId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_mesaId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_oponente1Id_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_oponente1PreconId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_oponente2Id_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_oponente2PreconId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_oponente3Id_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_oponente3PreconId_fkey";

-- DropForeignKey
ALTER TABLE "HistoricoPartida" DROP CONSTRAINT "HistoricoPartida_preconId_fkey";

-- DropForeignKey
ALTER TABLE "Inscricao" DROP CONSTRAINT "Inscricao_campeonatoId_fkey";

-- DropForeignKey
ALTER TABLE "Inscricao" DROP CONSTRAINT "Inscricao_preconId_fkey";

-- DropForeignKey
ALTER TABLE "Inscricao" DROP CONSTRAINT "Inscricao_userId_fkey";

-- DropForeignKey
ALTER TABLE "LojaResgate" DROP CONSTRAINT "LojaResgate_produtoId_fkey";

-- DropForeignKey
ALTER TABLE "LojaResgate" DROP CONSTRAINT "LojaResgate_userId_fkey";

-- DropForeignKey
ALTER TABLE "Mesa" DROP CONSTRAINT "Mesa_rodadaId_fkey";

-- DropForeignKey
ALTER TABLE "Mesa" DROP CONSTRAINT "Mesa_segundoId_fkey";

-- DropForeignKey
ALTER TABLE "Mesa" DROP CONSTRAINT "Mesa_vencedorId_fkey";

-- DropForeignKey
ALTER TABLE "MesaCasual" DROP CONSTRAINT "MesaCasual_criadorId_fkey";

-- DropForeignKey
ALTER TABLE "MesaCasualJogador" DROP CONSTRAINT "MesaCasualJogador_mesaCasualId_fkey";

-- DropForeignKey
ALTER TABLE "MesaCasualJogador" DROP CONSTRAINT "MesaCasualJogador_preconId_fkey";

-- DropForeignKey
ALTER TABLE "MesaCasualJogador" DROP CONSTRAINT "MesaCasualJogador_userId_fkey";

-- DropForeignKey
ALTER TABLE "MesaJogador" DROP CONSTRAINT "MesaJogador_inscricaoId_fkey";

-- DropForeignKey
ALTER TABLE "MesaJogador" DROP CONSTRAINT "MesaJogador_mesaId_fkey";

-- DropForeignKey
ALTER TABLE "Ponto" DROP CONSTRAINT "Ponto_userId_fkey";

-- DropForeignKey
ALTER TABLE "PreconComandante" DROP CONSTRAINT "PreconComandante_preconId_fkey";

-- DropForeignKey
ALTER TABLE "Rodada" DROP CONSTRAINT "Rodada_campeonatoId_fkey";

-- AlterTable
ALTER TABLE "campeonatos" ALTER COLUMN "edicao" DROP DEFAULT,
ALTER COLUMN "dataInicio" DROP DEFAULT;

-- DropTable
DROP TABLE "Campeonato";

-- DropTable
DROP TABLE "CodigoVerificacao";

-- DropTable
DROP TABLE "Favorito";

-- DropTable
DROP TABLE "HistoricoOponente";

-- DropTable
DROP TABLE "HistoricoPartida";

-- DropTable
DROP TABLE "Inscricao";

-- DropTable
DROP TABLE "LojaProduto";

-- DropTable
DROP TABLE "LojaResgate";

-- DropTable
DROP TABLE "Mesa";

-- DropTable
DROP TABLE "MesaCasual";

-- DropTable
DROP TABLE "MesaCasualJogador";

-- DropTable
DROP TABLE "MesaJogador";

-- DropTable
DROP TABLE "Ponto";

-- DropTable
DROP TABLE "Precon";

-- DropTable
DROP TABLE "PreconComandante";

-- DropTable
DROP TABLE "Rodada";

-- DropTable
DROP TABLE "Sessao";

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
