-- AlterTable
ALTER TABLE "Position" ADD COLUMN     "budgetLineId" INTEGER;

-- AddForeignKey
ALTER TABLE "Position" ADD CONSTRAINT "Position_budgetLineId_fkey" FOREIGN KEY ("budgetLineId") REFERENCES "ProjectBudgetLine"("id") ON DELETE SET NULL ON UPDATE CASCADE;
