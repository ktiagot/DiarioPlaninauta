-- CreateEnum
CREATE TYPE "AnuncioTipo" AS ENUM ('PRECON', 'MONTADO', 'CARTA');

-- AlterTable
ALTER TABLE "anuncios_bazar" ADD COLUMN     "bracket" INTEGER,
ADD COLUMN     "cartaCores" TEXT,
ADD COLUMN     "cartaNome" TEXT,
ADD COLUMN     "tipo" "AnuncioTipo" NOT NULL DEFAULT 'PRECON',
ALTER COLUMN "preconId" DROP NOT NULL;
