/*
  Warnings:

  - You are about to drop the column `buildEnd` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `buildStart` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `derigEnd` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `derigStart` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `preProdEnd` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `preProdStart` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `rehearsalEnd` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `rehearsalStart` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `shootEnd` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `shootStart` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `travelEnd` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `travelStart` on the `Project` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Project" DROP COLUMN "buildEnd",
DROP COLUMN "buildStart",
DROP COLUMN "derigEnd",
DROP COLUMN "derigStart",
DROP COLUMN "preProdEnd",
DROP COLUMN "preProdStart",
DROP COLUMN "rehearsalEnd",
DROP COLUMN "rehearsalStart",
DROP COLUMN "shootEnd",
DROP COLUMN "shootStart",
DROP COLUMN "travelEnd",
DROP COLUMN "travelStart";

-- CreateTable
CREATE TABLE "ProjectDate" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "projectId" INTEGER NOT NULL,

    CONSTRAINT "ProjectDate_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ProjectDate" ADD CONSTRAINT "ProjectDate_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
