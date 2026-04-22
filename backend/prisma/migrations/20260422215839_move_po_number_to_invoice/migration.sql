/*
  Warnings:

  - You are about to drop the column `poNumber` on the `Project` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "poNumber" TEXT;

-- AlterTable
ALTER TABLE "Project" DROP COLUMN "poNumber";
