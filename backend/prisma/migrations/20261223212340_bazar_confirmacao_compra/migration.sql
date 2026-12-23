-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AnuncioEventoTipo" ADD VALUE 'VENDA_CANCELADA';
ALTER TYPE "AnuncioEventoTipo" ADD VALUE 'COMPRA_EXPIRADA';

-- AlterTable
ALTER TABLE "anuncios_bazar" ADD COLUMN     "compraExpiradaEm" TIMESTAMP(3),
ADD COLUMN     "lembreteCompraEm" TIMESTAMP(3);
