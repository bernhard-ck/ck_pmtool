-- CreateEnum
CREATE TYPE "RateType" AS ENUM ('RATE_CARD', 'CUSTOM_DAY', 'CUSTOM_TOTAL');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "customRate" DOUBLE PRECISION,
ADD COLUMN     "mealExpenses" DOUBLE PRECISION,
ADD COLUMN     "mileageExpenses" DOUBLE PRECISION,
ADD COLUMN     "otherExpenses" DOUBLE PRECISION,
ADD COLUMN     "rateCardId" INTEGER,
ADD COLUMN     "rateType" "RateType";

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_rateCardId_fkey" FOREIGN KEY ("rateCardId") REFERENCES "RateCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;
