-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "selectedRate" TEXT,
ADD COLUMN     "totalKm" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "RateCard" ADD COLUMN     "title" TEXT;
