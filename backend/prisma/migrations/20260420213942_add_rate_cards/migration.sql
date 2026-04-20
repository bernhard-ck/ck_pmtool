-- CreateTable
CREATE TABLE "RateCard" (
    "id" SERIAL NOT NULL,
    "crewMemberId" INTEGER NOT NULL,
    "rate8hr" DOUBLE PRECISION,
    "rate10hr" DOUBLE PRECISION,
    "rate12hr" DOUBLE PRECISION,
    "travelDayRate" DOUBLE PRECISION,
    "buyoutRate" DOUBLE PRECISION,
    "mileageRate" DOUBLE PRECISION,
    "validFrom" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateCard_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "RateCard" ADD CONSTRAINT "RateCard_crewMemberId_fkey" FOREIGN KEY ("crewMemberId") REFERENCES "CrewMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
